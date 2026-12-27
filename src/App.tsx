import { useState, useEffect, useRef } from 'react'
import { LcdCanvas } from './components/LcdCanvas'
import { sampleLine as initialLine, initialTrainState } from './data/sampleLine'
import type { TrainState, Line, TransferLine, Project } from './data/types'
import { exportToPngSequence, exportToSpriteSheet } from './utils/exporter'
import './App.css'

function App() {
  const [project, setProject] = useState<Project>({
    lines: [initialLine],
    currentLineId: initialLine.id
  })

  const currentLine =
    project.lines.find((l) => l.id === project.currentLineId) || project.lines[0]

  const setLine = (updater: Line | ((prev: Line) => Line)) => {
    setProject((prev) => {
      const lines = prev.lines.map((l) => {
        if (l.id !== prev.currentLineId) return l
        return typeof updater === 'function' ? (updater as any)(l) : updater
      })
      return { ...prev, lines }
    })
  }

  const line = currentLine

  const [trainState, setTrainState] = useState<TrainState>({
    ...initialTrainState,
    lineId: currentLine.id,
    currentStationIndex: 0,
    nextStationIndex: 1,
    progress: 0,
    arrivalSeconds: 2,
    isStopped: true
  })

  const [isPlaying, setIsPlaying] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [isSidebarOpen, setIsSidebarOpen] = useState(true)

  const [showExportModal, setShowExportModal] = useState(false)
  const [exportDuration, setExportDuration] = useState(30)
  const [exportFps, setExportFps] = useState(10)
  const [exportFolder, setExportFolder] = useState('')
  const [isExporting, setIsExporting] = useState(false)
  const [exportStatus, setExportStatus] = useState('')

  const [exportMode, setExportMode] = useState<'sequence' | 'spritesheet'>('spritesheet')
  const [exportColumns, setExportColumns] = useState(10)
  const [maxSheetWidth] = useState(10240)
  const [maxSheetHeight] = useState(8192)

  const [exportTravelSeconds, setExportTravelSeconds] = useState(4)
  const [exportDwellSeconds, setExportDwellSeconds] = useState(2)

  const stateRef = useRef(trainState)
  stateRef.current = trainState

  // 切换线路时重置列车状态
  useEffect(() => {
    setTrainState({
      ...initialTrainState,
      lineId: line.id,
      currentStationIndex: 0,
      nextStationIndex: Math.min(1, Math.max(0, line.stations.length - 1)),
      progress: 0,
      arrivalSeconds: 2,
      isStopped: true
    })
    setSelectedIndex(null)
    setIsPlaying(false)
  }, [line.id])

  useEffect(() => {
    if (!isPlaying || isExporting) return

    let rafId: number
    let lastTime = performance.now()
    let dwellRemain = trainState.isStopped ? trainState.arrivalSeconds : 0

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now

      setTrainState(prev => {
        const stations = line.stations
        const maxIdx = stations.length - 1
        const next = { ...prev }

        if (next.isStopped) {
          dwellRemain -= dt
          next.arrivalSeconds = Math.max(0, Math.ceil(dwellRemain))
          if (dwellRemain <= 0) {
            if (next.currentStationIndex >= maxIdx) {
              setIsPlaying(false)
              return { ...next, arrivalSeconds: 0 }
            }
            next.isStopped = false
            next.nextStationIndex = Math.min(next.currentStationIndex + 1, maxIdx)
            next.progress = 0
          }
        } else {
          const travelSeconds = 4
          const rawStep = dt / travelSeconds
          const easedSpeed = 0.65 + 0.7 * Math.sin(Math.PI * next.progress)
          next.progress += rawStep * easedSpeed

          if (next.progress >= 1) {
            next.progress = 0
            next.currentStationIndex = next.nextStationIndex
            next.nextStationIndex = Math.min(next.currentStationIndex + 1, maxIdx)
            next.isStopped = true
            next.arrivalSeconds = 5
            dwellRemain = 5
          } else {
            const remainSec = (1 - next.progress) * travelSeconds
            next.arrivalSeconds = Math.max(1, Math.ceil(remainSec))
          }
        }
        return next
      })

      rafId = requestAnimationFrame(step)
    }

    rafId = requestAnimationFrame(step)
    return () => cancelAnimationFrame(rafId)
  }, [isPlaying, isExporting, line.stations.length])

  const handleSaveProject = async () => {
    if (window.electronAPI) {
      const res = await window.electronAPI.saveProject(project)
      if (res.success) alert('工程保存成功！')
    }
  }

  const handleOpenProject = async () => {
    if (window.electronAPI) {
      const res = await window.electronAPI.openProject()
      if (res.success && res.data) {
        const data = res.data
        // 兼容旧版单线路工程
        if (data.lines && Array.isArray(data.lines) && data.lines.length > 0) {
          const p: Project = {
            lines: data.lines,
            currentLineId: data.currentLineId || data.lines[0].id
          }
          setProject(p)
        } else if (data.stations) {
          const line: Line = data
          setProject({ lines: [line], currentLineId: line.id })
        }
        setSelectedIndex(null)
        alert('工程读取成功！')
      } else if (!res.canceled && res.error) alert('读取失败：' + res.error)
    }
  }

  const handleSelectFolder = async () => {
    if (window.electronAPI) {
      const res = await window.electronAPI.selectExportFolder()
      if (res.success) setExportFolder(res.folderPath!)
    }
  }

  const handleSelectLogoImage = async () => {
    if (window.electronAPI) {
      const res = await window.electronAPI.selectLogoImage()
      if (res.success && res.dataUrl) {
        setLine({ ...line, logoImage: res.dataUrl })
      }
    }
  }

  const handleStartExport = async () => {
    if (!exportFolder) {
      alert('请先选择导出文件夹！')
      return
    }
    setIsExporting(true)
    setExportStatus('准备导出...')

    if (window.electronAPI) {
      await window.electronAPI.clearExportFolder({ folderPath: exportFolder })
    }

    setIsPlaying(true)
    await new Promise((r) => setTimeout(r, 100))

    if (exportMode === 'sequence') {
      await exportToPngSequence(
        exportDuration,
        exportFps,
        exportFolder,
        (current, total) => setExportStatus(`正在导出: ${current} / ${total} 帧`),
        (state) => setTrainState(state),
        line.stations.length,
        line.id,
        exportTravelSeconds,
        exportDwellSeconds
      )
    } else {
      await exportToSpriteSheet(
        exportDuration,
        exportFps,
        exportFolder,
        exportColumns,
        maxSheetWidth,
        maxSheetHeight,
        (current, total) => setExportStatus(`正在导出: ${current} / ${total} 帧`),
        (state) => setTrainState(state),
        line.stations.length,
        line.id,
        line.name,
        exportTravelSeconds,
        exportDwellSeconds
      )
    }

    if (window.electronAPI) {
      const orgRes = await window.electronAPI.organizeExportFolder({ folderPath: exportFolder })
      if (orgRes.success) {
        setIsPlaying(false)
        setIsExporting(false)
        setExportStatus('')
        setShowExportModal(false)
        alert(`导出成功！\n文件已保存至: ${exportFolder}\n已生成资源包目录: ${orgRes.packDir}`)
        return
      }
    }

    setIsPlaying(false)
    setIsExporting(false)
    setExportStatus('')
    setShowExportModal(false)
    alert(`导出成功！文件已保存至: ${exportFolder}`)
  }

  const handleAddStation = () => {
    const newStation = { id: `s${Date.now()}`, name: '新站点', nameEn: 'New Station' }
    setLine({ ...line, stations: [...line.stations, newStation] })
    setSelectedIndex(line.stations.length)
  }

  const handleDeleteStation = (index: number) => {
    const newStations = line.stations.filter((_, i) => i !== index)
    setLine({ ...line, stations: newStations })
    setSelectedIndex(null)
  }

  const handleUpdateStation = (index: number, field: string, value: any) => {
    const newStations = [...line.stations]
    newStations[index] = { ...newStations[index], [field]: value }
    setLine({ ...line, stations: newStations })
  }

  const handleAddTransferLine = (stationIndex: number) => {
    const newStations = [...line.stations]
    const station = { ...newStations[stationIndex] }
    const current = station.transferLines || []
    const nextLine: TransferLine = {
      name: `${current.length + 2}号线`,
      color: '#E4002B'
    }
    station.isTransfer = true
    station.transferLines = [...current, nextLine]
    newStations[stationIndex] = station
    setLine({ ...line, stations: newStations })
  }

  const handleRemoveTransferLine = (stationIndex: number, transferIdx: number) => {
    const newStations = [...line.stations]
    const station = { ...newStations[stationIndex] }
    const current = station.transferLines || []
    const nextList = current.filter((_, i) => i !== transferIdx)
    station.transferLines = nextList
    if (nextList.length === 0) station.isTransfer = false
    newStations[stationIndex] = station
    setLine({ ...line, stations: newStations })
  }

  // 线路管理
  const handleAddLine = () => {
    const newId = `l${Date.now()}`
    const newLine: Line = {
      id: newId,
      name: `新线路`,
      nameEn: 'New Line',
      color: '#009A44',
      stations: [
        { id: `s${Date.now()}1`, name: '起点', nameEn: 'Start' },
        { id: `s${Date.now()}2`, name: '终点', nameEn: 'End' }
      ]
    }
    setProject(prev => ({
      lines: [...prev.lines, newLine],
      currentLineId: newId
    }))
  }

  const handleSwitchLine = (id: string) => {
    setProject(prev => ({ ...prev, currentLineId: id }))
  }

  const handleDeleteLine = (id: string) => {
    setProject(prev => {
      if (prev.lines.length <= 1) return prev
      const lines = prev.lines.filter(l => l.id !== id)
      const currentLineId = prev.currentLineId === id ? lines[0].id : prev.currentLineId
      return { lines, currentLineId }
    })
  }

  const selectedStation = selectedIndex !== null ? line.stations[selectedIndex] : null

  return (
    <div className="app-container">
      <header className="app-header">
        <h1>MTR LCD Studio</h1>
        <div className="controls">
          <button onClick={handleOpenProject} style={{ backgroundColor: '#444' }}>打开工程</button>
          <button onClick={handleSaveProject} style={{ backgroundColor: '#444' }}>保存工程</button>
          <button onClick={() => setIsPlaying(!isPlaying)}>
            {isPlaying ? '暂停运行' : '开始运行'}
          </button>
          <button onClick={() => setTrainState({ ...initialTrainState, lineId: line.id, currentStationIndex: 0, nextStationIndex: 1, progress: 0, isStopped: true })}>重置</button>
          <button
            onClick={() => setShowExportModal(true)}
            disabled={isExporting}
            style={{ backgroundColor: '#00ff00', color: '#000', fontWeight: 'bold' }}
          >
            {isExporting ? '导出中...' : '导出序列帧'}
          </button>
        </div>
      </header>

      <button className={`sidebar-toggle-btn ${isSidebarOpen ? 'open' : ''}`} onClick={() => setIsSidebarOpen(!isSidebarOpen)}>
        {isSidebarOpen ? '❯' : '❮'}
      </button>

      <div className="main-layout">
        <main className="preview-area">
          <div className="lcd-wrapper">
            <LcdCanvas
              line={line}
              trainState={trainState}
              selectedIndex={selectedIndex}
              onSelectStation={setSelectedIndex}
              isPlaying={isPlaying}
            />
          </div>
        </main>

        <aside className={`sidebar ${isSidebarOpen ? '' : 'collapsed'}`}>
          <div className="sidebar-content">
            {/* 线路管理 */}
            <div className="panel-section">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <h3 style={{ margin: 0 }}>线路管理</h3>
                <button onClick={handleAddLine} style={{ padding: '2px 8px', fontSize: '12px', cursor: 'pointer' }}>+ 新增线路</button>
              </div>
              {project.lines.map((l) => (
                <div
                  key={l.id}
                  onClick={() => handleSwitchLine(l.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '6px 8px',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    backgroundColor: l.id === project.currentLineId ? '#3a3a3a' : 'transparent',
                    marginBottom: '4px',
                    border: l.id === project.currentLineId ? '1px solid #00ff00' : '1px solid transparent'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: l.color }} />
                    <span style={{ fontSize: '13px' }}>{l.name}</span>
                  </div>
                  {project.lines.length > 1 && (
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDeleteLine(l.id) }}
                      style={{ backgroundColor: '#ff4444', color: '#fff', border: 'none', borderRadius: '4px', fontSize: '10px', padding: '2px 6px', cursor: 'pointer' }}
                    >
                      删
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="panel-section">
              <h3>全局设置</h3>
              <div className="form-group">
                <label>Logo缩写</label>
                <input type="text" value={line.logoText || ''} onChange={(e) => setLine({ ...line, logoText: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Logo 图片</label>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button onClick={handleSelectLogoImage} style={{ padding: '4px 8px', fontSize: '12px', cursor: 'pointer' }}>
                    选择 PNG
                  </button>
                  {line.logoImage && (
                    <button
                      onClick={() => setLine({ ...line, logoImage: undefined })}
                      style={{ padding: '4px 8px', fontSize: '12px', cursor: 'pointer', backgroundColor: '#ff4444', color: '#fff', border: 'none', borderRadius: '4px' }}
                    >
                      清除
                    </button>
                  )}
                </div>
              </div>
              <div className="form-group">
                <label>系统中文名</label>
                <input type="text" value={line.systemName || ''} onChange={(e) => setLine({ ...line, systemName: e.target.value })} />
              </div>
              <div className="form-group">
                <label>系统英文名</label>
                <input type="text" value={line.systemNameEn || ''} onChange={(e) => setLine({ ...line, systemNameEn: e.target.value })} />
              </div>
              <div className="form-group">
                <label>线路中文名</label>
                <input type="text" value={line.name} onChange={(e) => setLine({ ...line, name: e.target.value })} />
              </div>
              <div className="form-group">
                <label>线路英文名</label>
                <input type="text" value={line.nameEn || ''} onChange={(e) => setLine({ ...line, nameEn: e.target.value })} />
              </div>
              <div className="form-group">
                <label>线路颜色</label>
                <input type="color" value={line.color} onChange={(e) => setLine({ ...line, color: e.target.value })} />
              </div>
            </div>

            <div className="panel-section" style={{ flex: 1 }}>
              {selectedStation ? (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
                    <h3 style={{ margin: 0 }}>站点属性 (第 {selectedIndex! + 1} 站)</h3>
                    <button onClick={() => handleDeleteStation(selectedIndex!)} style={{ backgroundColor: '#ff4444', color: '#fff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer' }}>删除此站</button>
                  </div>
                  <div className="form-group">
                    <label>中文站名</label>
                    <input type="text" value={selectedStation.name} onChange={(e) => handleUpdateStation(selectedIndex!, 'name', e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label>英文站名</label>
                    <input type="text" value={selectedStation.nameEn} onChange={(e) => handleUpdateStation(selectedIndex!, 'nameEn', e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label>是否换乘站</label>
                    <input
                      type="checkbox"
                      checked={selectedStation.isTransfer || false}
                      onChange={(e) => {
                        handleUpdateStation(selectedIndex!, 'isTransfer', e.target.checked)
                        if (e.target.checked && !selectedStation.transferLines) {
                          handleUpdateStation(selectedIndex!, 'transferLines', [{ name: '2号线', color: '#E4002B' }])
                        }
                      }}
                    />
                  </div>

                  {selectedStation.isTransfer && (
                    <div style={{ marginTop: '16px', padding: '12px', backgroundColor: '#1e1e1e', borderRadius: '4px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <label style={{ fontSize: '12px', color: '#aaa' }}>换乘线路信息</label>
                        <button onClick={() => handleAddTransferLine(selectedIndex!)} style={{ padding: '2px 8px', fontSize: '11px', cursor: 'pointer' }}>+ 添加</button>
                      </div>
                      {selectedStation.transferLines?.map((tl, tIdx) => (
                        <div key={tIdx} style={{ display: 'flex', gap: '6px', marginBottom: '8px', alignItems: 'center' }}>
                          <input
                            type="text"
                            value={tl.name}
                            style={{ flex: 1, padding: '4px', background: '#222', border: '1px solid #444', color: '#fff' }}
                            onChange={(e) => {
                              const newLines = [...(selectedStation.transferLines || [])]
                              newLines[tIdx] = { ...newLines[tIdx], name: e.target.value }
                              handleUpdateStation(selectedIndex!, 'transferLines', newLines)
                            }}
                          />
                          <input
                            type="color"
                            value={tl.color}
                            style={{ width: '30px', height: '26px', padding: 0 }}
                            onChange={(e) => {
                              const newLines = [...(selectedStation.transferLines || [])]
                              newLines[tIdx] = { ...newLines[tIdx], color: e.target.value }
                              handleUpdateStation(selectedIndex!, 'transferLines', newLines)
                            }}
                          />
                          <button onClick={() => handleRemoveTransferLine(selectedIndex!, tIdx)} style={{ padding: '4px 6px', fontSize: '11px', backgroundColor: '#ff4444', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>删</button>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div style={{ color: '#666', textAlign: 'center', marginTop: '50px', fontSize: '13px' }}>点击左侧 LCD 画布中的站点进行编辑</div>
              )}
            </div>

            <div className="panel-section" style={{ borderTop: '1px solid #444', marginTop: 'auto' }}>
              <button onClick={handleAddStation} style={{ width: '100%', padding: '8px', background: '#444', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>+ 在末尾新增站点</button>
            </div>
          </div>
        </aside>
      </div>

      {showExportModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h2>导出</h2>
            <div className="modal-form-group">
              <label>导出模式:</label>
              <select
                value={exportMode}
                onChange={(e) => setExportMode(e.target.value as 'sequence' | 'spritesheet')}
                style={{ flex: 1, marginLeft: '12px', padding: '4px', background: '#1e1e1e', border: '1px solid #444', color: '#fff', borderRadius: '4px' }}
              >
                <option value="sequence">PNG 序列帧</option>
                <option value="spritesheet">精灵图 + playback.json</option>
              </select>
            </div>

            <div className="modal-form-group">
              <label>导出帧率 (FPS):</label>
              <input type="number" value={exportFps} onChange={(e) => setExportFps(Number(e.target.value))} min={1} max={60} />
            </div>

            <div className="modal-form-group">
              <label>动画时长 (秒):</label>
              <input type="number" value={exportDuration} onChange={(e) => setExportDuration(Number(e.target.value))} min={1} max={300} />
            </div>

            <div className="modal-form-group">
              <label>每站停靠 (秒):</label>
              <input
                type="number"
                value={exportDwellSeconds}
                onChange={(e) => setExportDwellSeconds(Number(e.target.value))}
                min={0}
                max={60}
              />
            </div>

            <div className="modal-form-group">
              <label>站间行驶 (秒):</label>
              <input
                type="number"
                value={exportTravelSeconds}
                onChange={(e) => setExportTravelSeconds(Number(e.target.value))}
                min={1}
                max={60}
              />
            </div>

            {exportMode === 'spritesheet' && (
              <div className="modal-form-group">
                <label>每行帧数:</label>
                <input type="number" value={exportColumns} onChange={(e) => setExportColumns(Number(e.target.value))} min={1} max={50} />
              </div>
            )}

            <div className="modal-form-group">
              <label>导出目录:</label>
              <button onClick={handleSelectFolder} style={{ flex: 1, backgroundColor: '#444', color: '#fff', padding: '6px', border: 'none', borderRadius: '4px', cursor: 'pointer', textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {exportFolder || '点击选择文件夹...'}
              </button>
            </div>

            {exportStatus && <div style={{ color: '#00ff00', marginTop: '16px', fontSize: '14px' }}>{exportStatus}</div>}

            <div className="modal-actions">
              <button onClick={() => setShowExportModal(false)} disabled={isExporting} style={{ padding: '8px 16px', borderRadius: '4px', border: 'none', cursor: isExporting ? 'not-allowed' : 'pointer' }}>取消</button>
              <button onClick={handleStartExport} disabled={isExporting} style={{ padding: '8px 16px', borderRadius: '4px', border: 'none', cursor: isExporting ? 'not-allowed' : 'pointer', backgroundColor: isExporting ? '#555' : '#00ff00', color: '#000', fontWeight: 'bold' }}>{isExporting ? '正在渲染中...' : '开始导出'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
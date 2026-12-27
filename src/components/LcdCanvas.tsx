import type { Line, TrainState } from '../data/types'
import { StationBar } from './StationBar'
import './LcdCanvas.css'

interface LcdCanvasProps {
  line: Line
  trainState: TrainState
  selectedIndex: number | null
  onSelectStation: (index: number) => void
  isPlaying: boolean
}

export function LcdCanvas({ line, trainState, selectedIndex, onSelectStation, isPlaying }: LcdCanvasProps) {
  const currentStation = line.stations[trainState.currentStationIndex]
  const nextStation = line.stations[trainState.nextStationIndex]
  const terminalStation = line.stations[line.stations.length - 1]

  const targetStation = trainState.isStopped ? currentStation : nextStation
  const labelCn = trainState.isStopped ? '当前站' : '下一站'
  const labelEn = trainState.isStopped ? 'Current Station' : 'Next Station'
  const transferLines = targetStation?.isTransfer ? (targetStation.transferLines || []) : []

  return (
    <div id="lcd-screen" className="lcd-canvas">
      <div className="lcd-left-panel">
        <div className="left-top-bar">
          <div className="system-logo">
            {line.logoImage ? (
              <img src={line.logoImage} alt="Logo" className="logo-img" />
            ) : (
              <span className="logo-mark">{line.logoText || 'LD'}</span>
            )}
            <span className="logo-text">
              {line.systemName || '老大地铁'}<br />
              {line.systemNameEn || 'Laoda Metro'}
            </span>
          </div>
          <div className="line-badge" style={{ backgroundColor: line.color }}>
            {line.name} &nbsp; {line.nameEn || 'Line 1'}
          </div>
        </div>

        {transferLines.length > 0 && (
          <div className="transfer-hint-row">
            <span className="transfer-hint-label">可换乘 Transfer to</span>
            <div className="transfer-hint-badges">
              {transferLines.map((tl, idx) => (
                <span
                  key={`${tl.name}-${idx}`}
                  className="transfer-hint-badge"
                  style={{ backgroundColor: tl.color }}
                >
                  {tl.name}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="left-main">
          <div className="label-col">
            <div className="label-cn">{labelCn}</div>
            <div className="label-en">{labelEn}</div>
          </div>
          <div className="station-col">
            <div className="station-cn">{targetStation?.name || '---'}</div>
            <div className="station-en">{targetStation?.nameEn || '---'}</div>
          </div>
        </div>
      </div>

      <div className="lcd-right-panel">
        <div className="terminus-bar">
          <span className="terminus-label">终点站 Terminus</span>
          <span className="terminus-name">
            {terminalStation?.name} {terminalStation?.nameEn}
          </span>
        </div>

        <div className="right-track-area">
          <StationBar
            stations={line.stations}
            currentIndex={trainState.currentStationIndex}
            nextIndex={trainState.nextStationIndex}
            progress={trainState.progress}
            selectedIndex={selectedIndex}
            onSelectStation={onSelectStation}
            isPlaying={isPlaying}
            isStopped={trainState.isStopped}
            lineColor={line.color}
          />
        </div>
      </div>
    </div>
  )
}
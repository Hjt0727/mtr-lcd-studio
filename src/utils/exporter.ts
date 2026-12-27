import html2canvas from 'html2canvas'
import type { TrainState } from '../data/types'

// 默认值，仅作为 fallback
export const DEFAULT_TRAVEL_SECONDS = 4
export const DEFAULT_DWELL_SECONDS = 2

export function computeTrainStateAtTime(
  stationsCount: number,
  tSeconds: number,
  lineId: string,
  travelSeconds = DEFAULT_TRAVEL_SECONDS,
  dwellSeconds = DEFAULT_DWELL_SECONDS
): TrainState {
  const maxIdx = Math.max(0, stationsCount - 1)
  const cycle = travelSeconds + dwellSeconds
  let remaining = tSeconds + dwellSeconds // 从发车瞬间开始

  const cycleIndex = Math.floor(remaining / cycle)
  remaining -= cycleIndex * cycle

  if (cycleIndex >= maxIdx) {
    return {
      lineId,
      direction: 'up',
      currentStationIndex: maxIdx,
      nextStationIndex: maxIdx,
      progress: 0,
      arrivalSeconds: 0,
      isStopped: true
    }
  }

  const currentIndex = cycleIndex
  const nextIndex = Math.min(currentIndex + 1, maxIdx)

  if (remaining < dwellSeconds) {
    return {
      lineId,
      direction: 'up',
      currentStationIndex: currentIndex,
      nextStationIndex: nextIndex,
      progress: 0,
      arrivalSeconds: Math.max(0, Math.ceil(dwellSeconds - remaining)),
      isStopped: true
    }
  }

  const travelT = remaining - dwellSeconds
  const progress = Math.min(1, travelT / travelSeconds)
  const remainSec = Math.max(0, travelSeconds - travelT)

  return {
    lineId,
    direction: 'up',
    currentStationIndex: currentIndex,
    nextStationIndex: nextIndex,
    progress,
    arrivalSeconds: Math.max(0, Math.ceil(remainSec)),
    isStopped: false
  }
}

async function captureFrame(element: HTMLElement) {
  return html2canvas(element, {
    backgroundColor: '#ffffff',
    scale: 1,
    useCORS: true
  })
}

export async function exportToPngSequence(
  durationSeconds: number,
  fps: number,
  folderPath: string,
  onProgress: (current: number, total: number) => void,
  updateTrainState: (state: TrainState) => void,
  stationsCount: number,
  lineId: string,
  travelSeconds = DEFAULT_TRAVEL_SECONDS,
  dwellSeconds = DEFAULT_DWELL_SECONDS
) {
  const element = document.getElementById('lcd-screen')
  if (!element) {
    alert('找不到 LCD 画布！')
    return
  }

  const totalFrames = Math.max(1, Math.floor(durationSeconds * fps))

  for (let i = 0; i < totalFrames; i++) {
    const tSeconds = i / fps
    const state = computeTrainStateAtTime(
      stationsCount,
      tSeconds,
      lineId,
      travelSeconds,
      dwellSeconds
    )
    updateTrainState(state)

    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    )
    await new Promise((resolve) => setTimeout(resolve, 60))

    const canvas = await captureFrame(element)
    const base64Data = canvas.toDataURL('image/png')
    const fileName = `frame_${i.toString().padStart(4, '0')}.png`

    if (window.electronAPI) {
      await window.electronAPI.saveImageToPath({ base64Data, fileName, folderPath })
    }
    onProgress(i + 1, totalFrames)
  }
}

export async function exportToSpriteSheet(
  durationSeconds: number,
  fps: number,
  folderPath: string,
  columns: number,
  maxSheetWidth: number,
  maxSheetHeight: number,
  onProgress: (current: number, total: number) => void,
  updateTrainState: (state: TrainState) => void,
  stationsCount: number,
  lineId: string,
  lineName?: string,
  travelSeconds = DEFAULT_TRAVEL_SECONDS,
  dwellSeconds = DEFAULT_DWELL_SECONDS
) {
  const element = document.getElementById('lcd-screen')
  if (!element) {
    alert('找不到 LCD 画布！')
    return
  }

  const totalFrames = Math.max(1, Math.floor(durationSeconds * fps))

  const firstState = computeTrainStateAtTime(
    stationsCount,
    0,
    lineId,
    travelSeconds,
    dwellSeconds
  )
  updateTrainState(firstState)
  await new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  )
  await new Promise((resolve) => setTimeout(resolve, 60))
  const firstCanvas = await captureFrame(element)
  const frameW = firstCanvas.width
  const frameH = firstCanvas.height

  const maxCols = Math.max(1, Math.floor(maxSheetWidth / frameW))
  const maxRows = Math.max(1, Math.floor(maxSheetHeight / frameH))
  const framesPerSheet = Math.max(1, maxCols * maxRows)
  const sheetCount = Math.ceil(totalFrames / framesPerSheet)

  const sheets: Array<{
    fileName: string
    startFrame: number
    frameCount: number
    cols: number
    rows: number
  }> = []

  for (let s = 0; s < sheetCount; s++) {
    const startFrame = s * framesPerSheet
    const count = Math.min(framesPerSheet, totalFrames - startFrame)
    const cols = Math.min(columns, maxCols, count)
    const rows = Math.ceil(count / cols)
    sheets.push({
      fileName: `sprite_sheet_${s + 1}.png`,
      startFrame,
      frameCount: count,
      cols,
      rows
    })
  }

  for (let s = 0; s < sheetCount; s++) {
    const sheet = sheets[s]
    const canvas = document.createElement('canvas')
    canvas.width = sheet.cols * frameW
    canvas.height = sheet.rows * frameH
    const ctx = canvas.getContext('2d')!

    for (let f = 0; f < sheet.frameCount; f++) {
      const globalFrame = sheet.startFrame + f
      const tSeconds = globalFrame / fps
      const state = computeTrainStateAtTime(
        stationsCount,
        tSeconds,
        lineId,
        travelSeconds,
        dwellSeconds
      )
      updateTrainState(state)

      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      )
      await new Promise((resolve) => setTimeout(resolve, 60))

      const frameCanvas =
        globalFrame === 0 ? firstCanvas : await captureFrame(element)

      const col = f % sheet.cols
      const row = Math.floor(f / sheet.cols)
      ctx.drawImage(frameCanvas, col * frameW, row * frameH)

      onProgress(globalFrame + 1, totalFrames)
    }

    const base64 = canvas.toDataURL('image/png')
    if (window.electronAPI) {
      await window.electronAPI.saveImageToPath({
        base64Data: base64,
        fileName: sheet.fileName,
        folderPath
      })
    }
  }

  const playback = {
    name: lineName || 'MTR LCD',
    fps,
    loop: true,
    frameWidth: frameW,
    frameHeight: frameH,
    totalFrames,
    totalDuration: totalFrames / fps,
    columns: sheets[0]?.cols ?? columns,   // 改为实际列数
    travelSeconds,
    dwellSeconds,
    generatedAt: new Date().toISOString(),
    sheets: sheets.map((s) => ({
      file: s.fileName,
      startFrame: s.startFrame,
      frameCount: s.frameCount,
      columns: s.cols,
      rows: s.rows
    }))
  }

  if (window.electronAPI) {
    await window.electronAPI.saveTextToPath({
      content: JSON.stringify(playback, null, 2),
      fileName: 'playback.json',
      folderPath
    })
  }
}
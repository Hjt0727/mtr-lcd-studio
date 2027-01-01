import html2canvas from 'html2canvas'
import type { TrainState } from '../data/types'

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
  let remaining = tSeconds + dwellSeconds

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
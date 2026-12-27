export interface Station {
  id: string
  name: string
  nameEn: string
  isTransfer?: boolean
  transferLines?: TransferLine[]
}

export interface TransferLine {
  name: string
  color: string
}

export interface Line {
  id: string
  name: string
  nameEn?: string
  color: string
  stations: Station[]
  isLoop?: boolean
  systemName?: string
  systemNameEn?: string
  logoText?: string
  logoImage?: string
}

export interface Project {
  lines: Line[]
  currentLineId: string
}

export interface TrainState {
  lineId: string
  direction: 'up' | 'down'
  currentStationIndex: number
  nextStationIndex: number
  progress: number
  arrivalSeconds: number
  isStopped: boolean
}
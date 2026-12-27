import type { Line, TrainState } from './types'

export const sampleLine: Line = {
  id: 'l1',
  name: '1号线',
  nameEn: 'Line 1',
  color: '#0057B8',
  systemName: '老大地铁',
  systemNameEn: 'Laoda Metro',
  logoText: 'LD',
  stations: [
    { id: 's1', name: '火车站', nameEn: 'Railway Station' },
    { id: 's2', name: '人民广场', nameEn: "People's Square", isTransfer: true,
      transferLines: [{ name: '2号线', color: '#E4002B' }] },
    { id: 's3', name: '中山路', nameEn: 'Zhongshan Rd' },
    { id: 's4', name: '体育中心', nameEn: 'Sports Center', isTransfer: true,
      transferLines: [{ name: '3号线', color: '#009A44' }] },
    { id: 's5', name: '大学城', nameEn: 'University Town' },
    { id: 's6', name: '科技园', nameEn: 'Tech Park' },
    { id: 's7', name: '会展中心', nameEn: 'Expo Center', isTransfer: true,
      transferLines: [{ name: '4号线', color: '#F5A800' }] },
    { id: 's8', name: '机场', nameEn: 'Airport' },
  ],
}

export const initialTrainState: TrainState = {
  lineId: 'l1',
  direction: 'up',
  currentStationIndex: 0,
  nextStationIndex: 1,
  progress: 0,
  arrivalSeconds: 5,
  isStopped: true
}
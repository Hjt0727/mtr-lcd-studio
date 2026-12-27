import { useState, useEffect } from 'react'
import type { Station } from '../data/types'
import './StationBar.css'

interface StationBarProps {
  stations: Station[]
  currentIndex: number
  nextIndex: number
  progress: number
  selectedIndex: number | null
  onSelectStation: (index: number) => void
  isPlaying: boolean
  isStopped: boolean
  lineColor: string
}

export function StationBar({
  stations,
  currentIndex,
  nextIndex,
  selectedIndex,
  onSelectStation,
  isPlaying,
  isStopped,
  lineColor
}: StationBarProps) {
  const RIGHT_WIDTH = 1024 * 0.63
  const TRACK_HEIGHT = 36
  const STATION_WIDTH = 180

  const [scrollOffset, setScrollOffset] = useState(0)

  const handleWheel = (e: React.WheelEvent) => {
    if (isPlaying) return
    e.preventDefault()
    const minScroll = Math.min(0, -(stations.length * STATION_WIDTH - RIGHT_WIDTH + 40))
    const next = scrollOffset - e.deltaY * 1.2
    setScrollOffset(Math.max(minScroll, Math.min(0, next)))
  }

  useEffect(() => {
    if (!isPlaying) setScrollOffset(0)
  }, [isPlaying, stations.length])

  const totalWidth = stations.length * STATION_WIDTH
  const activeTrackLength = (stations.length - 1) * STATION_WIDTH

  let autoOffset = 0
  if (isPlaying) {
    const desiredLeft = 80
    const desired = -(currentIndex * STATION_WIDTH - desiredLeft)
    const minOffset = Math.min(0, RIGHT_WIDTH - totalWidth)
    autoOffset = Math.max(minOffset, Math.min(0, desired))
  }

  const finalOffset = isPlaying ? autoOffset : scrollOffset
  const passedLength = Math.max(0, Math.min(activeTrackLength, currentIndex * STATION_WIDTH))

  const startX = STATION_WIDTH / 2 + currentIndex * STATION_WIDTH
  const endX = startX + STATION_WIDTH
  const arrowX = (startX + endX) / 2
  const showArrow = isPlaying && !isStopped && currentIndex < stations.length - 1

  return (
    <div
      className="station-bar-container"
      onWheel={handleWheel}
      style={{ cursor: isPlaying ? 'default' : 'ew-resize' }}
    >
      <div
        className="station-track"
        style={{
          width: totalWidth,
          transform: `translateX(${finalOffset}px)`,
          transition: isPlaying ? 'transform 0.35s ease' : 'none'
        }}
      >
        <div
          className="track-base"
          style={{
            left: STATION_WIDTH / 2,
            width: activeTrackLength,
            height: TRACK_HEIGHT,
            backgroundColor: lineColor
          }}
        />
        <div
          className="track-passed-mask"
          style={{
            left: STATION_WIDTH / 2,
            width: passedLength,
            height: TRACK_HEIGHT
          }}
        />

        {showArrow && (
          <div className="train-arrows" style={{ left: arrowX, top: '50%' }}>
            <svg width="42" height={TRACK_HEIGHT - 12} viewBox={`0 0 42 ${TRACK_HEIGHT - 12}`}>
              <polygon points="0,0 10,12 0,24 4,24 14,12 4,0" fill="#ffcc00" />
              <polygon points="14,0 24,12 14,24 18,24 28,12 18,0" fill="#ffcc00" />
              <polygon points="28,0 38,12 28,24 32,24 42,12 32,0" fill="#ffcc00" />
            </svg>
          </div>
        )}

        {stations.map((station, index) => {
          const isPassed = index < currentIndex
          const isCurrent = index === currentIndex
          const isNext = index === nextIndex && !isPassed
          const isTerminal = index === stations.length - 1
          const showTerminusTag =
            isTerminal && (index === nextIndex || (isStopped && index === currentIndex))
          const isSelected = index === selectedIndex

          let dotBg = '#4caf50'
          let dotBorder = '#3d8b40'
          if (isPassed) {
            dotBg = '#dcdcdc'
            dotBorder = '#b8b8b8'
          } else if (isCurrent) {
            dotBg = '#ffe600'
            dotBorder = '#c8c8c8'
          }

          const hasTransfer = Boolean(
            station.isTransfer &&
            station.transferLines &&
            station.transferLines.length > 0
          )
          const hasTag = isNext || showTerminusTag

          return (
            <div
              key={station.id}
              className="station-item"
              style={{ width: STATION_WIDTH }}
              onClick={() => onSelectStation(index)}
            >
              <div className="station-name-wrapper">
                <div className={`station-name-cn ${isPassed ? 'passed' : ''}`}>
                  {station.name}
                </div>
                <div className={`station-name-en ${isPassed ? 'passed' : ''}`}>
                  {station.nameEn}
                </div>
              </div>

              <div className="station-dot-wrapper">
                <div
                  className="station-dot"
                  style={{
                    backgroundColor: dotBg,
                    borderColor: dotBorder,
                    outline: isSelected ? '3px dashed #1a3a7a' : 'none',
                    outlineOffset: '3px'
                  }}
                />
              </div>

              {isNext && (
                <div className="next-tag">
                  <div>下一站</div>
                  <div>Next Station</div>
                </div>
              )}

              {showTerminusTag && (
                <div className="terminus-tag">
                  <div>终点站</div>
                  <div>Terminus</div>
                </div>
              )}

              {hasTransfer && (
                <div
                  className="station-transfer-badges"
                  style={{ top: `calc(50% + ${hasTag ? 78 : 30}px)` }}
                >
                  {station.transferLines!.map((tl, idx) => (
                    <span
                      key={`${tl.name}-${idx}`}
                      className="transfer-badge"
                      style={{ backgroundColor: tl.color }}
                    >
                      {tl.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
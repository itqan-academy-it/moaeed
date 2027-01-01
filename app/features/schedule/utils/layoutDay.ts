import type { Session } from '#shared/types/schedule.ts'
import { minutes, minutesPerDay, sessionEndMinutes } from '#shared/utils/calendar.js'

export const hourHeight = 52

export function layoutDay(sessions: Session[], firstHour: number, timelineHeight: number) {
  const blocks = sessions.map(session => {
    const start = minutes(session.start)
    const end = Math.min(sessionEndMinutes(session), minutesPerDay)
    const height = Math.max(25, (end - start) / 60 * hourHeight)
    const top = Math.min((start / 60 - firstHour) * hourHeight, timelineHeight - height)
    return { session, top, height, lane: 0, columns: 1 }
  })

  let group: typeof blocks = []
  let laneEnds: number[] = []
  let groupEnd = 0

  function finishGroup() {
    for (const block of group) block.columns = laneEnds.length
    group = []
    laneEnds = []
  }

  for (const block of blocks) {
    if (block.top >= groupEnd) finishGroup()
    const available = laneEnds.findIndex(end => end <= block.top)
    block.lane = available === -1 ? laneEnds.length : available
    laneEnds[block.lane] = block.top + block.height
    groupEnd = Math.max(...laneEnds)
    group.push(block)
  }
  finishGroup()
  return blocks
}

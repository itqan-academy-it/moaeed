import type { Ref } from 'vue'
import type { Schedule } from '#shared/types/schedule.ts'
import type { DatabaseClient } from '../../services/supabase.ts'

export type RemoteSchedule = Schedule & { roomIds: Map<string, string> }
export type RemoteWrite = (client: DatabaseClient, schedule: RemoteSchedule) => Promise<unknown>
export type ApplyChange = (updateLocal: (state: Schedule) => Schedule, writeRemote: RemoteWrite) => Promise<boolean>

export type ScheduleControls = {
  busy: Readonly<Ref<boolean>>
  ready: Readonly<Ref<boolean>>
  canEdit: Readonly<Ref<boolean>>
  applyChange: ApplyChange
}

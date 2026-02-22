import { type InferSelectModel } from 'drizzle-orm'
import { rooms, players } from './schema'

export type RoomRow = InferSelectModel<typeof rooms>
export type PlayerRow = InferSelectModel<typeof players>

// Assembled room (D1 join result)
export interface Room extends RoomRow {
  players: PlayerRow[]
}

export type RoleId =
  | 'merlin'
  | 'percival'
  | 'loyal_servant'
  | 'assassin'
  | 'morgana'
  | 'mordred'
  | 'oberon'
  | 'minion'

export type Team = 'good' | 'evil'

export interface Role {
  id: RoleId
  name: string
  team: Team
  description: string
  sees: RoleId[]      // visible by name (player knows who they are)
  seesBlind: RoleId[] // visible but unidentified (shown as "?")
}

export interface VisiblePlayer {
  id: string
  name: string
  roleId: RoleId | null // null = blind (seen but role unknown)
}

export interface PlayerRoleView {
  playerId: string
  roleId: RoleId
  roleName: string
  team: Team
  description: string
  visiblePlayers: VisiblePlayer[]
}

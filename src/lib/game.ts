import type { PlayerRow, Room, Role, RoleId, PlayerRoleView, VisiblePlayer } from './types'

export const ROLES: Record<RoleId, Role> = {
  merlin: {
    id: 'merlin',
    name: 'Merlin',
    team: 'good',
    description:
      'You are Merlin, the wise wizard. You know who the evil players are (except Mordred), but you must not reveal yourself — if the Assassin identifies you at game end, evil wins.',
    sees: ['assassin', 'morgana', 'oberon', 'minion'],
    seesBlind: [],
  },
  percival: {
    id: 'percival',
    name: 'Percival',
    team: 'good',
    description:
      'You are Percival. You know who Merlin and Morgana are, but you cannot tell them apart. Protect Merlin.',
    sees: [],
    seesBlind: ['merlin', 'morgana'],
  },
  loyal_servant: {
    id: 'loyal_servant',
    name: 'Loyal Servant of Arthur',
    team: 'good',
    description:
      'You are a Loyal Servant of Arthur. You have no special information. Trust your instincts and work together to complete the quests.',
    sees: [],
    seesBlind: [],
  },
  assassin: {
    id: 'assassin',
    name: 'Assassin',
    team: 'evil',
    description:
      'You are the Assassin. You know the other evil players (except Oberon). If Good completes three quests, you get one chance to assassinate Merlin.',
    sees: ['morgana', 'mordred', 'minion'],
    seesBlind: [],
  },
  morgana: {
    id: 'morgana',
    name: 'Morgana',
    team: 'evil',
    description:
      'You are Morgana. You appear as Merlin to Percival — he cannot tell you apart. You know the other evil players (except Oberon).',
    sees: ['assassin', 'mordred', 'minion'],
    seesBlind: [],
  },
  mordred: {
    id: 'mordred',
    name: 'Mordred',
    team: 'evil',
    description:
      "You are Mordred. You are hidden from Merlin's sight. You know the other evil players (except Oberon).",
    sees: ['assassin', 'morgana', 'minion'],
    seesBlind: [],
  },
  oberon: {
    id: 'oberon',
    name: 'Oberon',
    team: 'evil',
    description:
      "You are Oberon. You are completely isolated — you don't know who the other evil players are, and they don't know you.",
    sees: [],
    seesBlind: [],
  },
  minion: {
    id: 'minion',
    name: 'Minion of Mordred',
    team: 'evil',
    description:
      'You are a Minion of Mordred. You know the other evil players (except Oberon). Help them deceive the Good team.',
    sees: ['assassin', 'morgana', 'mordred'],
    seesBlind: [],
  },
}

// Default role sets by player count (Good + Evil balanced per official rules)
export const DEFAULT_ROLES: Record<number, RoleId[]> = {
  5:  ['merlin', 'loyal_servant', 'loyal_servant', 'assassin', 'minion'],
  6:  ['merlin', 'loyal_servant', 'loyal_servant', 'loyal_servant', 'assassin', 'minion'],
  7:  ['merlin', 'percival', 'loyal_servant', 'loyal_servant', 'assassin', 'morgana', 'minion'],
  8:  ['merlin', 'percival', 'loyal_servant', 'loyal_servant', 'loyal_servant', 'assassin', 'morgana', 'minion'],
  9:  ['merlin', 'percival', 'loyal_servant', 'loyal_servant', 'loyal_servant', 'assassin', 'morgana', 'mordred', 'minion'],
  10: ['merlin', 'percival', 'loyal_servant', 'loyal_servant', 'loyal_servant', 'assassin', 'morgana', 'mordred', 'oberon', 'minion'],
}

// Fisher-Yates shuffle — assigns roleIds randomly to players
export function assignRoles(
  players: PlayerRow[],
  roleIds: RoleId[],
): Array<{ id: string; roleId: RoleId }> {
  const shuffled = [...roleIds]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  return players.map((player, i) => ({ id: player.id, roleId: shuffled[i] }))
}

// Build the private view a player sees — never expose raw roles to the client directly
export function getPlayerView(room: Room, playerId: string): PlayerRoleView {
  const player = room.players.find(p => p.id === playerId)
  if (!player?.roleId) throw new Error('Player or role not found')

  const roleId = player.roleId as RoleId
  const role = ROLES[roleId]

  const visiblePlayers: VisiblePlayer[] = []

  for (const other of room.players) {
    if (other.id === playerId || !other.roleId) continue
    const otherRoleId = other.roleId as RoleId

    if (role.sees.includes(otherRoleId)) {
      visiblePlayers.push({ id: other.id, name: other.name, roleId: otherRoleId })
    } else if (role.seesBlind.includes(otherRoleId)) {
      visiblePlayers.push({ id: other.id, name: other.name, roleId: null })
    }
  }

  return {
    playerId,
    roleId,
    roleName: role.name,
    team: role.team,
    description: role.description,
    visiblePlayers,
  }
}

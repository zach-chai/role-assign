import type { KVNamespace } from '@cloudflare/workers-types'
import type { Room, PlayerRoleView } from './types'

// KV minimum TTL is 60s; mutating routes call invalidateRoom so freshness is maintained
const ROOM_TTL = 60

// Roles never change after assignment — cache for the session lifetime
const ROLE_TTL = 14400

export async function getCachedRoom(kv: KVNamespace, code: string): Promise<Room | null> {
  const raw = await kv.get(`room:${code}`)
  return raw ? (JSON.parse(raw) as Room) : null
}

export async function setCachedRoom(kv: KVNamespace, room: Room): Promise<void> {
  await kv.put(`room:${room.code}`, JSON.stringify(room), { expirationTtl: ROOM_TTL })
}

export async function invalidateRoom(kv: KVNamespace, code: string): Promise<void> {
  await kv.delete(`room:${code}`)
}

export async function getCachedRoleView(
  kv: KVNamespace,
  code: string,
  playerId: string,
): Promise<PlayerRoleView | null> {
  const raw = await kv.get(`role:${code}:${playerId}`)
  return raw ? (JSON.parse(raw) as PlayerRoleView) : null
}

export async function setCachedRoleView(
  kv: KVNamespace,
  code: string,
  playerId: string,
  view: PlayerRoleView,
): Promise<void> {
  await kv.put(`role:${code}:${playerId}`, JSON.stringify(view), { expirationTtl: ROLE_TTL })
}

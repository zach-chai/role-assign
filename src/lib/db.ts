import { drizzle } from 'drizzle-orm/d1'
import { eq } from 'drizzle-orm'
import { rooms, players, roomsRelations, playersRelations } from './schema'
import type { D1Database } from '@cloudflare/workers-types'
import type { Room } from './types'

export function createDb(d1: D1Database) {
  return drizzle(d1, { schema: { rooms, players, roomsRelations, playersRelations } })
}

export async function getRoomFromDb(d1: D1Database, code: string): Promise<Room | null> {
  const db = createDb(d1)
  const room = await db.query.rooms.findFirst({
    where: eq(rooms.code, code),
    with: { players: true },
  })
  return room ?? null
}

export async function createRoomInDb(
  d1: D1Database,
  room: typeof rooms.$inferInsert,
): Promise<void> {
  const db = createDb(d1)
  await db.insert(rooms).values(room)
}

export async function addPlayerToDb(
  d1: D1Database,
  player: typeof players.$inferInsert,
): Promise<void> {
  const db = createDb(d1)
  await db.insert(players).values(player)
}

// Role assignment is a single batch: update all players atomically
export async function assignRolesToDb(
  d1: D1Database,
  assignments: Array<{ id: string; roleId: string }>,
): Promise<void> {
  const db = createDb(d1)
  const updates = assignments.map(({ id, roleId }) =>
    db.update(players).set({ roleId }).where(eq(players.id, id)),
  )
  // db.batch requires a non-empty tuple; assignments is always non-empty here
  const [first, ...rest] = updates
  await db.batch([first, ...rest])
}

export async function updateRoomStatus(
  d1: D1Database,
  code: string,
  status: 'started' | 'revealed',
): Promise<void> {
  const db = createDb(d1)
  await db.update(rooms).set({ status }).where(eq(rooms.code, code))
}

import { Hono } from 'hono'
import { getRoomFromDb, createRoomInDb, addPlayerToDb, assignRolesToDb, updateRoomStatus } from '../../src/lib/db'
import { getCachedRoom, setCachedRoom, invalidateRoom, getCachedRoleView, setCachedRoleView } from '../../src/lib/cache'
import { assignRoles, getPlayerView, DEFAULT_ROLES } from '../../src/lib/game'
import type { Room, RoleId } from '../../src/lib/types'

export const roomsRouter = new Hono<{ Bindings: Env }>()

// Generate a 6-character alphanumeric room code (unambiguous characters only)
function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)]
  }
  return code
}

// POST /api/rooms — Create a new room; returns { code, playerId }
roomsRouter.post('/', async (c) => {
  const body = await c.req.json<{ name: string }>().catch(() => ({ name: '' }))
  if (!body.name?.trim()) {
    return c.json({ error: 'Name is required' }, 400)
  }

  const code = generateCode()
  const hostId = crypto.randomUUID()
  const now = Date.now()

  await createRoomInDb(c.env.DB, { code, hostId, status: 'waiting', createdAt: now })
  await addPlayerToDb(c.env.DB, {
    id: hostId,
    roomCode: code,
    name: body.name.trim(),
    isHost: true,
    roleId: null,
  })

  return c.json({ code, playerId: hostId })
})

// GET /api/rooms/:code — Room status + player list; roles hidden unless status is revealed
roomsRouter.get('/:code', async (c) => {
  const code = c.req.param('code').toUpperCase()

  // KV → D1 fallback
  let room = await getCachedRoom(c.env.ROOMS_KV, code)
  if (!room) {
    room = await getRoomFromDb(c.env.DB, code)
    if (!room) return c.json({ error: 'Room not found' }, 404)
    await setCachedRoom(c.env.ROOMS_KV, room)
  }

  // Strip role IDs from players unless the game has been revealed
  const response: Room = {
    ...room,
    players: room.players.map(p => ({
      ...p,
      roleId: room!.status === 'revealed' ? p.roleId : null,
    })),
  }

  return c.json(response)
})

// POST /api/rooms/:code/join — Join a room; returns { playerId }
roomsRouter.post('/:code/join', async (c) => {
  const code = c.req.param('code').toUpperCase()
  const body = await c.req.json<{ name: string }>().catch(() => ({ name: '' }))
  if (!body.name?.trim()) {
    return c.json({ error: 'Name is required' }, 400)
  }

  const room = await getRoomFromDb(c.env.DB, code)
  if (!room) return c.json({ error: 'Room not found' }, 404)
  if (room.status !== 'waiting') return c.json({ error: 'Game already started' }, 400)
  if (room.players.length >= 10) return c.json({ error: 'Room is full (max 10 players)' }, 400)

  const playerId = crypto.randomUUID()
  await addPlayerToDb(c.env.DB, {
    id: playerId,
    roomCode: code,
    name: body.name.trim(),
    isHost: false,
    roleId: null,
  })

  await invalidateRoom(c.env.ROOMS_KV, code)

  return c.json({ playerId })
})

// POST /api/rooms/:code/start — Assign roles and start the game (host only)
roomsRouter.post('/:code/start', async (c) => {
  const code = c.req.param('code').toUpperCase()
  const body: { hostId: string; roleIds?: RoleId[] } = await c.req
    .json<{ hostId: string; roleIds?: RoleId[] }>()
    .catch(() => ({ hostId: '' }))

  const room = await getRoomFromDb(c.env.DB, code)
  if (!room) return c.json({ error: 'Room not found' }, 404)
  if (room.hostId !== body.hostId) return c.json({ error: 'Not the host' }, 403)
  if (room.status !== 'waiting') return c.json({ error: 'Game already started' }, 400)

  const count = room.players.length
  if (count < 5 || count > 10) {
    return c.json({ error: `Need 5–10 players, currently have ${count}` }, 400)
  }

  // Use custom role set if provided and valid, otherwise fall back to defaults
  const roleIds: RoleId[] =
    body.roleIds && body.roleIds.length === count
      ? body.roleIds
      : DEFAULT_ROLES[count]

  const assignments = assignRoles(room.players, roleIds)

  // Write roles and update status atomically in D1
  await assignRolesToDb(c.env.DB, assignments)
  await updateRoomStatus(c.env.DB, code, 'started')

  // Build the updated player list so we can compute role views
  const updatedPlayers = room.players.map(p => {
    const a = assignments.find(x => x.id === p.id)!
    return { ...p, roleId: a.roleId }
  })
  const updatedRoom: Room = { ...room, status: 'started', players: updatedPlayers }

  // Prime the KV role cache for every player (TTL 4h — roles never change)
  await Promise.all(
    updatedPlayers.map(p =>
      setCachedRoleView(c.env.ROOMS_KV, code, p.id, getPlayerView(updatedRoom, p.id)),
    ),
  )

  // Invalidate the room cache so the next poll reflects 'started'
  await invalidateRoom(c.env.ROOMS_KV, code)

  return c.json({ success: true })
})

// POST /api/rooms/:code/reveal — Reveal all roles and end the game (host only)
roomsRouter.post('/:code/reveal', async (c) => {
  const code = c.req.param('code').toUpperCase()
  const body = await c.req.json<{ hostId: string }>().catch(() => ({ hostId: '' }))

  const room = await getRoomFromDb(c.env.DB, code)
  if (!room) return c.json({ error: 'Room not found' }, 404)
  if (room.hostId !== body.hostId) return c.json({ error: 'Not the host' }, 403)
  if (room.status !== 'started') return c.json({ error: 'Game not started' }, 400)

  await updateRoomStatus(c.env.DB, code, 'revealed')
  await invalidateRoom(c.env.ROOMS_KV, code)

  return c.json({ success: true })
})

// GET /api/rooms/:code/role/:playerId — Player's private role view (KV → D1 fallback)
roomsRouter.get('/:code/role/:playerId', async (c) => {
  const code = c.req.param('code').toUpperCase()
  const playerId = c.req.param('playerId')

  // Try KV first (primed at game start, TTL 4h)
  const cached = await getCachedRoleView(c.env.ROOMS_KV, code, playerId)
  if (cached) return c.json(cached)

  // Fall back to D1
  const room = await getRoomFromDb(c.env.DB, code)
  if (!room) return c.json({ error: 'Room not found' }, 404)
  if (room.status === 'waiting') return c.json({ error: 'Game not started' }, 400)

  const player = room.players.find(p => p.id === playerId)
  if (!player) return c.json({ error: 'Player not found' }, 404)

  const view = getPlayerView(room, playerId)
  await setCachedRoleView(c.env.ROOMS_KV, code, playerId, view)

  return c.json(view)
})

import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'

export const rooms = sqliteTable('rooms', {
  code:      text('code').primaryKey(),
  hostId:    text('host_id').notNull(),
  status:    text('status', { enum: ['waiting', 'started', 'revealed'] })
               .notNull()
               .default('waiting'),
  createdAt: integer('created_at').notNull(),
})

export const players = sqliteTable('players', {
  id:       text('id').primaryKey(),
  roomCode: text('room_code').notNull().references(() => rooms.code),
  name:     text('name').notNull(),
  isHost:   integer('is_host', { mode: 'boolean' }).notNull().default(false),
  roleId:   text('role_id'), // null until game starts
})

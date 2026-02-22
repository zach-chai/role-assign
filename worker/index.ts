import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { roomsRouter } from './routes/rooms'

const app = new Hono<{ Bindings: Env }>()

app.use('*', cors())
app.route('/api/rooms', roomsRouter)

export default app

import 'dotenv/config'
import express from 'express'
import assistantRouter from './routes/assistant'
import assistantStreamRouter from './routes/assistantStream'
import authRouter from './routes/auth'
import ticketsRouter from './routes/tickets'
import { requireAuth } from './auth'

const app = express()
const PORT = process.env.PORT || 5050

app.use(express.json())

app.get('/api/health', (_req, res) => res.json({ ok: true, ts: Date.now() }))

app.use('/api/assistant', assistantRouter)
app.use('/api/assistant/stream', assistantStreamRouter)

app.use('/api/auth', authRouter)                 // login/register
app.use('/api/tickets', requireAuth, ticketsRouter) // token zorunlu

app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`)
})

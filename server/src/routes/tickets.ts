import { Router } from 'express'
import { prisma } from '../db'

const router = Router()

// Liste
router.get('/', async (req, res) => {
  const user = (req as any).user as { id: number; role: 'citizen'|'staff' }
  const where = user.role === 'staff' ? {} : { citizenId: user.id }
  const items = await prisma.ticket.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    select: { id: true, title: true, status: true, createdAt: true }
  })
  res.json(items)
})

// Oluştur (ilk mesaj vatandaş + email)
router.post('/', async (req, res) => {
  const user = (req as any).user as { id: number; role: 'citizen'|'staff' }
  const { title, content } = req.body ?? {}
  if (!title || !content) return res.status(400).json({ error: 'title, content required' })
  const me = await prisma.user.findUnique({ where: { id: user.id }, select: { email: true } })
  const created = await prisma.ticket.create({
    data: {
      title,
      content,
      citizenId: user.id,
      messages: { create: [{ role: 'user', text: content, authorEmail: me?.email || null }] }
    }
  })
  res.json({ id: created.id })
})

// Detay
router.get('/:id', async (req, res) => {
  const user = (req as any).user as { id: number; role: 'citizen'|'staff' }
  const id = Number(req.params.id)
  const t = await prisma.ticket.findUnique({
    where: { id },
    include: { messages: { orderBy: { createdAt: 'asc' } } }
  })
  if (!t) return res.status(404).json({ error: 'not found' })
  if (user.role !== 'staff' && t.citizenId !== user.id) return res.status(403).json({ error: 'forbidden' })
  res.json(t)
})

// Mesaj ekle (rol + yazar email)
router.post('/:id/messages', async (req, res) => {
  const user = (req as any).user as { id: number; role: 'citizen'|'staff' }
  const id = Number(req.params.id)
  const { text } = req.body ?? {}
  if (!text) return res.status(400).json({ error: 'text required' })

  const t = await prisma.ticket.findUnique({ where: { id } })
  if (!t) return res.status(404).json({ error: 'not found' })
  if (user.role !== 'staff' && t.citizenId !== user.id) return res.status(403).json({ error: 'forbidden' })

  const me = await prisma.user.findUnique({ where: { id: user.id }, select: { email: true } })
  const role = user.role === 'staff' ? 'assistant' : 'user'
  const msg = await prisma.message.create({
    data: { ticketId: id, role, text, authorEmail: me?.email || null }
  })
  res.json(msg)
})

// Durum değiştir (sadece staff)
router.patch('/:id/status', async (req, res) => {
  const user = (req as any).user as { id: number; role: 'citizen'|'staff' }
  if (user.role !== 'staff') return res.status(403).json({ error: 'forbidden' })
  const id = Number(req.params.id)
  const { status } = req.body ?? {}
  if (!['open','closed'].includes(status)) return res.status(400).json({ error: 'status invalid' })
  await prisma.ticket.update({ where: { id }, data: { status } })
  res.json({ ok: true })
})

export default router

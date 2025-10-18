import { Router } from 'express'
const router = Router()

router.post('/', (req, res) => {
  const { message } = req.body ?? {}
  if (!message) return res.status(400).json({ error: 'message required' })
  res.json({ reply: `Aldım: "${message}" (backend yanıtı)` })
})

export default router

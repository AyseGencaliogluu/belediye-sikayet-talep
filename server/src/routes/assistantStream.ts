import { Router } from 'express'
const router = Router()

router.get('/', async (req, res) => {
  const message = String(req.query.message || '')
  if (!message) return res.status(400).end('message query required')

  // SSE başlıkları
  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache, no-transform')
  res.setHeader('Connection', 'keep-alive')

  // bağlantı kuruldu sinyali
  res.write(`event: ready\ndata: ok\n\n`)

  // örnek olarak parça parça yazıyoruz
  const chunks = [
    `Mesaj ulaştı: "${message}"`,
    ' İşleniyor...',
    ' Devam...',
    ' Bitti ✅'
  ]
  for (const c of chunks) {
    await new Promise(r => setTimeout(r, 400))
    res.write(`data: ${c}\n\n`)
  }

  res.write('event: done\ndata: bye\n\n')
  res.end()
})

export default router

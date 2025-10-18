import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { prisma } from '../db'               // <- routes/ içinden geldiğimiz için .. dikkat!

const router = Router()

// ---- Domain kuralları (demo alanlarını opsiyonel izinli tut) ----
const CITIZEN_EXTRA = (process.env.CITIZEN_EXTRA_DOMAINS ?? '')
  .split(',').map(s => s.trim().toLowerCase()).filter(Boolean)
const STAFF_EXTRA = (process.env.STAFF_EXTRA_DOMAINS ?? '')
  .split(',').map(s => s.trim().toLowerCase()).filter(Boolean)

const isCitizenEmailOk = (email: string) =>
  /@gmail\.com$/i.test(email) || CITIZEN_EXTRA.some(d => email.toLowerCase().endsWith('@' + d))

const isStaffEmailOk = (email: string) =>
  /@([a-z0-9-]+\.)*bel\.tr$/i.test(email) || STAFF_EXTRA.some(d => email.toLowerCase().endsWith('@' + d))

// 8+ karakter, 1 büyük harf, 1 rakam, 1 sembol
const isPasswordStrong = (pwd: string) =>
  /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(pwd)

// ----------------- REGISTER (vatandaş) -----------------
router.post('/register', async (req, res) => {
  const { email, password } = req.body ?? {}
  if (!email || !password) {
    return res.status(400).json({ error: 'email_password_required', message: 'E-posta ve şifre zorunludur.' })
  }
  if (!isCitizenEmailOk(email)) {
    return res.status(400).json({ error: 'citizen_domain', message: 'Vatandaş kayıtları için e-posta @gmail.com olmalıdır.' })
  }
  if (!isPasswordStrong(password)) {
    return res.status(400).json({ error: 'weak_password', message: 'Şifre en az 8 karakter, 1 büyük harf, 1 rakam ve 1 sembol içermelidir.' })
  }

  const exists = await prisma.user.findUnique({ where: { email } })
  if (exists) {
    return res.status(409).json({ error: 'exists', message: 'Bu e-posta ile bir hesap zaten var.' })
  }

  const hash = await bcrypt.hash(password, 10)
  const user = await prisma.user.create({ data: { email, passwordHash: hash, role: 'citizen' } })
  const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET!, { expiresIn: '7d' })
  res.json({ token, user: { id: user.id, email: user.email, role: user.role } })
})

// ----------------- LOGIN (her iki rol) -----------------
router.post('/login', async (req, res) => {
  const { email, password } = req.body ?? {}
  if (!email || !password) {
    return res.status(400).json({ error: 'email_password_required', message: 'E-posta ve şifre zorunludur.' })
  }

  const user = await prisma.user.findUnique({ where: { email } })
  // Kullanıcı yoksa veya şifre yanlışsa aynı hata (kötü niyetli keşfi zorlaştır)
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: 'invalid_credentials', message: 'E-posta veya şifre hatalı.' })
  }

  // Rol bazlı domain kuralı
  if (user.role === 'citizen' && !isCitizenEmailOk(email)) {
    return res.status(400).json({ error: 'citizen_domain', message: 'Vatandaş hesapları için e-posta @gmail.com olmalıdır.' })
  }
  if (user.role === 'staff' && !isStaffEmailOk(email)) {
    return res.status(400).json({ error: 'staff_domain', message: 'Personel hesapları için e-posta …bel.tr olmalıdır.' })
  }

  const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET!, { expiresIn: '7d' })
  res.json({ token, user: { id: user.id, email: user.email, role: user.role } })
})

// (opsiyonel) Demo seeding endpoint
router.post('/seed-demo', async (_req, res) => {
  const pwd = await bcrypt.hash('DemoSifre1!', 10)

  const staff = await prisma.user.upsert({
    where: { email: 'personel@ankara.bel.tr' },
    update: {},
    create: { email: 'personel@ankara.bel.tr', passwordHash: pwd, role: 'staff' }
  })

  // const citizen = await prisma.user.upsert({
  //   where: { email: 'citizen@demo.local' },
  //   update: {},
  //   create: { email: 'citizen@demo.local', passwordHash: pwd, role: 'citizen' }
  // })
   res.json({ ok: true, staff: { email: staff.email } })
})

export default router

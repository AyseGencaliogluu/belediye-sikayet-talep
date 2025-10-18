// API base
const base = import.meta.env.VITE_API_URL || ''

// ---- Token yardımcıları ----
export function setToken(t: string) { localStorage.setItem('token', t) }
export function getToken(): string | null { return localStorage.getItem('token') }
export function clearToken() { localStorage.removeItem('token') }

// ---- Header yardımcıları (TS için kesin tipler) ----
type HeadersDict = Record<string, string>
function authHeaders(): HeadersDict {
  const t = getToken()
  return t ? { Authorization: `Bearer ${t}` } : {}
}
function jsonHeaders(extra: HeadersDict = {}): HeadersInit {
  return { 'Content-Type': 'application/json', ...extra }
}

// ---- Yardımcı: server hata mesajını yakala ----
async function throwWithServerMessage(res: Response, fallback: string) {
  let msg = fallback
  try {
    const data = await res.json()
    if (data?.message) msg = data.message
  } catch { /* body yoksa sorun değil */ }
  throw new Error(msg)
}

// ---- Auth API ----
export async function login(email: string, password: string) {
  const res = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: jsonHeaders(), // <- kesin HeadersInit
    body: JSON.stringify({ email, password })
  })
  if (!res.ok) {
    await throwWithServerMessage(res, 'Giriş başarısız. E-posta/şifreyi kontrol edin.')
  }
  return res.json() as Promise<{ token: string, user: { id: number, email: string, role: 'citizen'|'staff' } }>
}

export async function register(email: string, password: string) {
  const res = await fetch(`${base}/api/auth/register`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ email, password })
  })
  if (!res.ok) {
    if (res.status === 409) throw new Error('Bu e-posta ile bir hesap zaten var.')
    await throwWithServerMessage(res, 'Kayıt başarısız.')
  }
  return res.json() as Promise<{ token: string, user: { id: number, email: string, role: 'citizen'|'staff' } }>
}

export async function me() {
  const res = await fetch(`${base}/api/auth/me`, {
    headers: authHeaders() as HeadersInit
  })
  if (!res.ok) throw new Error('me failed')
  return res.json() as Promise<{ id: number, email: string, role: 'citizen'|'staff' }>
}

// ---- Ticket API ----
export type TicketListItem = { id: number; title: string; status: string; createdAt: string }
export type Message = { id: number; ticketId: number; role: string; text: string; authorEmail?: string; createdAt: string }
export type Ticket = { id: number; title: string; content: string; status: string; createdAt: string; messages: Message[] }

export async function listTickets() {
  const res = await fetch(`${base}/api/tickets`, {
    headers: authHeaders() as HeadersInit
  })
  if (!res.ok) await throwWithServerMessage(res, 'Liste alınamadı.')
  return res.json() as Promise<TicketListItem[]>
}

export async function createTicket(title: string, content: string) {
  const res = await fetch(`${base}/api/tickets`, {
    method: 'POST',
    headers: jsonHeaders(authHeaders()),
    body: JSON.stringify({ title, content })
  })
  if (!res.ok) await throwWithServerMessage(res, 'Kayıt oluşturulamadı.')
  return res.json() as Promise<{ id: number }>
}

export async function getTicket(id: number) {
  const res = await fetch(`${base}/api/tickets/${id}`, {
    headers: authHeaders() as HeadersInit
  })
  if (!res.ok) await throwWithServerMessage(res, 'Detay alınamadı.')
  return res.json() as Promise<Ticket>
}

export async function addMessage(id: number, text: string) {
  const res = await fetch(`${base}/api/tickets/${id}/messages`, {
    method: 'POST',
    headers: jsonHeaders(authHeaders()),
    body: JSON.stringify({ text })
  })
  if (!res.ok) await throwWithServerMessage(res, 'Mesaj gönderilemedi.')
  return res.json()
}

export async function updateStatus(id: number, status: 'open'|'closed') {
  const res = await fetch(`${base}/api/tickets/${id}/status`, {
    method: 'PATCH',
    headers: jsonHeaders(authHeaders()),
    body: JSON.stringify({ status })
  })
  if (!res.ok) await throwWithServerMessage(res, 'Durum değiştirilemedi.')
  return res.json()
}

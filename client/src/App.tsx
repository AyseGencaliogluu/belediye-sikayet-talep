import { useEffect, useState } from "react";
import {
  login,
  register,
  me,
  setToken,
  getToken,
  clearToken,
  listTickets,
  createTicket,
  getTicket,
  addMessage,
  updateStatus,
} from "./services/api";
import type { TicketListItem, Ticket } from "./services/api";

type User = { id: number; email: string; role: "citizen" | "staff" } | null;

const FORCE_LOGIN = true; // sayfa yenilenince login ekranına düş (istersen false yap)

// === DOĞRULAMA YARDIMCILARI — KOMPONENT DIŞI (TEK KERE TANIMLA) ===
const isCitizenEmailOk = (email: string) => /@gmail\.com$/i.test(email);

const isStaffEmailOk = (email: string) =>
  /@([a-z0-9-]+\.)*bel\.tr$/i.test(email) || /@demo\.local$/i.test(email);

const isPasswordStrong = (pwd: string) =>
  /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(pwd);

// Hata mesajını güvenli çıkar (unknown -> string)
function errText(e: unknown, fallback: string): string {
  if (typeof e === "string") return e;
  if (e && typeof e === "object" && "message" in e) {
    const m = (e as { message?: unknown }).message;
    return typeof m === "string" ? m : fallback;
  }
  return fallback;
}

export default function App() {
  // Auth
  const [user, setUser] = useState<User>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");

  // Ticket
  const [tickets, setTickets] = useState<TicketListItem[]>([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selected, setSelected] = useState<Ticket | null>(null);
  const [newMsg, setNewMsg] = useState("");

  // Hızlı Yanıt (personel) – şablonlar
  const presets = [
    {
      label: "Talep alındı",
      text: "Talebiniz alınmıştır. İlgili birime yönlendirilmiştir.",
    },
    {
      label: "Değerlendirmede",
      text: "Başvurunuz ilgili birim tarafından değerlendirilmektedir. Gelişmeleri bu ekran üzerinden paylaşacağız.",
    },
    {
      label: "Eksik bilgi/belge",
      text: "Değerlendirme için ek bilgi/belge gerekmektedir. Lütfen açıklama ve gerekli belgeyi iletiniz.",
    },
    {
      label: "Yerinde inceleme",
      text: "Yerinde inceleme planlandı. Ekip belirtilen tarihte sahada olacaktır.",
    },
    {
      label: "Ekip yönlendirildi",
      text: "Ekip bugün 16:00’da adresinizde olacak. Tahmini işlem süresi 2 saattir.",
    },
    {
      label: "Tamamlandı",
      text: "İşlem tamamlanmıştır. Geri bildiriminiz için teşekkür ederiz.",
    },
    {
      label: "Yetki dışı",
      text: "Başvurunuz yetki alanımız dışındadır. Konu yetkili kuruma iletilmelidir.",
    },
  ];
  const [quick, setQuick] = useState(presets[0].text);

  // Açılış
  useEffect(() => {
    (async () => {
      if (FORCE_LOGIN) {
        clearToken();
        return;
      }
      if (!getToken()) return;
      try {
        const u = await me();
        setUser(u);
        const lst = await listTickets();
        setTickets(lst);
      } catch {
        clearToken();
        setUser(null);
      }
    })();
  }, []);
  async function doLogin(e?: React.FormEvent) {
    e?.preventDefault();
    setAuthError("");

    // Kullanıcıya erken uyarı
    const okDomain = isCitizenEmailOk(email) || isStaffEmailOk(email);
    if (!okDomain) {
      setAuthError(
        "E-posta uzantısı uygun değil. Vatandaş: @gmail.com, Personel: …bel.tr"
      );
      return;
    }

    try {
      const res = await login(email, password);
      setToken(res.token);
      setUser(res.user);
      const lst = await listTickets();
      setTickets(lst);
    } catch (err) {
      // <-- : any KALDIRILDI
      setAuthError(
        errText(err, "Giriş başarısız. E-posta/şifreyi kontrol edin.")
      );
    }
  }

  async function doRegister(e?: React.FormEvent) {
    e?.preventDefault();
    setAuthError("");
    if (!isCitizenEmailOk(email)) {
      setAuthError("Vatandaş kayıtları için e-posta @gmail.com olmalıdır.");
      return;
    }
    if (!isPasswordStrong(password)) {
      setAuthError(
        "Şifre en az 8 karakter, 1 büyük harf, 1 rakam ve 1 sembol içermelidir."
      );
      return;
    }
    try {
      const res = await register(email, password);
      setToken(res.token);
      setUser(res.user);
      const lst = await listTickets();
      setTickets(lst);
    } catch (err) {
      // <-- : any KALDIRILDI
      setAuthError(errText(err, "Kayıt başarısız."));
    }
  }
  function demoStaff(){
  setEmail('personel@ankara.bel.tr')
  setPassword('DemoSifre1!')
}
  function doLogout() {
    clearToken();
    setUser(null);
    setTickets([]);
    setSelected(null);
    setSelectedId(null);
  }

  // Ticket işlemleri
  async function handleCreateTicket() {
    if (!title || !content) return;
    const { id } = await createTicket(title, content);
    setTitle("");
    setContent("");
    const lst = await listTickets();
    setTickets(lst);
    setSelectedId(id);
    const t = await getTicket(id);
    setSelected(t);
  }
  async function openTicket(id: number) {
    setSelectedId(id);
    const t = await getTicket(id);
    setSelected(t);
  }
  async function sendTicketMessage() {
    if (!selectedId || !newMsg) return;
    await addMessage(selectedId, newMsg);
    setNewMsg("");
    const t = await getTicket(selectedId);
    setSelected(t);
  }
  async function addQuickReply() {
    if (!selectedId) {
      alert("Soldan bir başvuru seçin.");
      return;
    }
    await addMessage(selectedId, quick); // personel cevabı olarak eklenir
    const t = await getTicket(selectedId);
    setSelected(t);
  }

  // ---- GİRİŞ/KAYIT (tam ortada, bilgilendirme ile) ----
  if (!user) {
    return (
      <div className="auth-page">
        <div className="panel auth-card">
          <h2 style={{ marginTop: 0 }}>Belediye Şikayet Talep</h2>

          <p style={{ margin: "6px 0 10px", lineHeight: 1.5, opacity: 0.9 }}>
            <b>Belediye Başvuru & Şikayet Takip Sistemi</b> üzerinden; talep,
            şikayet ve önerilerinizi iletebilir, süreçlerinizi anlık takip
            edebilirsiniz. İlk kez geliyorsanız <b>Kayıt Ol</b>’a tıklayın.
            Zaten üyeyseniz <b>Giriş yap</b> ile devam edin.
          </p>
          <ul className="small" style={{ marginTop: 0 }}>
            <li>Başvuru oluşturun, durumunu görün.</li>
            <li>Personelden gelen mesajları okuyun ve yanıtlayın.</li>
            <li>Bildirimlerinizi tek sayfadan yönetin.</li>
          </ul>

          <form onSubmit={doLogin} style={{ marginTop: 10 }}>
            <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
  <input value={email} onChange={e=>setEmail(e.target.value)} placeholder="E-posta" />
  <input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Şifre" />
  <button type="submit">Giriş yap</button>
  <button type="button" onClick={doRegister}>Kayıt Ol</button>
  <button type="button" onClick={demoStaff}>Personel Girişi</button>  
</div>
            {authError && (
              <div style={{ color: "salmon", marginTop: 10 }}>{authError}</div>
            )}
            
          </form>
        </div>
      </div>
    );
  }

  // ---- GİRİŞTEN SONRA ----
  return (
    <div>
      {/* Başlığı projeyi anlatacak şekilde güncelledik */}
      <h1>Belediye Başvuru & Şikayet Takip Sistemi</h1>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          marginBottom: 12,
        }}
      >
        <span>
          Giriş yaptın: <b>{user.email}</b> (<i>{user.role}</i>)
        </span>
        <button onClick={doLogout} style={{ marginLeft: "auto" }}>
          Çıkış
        </button>
      </div>

      {/* Hızlı Yanıt — SADECE PERSONEL */}
      {user.role === "staff" && (
        <div className="panel" style={{ marginBottom: 16 }}>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>
            Hızlı Yanıt (personel)
          </div>
          <input
            value={quick}
            onChange={(e) => setQuick(e.target.value)}
            placeholder="Kısa, nazik bir yanıt yazın..."
          />
          <div
            style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}
          >
            {presets.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setQuick(p.text)}
              >
                {p.label}
              </button>
            ))}
            <button
              type="button"
              onClick={addQuickReply}
              style={{ marginLeft: "auto" }}
            >
              Yanıtı başvuruya ekle
            </button>
          </div>
          {!selectedId && (
            <div className="small" style={{ marginTop: 6 }}>
              Not: Yanıtı eklemek için soldan bir başvuru seçin.
            </div>
          )}
        </div>
      )}

      {/* Yeni Başvuru / Başvuru Detayı */}
      <div className="grid">
        {/* Sol: oluştur + liste */}
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>Yeni Başvuru</h2>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Başlık"
          />
          <textarea
            rows={5}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="İçerik"
            style={{ marginTop: 8 }}
          />
          <div style={{ marginTop: 8 }}>
            <button onClick={handleCreateTicket}>Kaydet</button>
          </div>

          <h3 style={{ marginTop: 24 }}>Başvurular</h3>
          <ul style={{ listStyle: "none", padding: 0 }}>
            {tickets.map((t) => (
              <li
                key={t.id}
                className="panel"
                style={{
                  padding: 10,
                  marginBottom: 8,
                  background: selectedId === t.id ? "#0a3" : "#151515",
                  cursor: "pointer",
                }}
                onClick={() => openTicket(t.id)}
              >
                <div>
                  <b>#{t.id}</b> — {t.title}
                </div>
                <div className="small">
                  {t.status} • {new Date(t.createdAt).toLocaleString()}
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Sağ: detay */}
        <div className="panel">
          <h2 style={{ marginTop: 0 }}>Başvuru Detayı</h2>
          {!selected && <p>Soldan bir başvuru seçin.</p>}
          {selected && (
            <>
              <p>
                <b>#{selected.id}</b> — {selected.title}{" "}
                <span className="small">({selected.status})</span>
              </p>

              {user.role === "staff" && (
                <div style={{ marginBottom: 8 }}>
                  <button
                    onClick={async () => {
                      const next =
                        selected.status === "open" ? "closed" : "open";
                      await updateStatus(
                        selected.id,
                        next as "open" | "closed"
                      );
                      const t = await getTicket(selected.id);
                      setSelected(t);
                      const lst = await listTickets();
                      setTickets(lst);
                    }}
                  >
                    {selected.status === "open" ? "Kapat" : "Yeniden Aç"}
                  </button>
                </div>
              )}

              <div className="panel" style={{ background: "#181818" }}>
                {selected.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`msg ${m.role === "assistant" ? "staff" : ""}`}
                  >
                    <div className="meta">
                      <b>{m.role === "assistant" ? "Personel" : "Vatandaş"}</b>
                      {m.authorEmail ? <> — {m.authorEmail}</> : null}
                      {" • "}
                      {new Date(m.createdAt).toLocaleString()}
                    </div>
                    <div>{m.text}</div>
                  </div>
                ))}
              </div>

              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <input
                  value={newMsg}
                  onChange={(e) => setNewMsg(e.target.value)}
                  placeholder="Mesaj yaz..."
                />
                <button onClick={sendTicketMessage}>Gönder</button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

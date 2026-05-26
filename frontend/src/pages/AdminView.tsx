import { useState } from 'react'
import UploadPanel from '../components/UploadPanel'
import './AdminView.css'

const ADMIN_PASSWORD = 'admin123'

export default function AdminView() {
  const [authed, setAuthed] = useState(false)
  const [pw, setPw] = useState('')
  const [error, setError] = useState(false)

  function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    if (pw === ADMIN_PASSWORD) {
      setAuthed(true)
      setError(false)
    } else {
      setError(true)
    }
  }

  if (!authed) {
    return (
      <div className="admin-login">
        <div className="admin-login-card">
          <h2>🔒 Admin Paneli</h2>
          <form onSubmit={handleLogin}>
            <input
              type="password"
              placeholder="Şifre girin"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              autoFocus
            />
            {error && <p className="admin-login-error">Yanlış şifre</p>}
            <button type="submit">Giriş Yap</button>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className="admin-view">
      <header className="admin-header">
        <h1>⚙️ Admin Paneli</h1>
        <p>PDF belgelerini yükleyin ve yönetin.</p>
      </header>
      <main className="admin-main">
        <UploadPanel onUploaded={() => {}} />
      </main>
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import Sidebar from '../components/Sidebar'
import TopBar from '../components/TopBar'
import { listFiles, uploadPDFs, deleteFile } from '../api'
import './AdminView.css'

const ADMIN_PASSWORD = import.meta.env.VITE_ADMIN_PASSWORD

function cleanFilename(raw: string, index: number): string {
  const idMatch = raw.match(/P\d+/i)
  if (idMatch) return idMatch[0].toUpperCase()
  let name = raw
  if (name.startsWith('ilan_')) name = name.slice('ilan_'.length)
  name = name.replace(/_referrerPage__2Ftr\.pdf$/i, '')
  name = name.replace(/\.pdf$/i, '')
  if (!name || /^\d+$/.test(name)) return `İlan #${index + 1}`
  return name
}

function LoginGate({ onAuth }: { onAuth: () => void }) {
  const [pw, setPw] = useState('')
  const [error, setError] = useState(false)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (pw === ADMIN_PASSWORD) { onAuth() }
    else { setError(true) }
  }

  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="login-icon">
          <span className="material-symbols-outlined" style={{ fontSize: 28 }}>lock</span>
        </div>
        <h2 className="login-title">Admin Paneli</h2>
        <p className="login-sub">Devam etmek için şifrenizi girin.</p>
        <form className="login-form" onSubmit={handleSubmit}>
          <input
            type="password"
            className={`login-input ${error ? 'error' : ''}`}
            placeholder="Şifre"
            value={pw}
            onChange={(e) => { setPw(e.target.value); setError(false) }}
            autoFocus
          />
          {error && <p className="login-error">Yanlış şifre. Tekrar deneyin.</p>}
          <button type="submit" className="login-btn">Giriş Yap</button>
        </form>
      </div>
    </div>
  )
}

export default function AdminView() {
  const [authed, setAuthed] = useState(false)
  const [files, setFiles] = useState<string[]>([])
  const [uploadDates, setUploadDates] = useState<Record<string, string>>({})
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [uploading, setUploading] = useState(false)
  const [deletingFile, setDeletingFile] = useState<string | null>(null)
  const [bulkDeleting, setBulkDeleting] = useState(false)
  const [uploadMsg, setUploadMsg] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  async function fetchFiles() {
    try {
      const res = await listFiles()
      setFiles(res.files)
      setSelected(new Set())
    } catch { /* ignore */ }
  }

  function toggleSelect(filename: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      next.has(filename) ? next.delete(filename) : next.add(filename)
      return next
    })
  }

  function toggleSelectAll() {
    setSelected(selected.size === files.length ? new Set() : new Set(files))
  }

  async function handleBulkDelete() {
    if (selected.size === 0) return
    if (!window.confirm(`${selected.size} doküman silinsin mi?`)) return
    setBulkDeleting(true)
    try {
      await Promise.all([...selected].map((f) => deleteFile(f)))
      await fetchFiles()
    } catch (err: unknown) {
      alert(`Silinemedi: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setBulkDeleting(false)
    }
  }

  useEffect(() => {
    if (authed) fetchFiles()
  }, [authed])

  async function handleFileInput(selected: FileList | null) {
    if (!selected || selected.length === 0) return
    const arr = Array.from(selected).filter((f) => f.name.endsWith('.pdf'))
    if (arr.length === 0) { setUploadMsg('Sadece PDF dosyaları kabul edilir.'); return }

    setUploading(true)
    setUploadMsg('')
    try {
      const results = await uploadPDFs(arr)
      const date = new Date().toLocaleDateString('tr-TR')
      setUploadDates((prev) => {
        const next = { ...prev }
        results.forEach((r) => { next[r.filename] = date })
        return next
      })
      setUploadMsg(`${arr.length} dosya başarıyla yüklendi.`)
      await fetchFiles()
    } catch (err: unknown) {
      setUploadMsg(`Hata: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  async function handleDelete(filename: string) {
    if (!window.confirm(`"${cleanFilename(filename, 0)}" silinsin mi?`)) return
    setDeletingFile(filename)
    try {
      await deleteFile(filename)
      await fetchFiles()
    } catch (err: unknown) {
      alert(`Silinemedi: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setDeletingFile(null)
    }
  }

  if (!authed) return <LoginGate onAuth={() => setAuthed(true)} />

  return (
    <div className="page-shell">
      <Sidebar />
      <div className="page-content">
        <TopBar section="System" label="Admin Dashboard" />
        <div className="admin-body">

          <div className="admin-page-header">
            <div>
              <h2 className="admin-page-title">Admin Dashboard</h2>
              <p className="admin-page-sub">Doküman yönetimi ve sistem durumu.</p>
            </div>
          </div>

          {/* Stats cards */}
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-icon blue">
                <span className="material-symbols-outlined">description</span>
              </div>
              <div>
                <p className="stat-label">Toplam Doküman</p>
                <p className="stat-value">{files.length}</p>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon slate">
                <span className="material-symbols-outlined">query_stats</span>
              </div>
              <div>
                <p className="stat-label">Sistem Sorguları</p>
                <p className="stat-value">—</p>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon green">
                <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
              </div>
              <div>
                <p className="stat-label">Sistem Durumu</p>
                <p className="stat-value green">Aktif</p>
              </div>
            </div>
          </div>

          {/* Documents table */}
          <div className="table-card">
            <div className="table-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <h3 className="table-title">Yüklenen Dokümanlar</h3>
                {selected.size > 0 && (
                  <button
                    className="btn-danger"
                    onClick={handleBulkDelete}
                    disabled={bulkDeleting}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: 16 }}>delete</span>
                    <span>{bulkDeleting ? 'Siliniyor…' : `${selected.size} Seçiliyi Sil`}</span>
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {uploadMsg && <span className="upload-feedback">{uploadMsg}</span>}
                <input
                  ref={inputRef}
                  type="file"
                  accept=".pdf"
                  multiple
                  style={{ display: 'none' }}
                  onChange={(e) => handleFileInput(e.target.files)}
                />
                <button
                  className="btn-primary"
                  onClick={() => inputRef.current?.click()}
                  disabled={uploading}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>
                  <span>{uploading ? 'Yükleniyor…' : 'Doküman Ekle'}</span>
                </button>
              </div>
            </div>

            <div className="table-scroll">
              <table className="doc-table">
                <thead>
                  <tr>
                    <th className="col-check">
                      <input
                        type="checkbox"
                        className="row-checkbox"
                        checked={files.length > 0 && selected.size === files.length}
                        onChange={toggleSelectAll}
                      />
                    </th>
                    <th>Doküman ID</th>
                    <th>Yüklenme Tarihi</th>
                    <th>Durum</th>
                    <th className="text-right">İşlemler</th>
                  </tr>
                </thead>
                <tbody>
                  {files.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="table-empty">
                        Henüz doküman yüklenmemiş.
                      </td>
                    </tr>
                  ) : (
                    files.map((f, i) => (
                      <tr key={f} className={selected.has(f) ? 'row-selected' : ''}>
                        <td className="col-check">
                          <input
                            type="checkbox"
                            className="row-checkbox"
                            checked={selected.has(f)}
                            onChange={() => toggleSelect(f)}
                          />
                        </td>
                        <td className="doc-id">{cleanFilename(f, i)}</td>
                        <td className="doc-meta">{uploadDates[f] ?? '—'}</td>
                        <td>
                          <span className="badge success">Başarılı</span>
                        </td>
                        <td className="text-right">
                          <button
                            className="action-btn delete"
                            onClick={() => handleDelete(f)}
                            disabled={deletingFile === f}
                            title="Sil"
                          >
                            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                              {deletingFile === f ? 'hourglass_empty' : 'delete'}
                            </span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      </div>
    </div>
  )
}

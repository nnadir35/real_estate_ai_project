import { useRef, useState } from 'react'
import { uploadPDF } from '../api'
import './UploadPanel.css'

interface Props {
  onUploaded: () => void
}

export default function UploadPanel({ onUploaded }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [message, setMessage] = useState('')

  async function handleFile(file: File) {
    setStatus('loading')
    setMessage('')
    try {
      const res = await uploadPDF(file)
      setStatus('done')
      setMessage(`✓ ${file.name} — ${res.chunks_indexed} parça indekslendi.`)
      onUploaded()
    } catch (err: unknown) {
      setStatus('error')
      setMessage(`Hata: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  function onInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault()
    const file = e.dataTransfer.files?.[0]
    if (file) handleFile(file)
  }

  return (
    <div
      className={`upload-panel ${status}`}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      onClick={() => inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".pdf"
        style={{ display: 'none' }}
        onChange={onInputChange}
      />

      {status === 'loading' && <p>Yükleniyor...</p>}
      {status !== 'loading' && (
        <>
          <p>📄 PDF sürükleyin ya da tıklayın</p>
          {message && <span className="upload-msg">{message}</span>}
        </>
      )}
    </div>
  )
}

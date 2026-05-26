import { useState } from 'react'
import UploadPanel from './components/UploadPanel'
import ChatWindow from './components/ChatWindow'
import './App.css'

export default function App() {
  const [docsReady, setDocsReady] = useState(false)

  return (
    <div className="app">
      <header className="app-header">
        <h1>🏠 Emlak Asistanı</h1>
        <p>PDF belgelerinizi yükleyin, ardından sorularınızı sorun.</p>
      </header>

      <main className="app-main">
        <UploadPanel onUploaded={() => setDocsReady(true)} />
        <ChatWindow enabled={docsReady} />
      </main>
    </div>
  )
}

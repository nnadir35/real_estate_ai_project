import { useEffect, useRef, useState } from 'react'
import { sendChat, Message, Source } from '../api'
import './ChatWindow.css'

const SESSION_ID = crypto.randomUUID()

interface ChatMessage extends Message {
  sources?: Source[]
}

interface Props {
  enabled: boolean
}

export default function ChatWindow({ enabled }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function handleSend() {
    const question = input.trim()
    if (!question || loading) return

    setMessages((prev) => [...prev, { role: 'user', content: question }])
    setInput('')
    setLoading(true)

    try {
      const res = await sendChat(question, SESSION_ID)
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: res.answer, sources: res.sources },
      ])
    } catch (err: unknown) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `Hata: ${err instanceof Error ? err.message : String(err)}` },
      ])
    } finally {
      setLoading(false)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="chat-window">
      <div className="chat-messages">
        {messages.length === 0 && (
          <p className="chat-placeholder">
            {enabled
              ? 'Belge yüklendi. Sorunuzu yazın...'
              : 'Önce bir PDF belgesi yükleyin.'}
          </p>
        )}

        {messages.map((msg, i) => (
          <div key={i} className={`chat-bubble ${msg.role}`}>
            <p>{msg.content}</p>
            {msg.sources && msg.sources.length > 0 && (
              <ul className="chat-sources">
                {msg.sources.map((s, j) => (
                  <li key={j}>
                    {s.file}{s.page != null ? ` — sayfa ${s.page + 1}` : ''}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}

        {loading && (
          <div className="chat-bubble assistant">
            <p className="chat-typing">Yanıt hazırlanıyor...</p>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      <div className="chat-input-row">
        <textarea
          className="chat-input"
          rows={2}
          placeholder={enabled ? 'Sorunuzu yazın...' : 'Önce PDF yükleyin'}
          disabled={!enabled || loading}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button
          className="chat-send"
          disabled={!enabled || loading || !input.trim()}
          onClick={handleSend}
        >
          Gönder
        </button>
      </div>
    </div>
  )
}

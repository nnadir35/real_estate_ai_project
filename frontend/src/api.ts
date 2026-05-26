const BASE = '/api'

export interface Message {
  role: 'user' | 'assistant'
  content: string
}

export interface Source {
  file: string
  page: number | null
}

export interface ChatResponse {
  answer: string
  session_id: string
  sources: Source[]
}

export async function sendChat(
  question: string,
  sessionId: string,
): Promise<ChatResponse> {
  const res = await fetch(`${BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, session_id: sessionId }),
  })
  if (!res.ok) throw new Error(await res.text())
  return res.json()
}

export async function uploadPDF(file: File): Promise<{ chunks_indexed: number }> {
  const form = new FormData()
  form.append('file', file)
  const res = await fetch(`${BASE}/upload`, { method: 'POST', body: form })
  if (!res.ok) throw new Error(await res.text())
  return res.json()
}

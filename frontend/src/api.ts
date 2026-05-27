/// <reference types="vite/client" />
const BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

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

async function extractError(res: Response): Promise<string> {
  try {
    const json = await res.json()
    return json?.detail ?? JSON.stringify(json)
  } catch {
    return await res.text() || `Sunucu hatası (${res.status})`
  }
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
  if (!res.ok) throw new Error(await extractError(res))
  return res.json()
}

export interface UploadResult {
  filename: string
  pages: number
  chunks_indexed: number
  status: string
}

export async function uploadPDFs(files: File[]): Promise<UploadResult[]> {
  const form = new FormData()
  for (const file of files) form.append('files', file)
  const res = await fetch(`${BASE}/upload`, { method: 'POST', body: form })
  if (!res.ok) throw new Error(await extractError(res))
  return res.json()
}

export async function listFiles(): Promise<{ files: string[] }> {
  const res = await fetch(`${BASE}/files`)
  if (!res.ok) throw new Error(await extractError(res))
  return res.json()
}

export async function deleteFile(filename: string): Promise<void> {
  const res = await fetch(`${BASE}/files/${encodeURIComponent(filename)}`, { method: 'DELETE' })
  if (!res.ok) throw new Error(await extractError(res))
}

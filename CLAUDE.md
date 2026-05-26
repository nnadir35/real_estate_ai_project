# Emlak RAG Chatbot

## Stack

- Backend: NestJS + TypeScript (port 3000)
- AI Layer: Python FastAPI + LangChain (port 8000)
- Vector DB: ChromaDB
- LLM: Claude API (claude-sonnet-4-20250514)
- Embeddings: OpenAI text-embedding-3-small
- Frontend: React + Vite (port 5173)
- Deploy: Railway

## Project Structure

- /backend → NestJS API gateway
- /ai-service → FastAPI + LangChain RAG pipeline
- /frontend → React chat UI

## Rules

- Each service runs independently
- REST APIs between services
- English comments allowed
- Keep it simple, no over-engineering

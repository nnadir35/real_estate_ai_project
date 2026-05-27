# Emlak AI Asistanı

A production RAG chatbot for real estate offices. Upload property listing PDFs and let customers ask questions in natural language.

## Live Demo
- Customer view: https://ref-591055704675.europe-west1.run.app
- Admin panel: https://ref-591055704675.europe-west1.run.app/admin

## Architecture
```
Frontend (React + Vite + nginx)
↓
Backend (FastAPI - API Gateway)
↓
AI Service (FastAPI + LangChain + ChromaDB)
↓
Claude API (Anthropic)
```

## Tech Stack

- **Frontend:** React, TypeScript, Vite, React Router, react-markdown
- **Backend:** Python, FastAPI, httpx
- **AI Layer:** LangChain, ChromaDB, HuggingFace sentence-transformers, Anthropic Claude API
- **Infrastructure:** Google Cloud Run, Docker, Cloud Build (CI/CD)

## Features

- PDF upload and automatic indexing
- Semantic search with ChromaDB vector database
- Natural language Q&A powered by Claude claude-sonnet-4-5
- Multilingual support (Turkish/English)
- Admin panel for document management
- Customer-facing chat interface
- CI/CD via Google Cloud Build

## Local Development

### Prerequisites
- Python 3.11+
- Node.js 20+
- Anthropic API key

### Setup

1. Clone the repo
```bash
git clone https://github.com/nnadir35/real_estate_ai_project
cd real_estate_ai_project
```

2. AI Service
```bash
cd ai-service
cp .env.example .env
# Add your ANTHROPIC_API_KEY to .env
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

3. Backend
```bash
cd backend
cp .env.example .env
pip install -r requirements.txt
uvicorn main:app --reload --port 3000
```

4. Frontend
```bash
cd frontend
cp .env.example .env
# Set VITE_API_URL and VITE_ADMIN_PASSWORD in .env
npm install
npm run dev
```

## Deployment

Deployed on Google Cloud Run with automatic CI/CD:
- Push to main branch → Cloud Build triggers → Docker build → Deploy

### Services
- `emlak-ai-service` - AI/RAG layer (2GiB RAM)
- `emlak-backend` - API gateway (512MiB RAM)
- `ref` - React frontend (nginx)

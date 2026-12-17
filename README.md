<div align="center">

# Emlak AI · Real Estate Assistant

**Turn property PDFs into a searchable conversation in Turkish or English.**

![React](https://img.shields.io/badge/React-086B86?logo=react&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-265FA5?logo=typescript&logoColor=white) ![FastAPI](https://img.shields.io/badge/FastAPI-007F73?logo=fastapi&logoColor=white) ![ChromaDB](https://img.shields.io/badge/ChromaDB-6546A7) ![Claude](https://img.shields.io/badge/Claude-A54E32?logo=anthropic&logoColor=white)

[Run locally](#local-development) · [Explore the architecture](#how-a-question-becomes-an-answer) · [Deployment](#deployment)

</div>

A real estate office can upload its existing listing sheets. Customers can then ask about rent, location and amenities without opening each PDF.

## A conversation about a listing

*Illustrative example with fictional data.*

| | |
| :--- | :--- |
| **Listing PDF** | Karşıyaka, İzmir · 2+1 · ₺32,000/month · Covered parking |
| **Customer** | Karşıyaka’da 35 bin TL altında kapalı otoparklı bir daire var mı? |
| **Assistant** | Evet. Karşıyaka’daki 2+1 dairenin aylık kirası 32.000 TL. İlanda kapalı otopark da belirtilmiş. |

## How a question becomes an answer

```mermaid
flowchart TD
    A[Agent uploads a PDF] --> B[FastAPI gateway]
    C[Customer asks a question] --> B
    B --> D[AI service]
    D -->|Index listing passages| E[(ChromaDB)]
    E -->|Relevant passages| D
    D -->|Question and context| F[Claude]
    F --> G[Answer in the chat]
```

| Component | Responsibility |
| :--- | :--- |
| [Web app](frontend/) | React and TypeScript provide the customer chat and the document management panel. |
| [API gateway](backend/) | FastAPI forwards uploads and chat requests to the AI service using HTTPX. |
| [Retrieval service](ai-service/) | Sentence Transformers embeds listing text. LangChain coordinates retrieval from ChromaDB and answer generation with Claude. |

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

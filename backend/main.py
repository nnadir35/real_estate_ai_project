import os
import httpx

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

load_dotenv()

app = FastAPI(title="Emlak Backend Gateway")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "https://ref-591055704675.europe-west1.run.app",
        "*",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

AI_SERVICE_URL = os.getenv("AI_SERVICE_URL", "http://localhost:8000")
PORT = int(os.getenv("PORT", 3000))


class ChatRequest(BaseModel):
    question: str
    session_id: str


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post("/upload")
async def upload(files: list[UploadFile] = File(...)):
    file_tuples = []
    for f in files:
        contents = await f.read()
        file_tuples.append(("files", (f.filename, contents, f.content_type)))

    try:
        async with httpx.AsyncClient(timeout=120.0) as client:
            response = await client.post(f"{AI_SERVICE_URL}/upload", files=file_tuples)
    except httpx.RequestError:
        raise HTTPException(status_code=503, detail="AI servisi şu anda erişilemiyor. Lütfen tekrar deneyin.")

    if response.status_code != 200:
        raise HTTPException(status_code=response.status_code, detail=response.text)

    return response.json()


@app.get("/files")
async def list_files():
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(f"{AI_SERVICE_URL}/files")
    except httpx.RequestError:
        raise HTTPException(status_code=503, detail="AI servisi şu anda erişilemiyor.")
    if response.status_code != 200:
        raise HTTPException(status_code=response.status_code, detail=response.text)
    return response.json()


@app.delete("/files/{filename:path}")
async def delete_file(filename: str):
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.delete(f"{AI_SERVICE_URL}/files/{filename}")
    except httpx.RequestError:
        raise HTTPException(status_code=503, detail="AI servisi şu anda erişilemiyor.")
    if response.status_code != 200:
        raise HTTPException(status_code=response.status_code, detail=response.text)
    return response.json()


@app.post("/chat")
async def chat(request: ChatRequest):
    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            response = await client.post(
                f"{AI_SERVICE_URL}/chat",
                json={"question": request.question, "session_id": request.session_id},
            )
    except httpx.RequestError:
        raise HTTPException(status_code=503, detail="AI servisi şu anda erişilemiyor. Lütfen tekrar deneyin.")

    if response.status_code != 200:
        raise HTTPException(status_code=response.status_code, detail=response.text)

    return response.json()

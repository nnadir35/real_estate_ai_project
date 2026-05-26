import os
import tempfile

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, UploadFile, File
from pydantic import BaseModel
from anthropic import Anthropic

from langchain_community.document_loaders import PyPDFLoader
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain_openai import OpenAIEmbeddings
from langchain_chroma import Chroma

load_dotenv()

app = FastAPI(title="Emlak RAG AI Service")

CHROMA_DIR = "./chroma_db"
COLLECTION_NAME = "emlak_docs"

embeddings = OpenAIEmbeddings(
    model="text-embedding-3-small",
    api_key=os.getenv("OPENAI_API_KEY"),
)

vectorstore = Chroma(
    collection_name=COLLECTION_NAME,
    embedding_function=embeddings,
    persist_directory=CHROMA_DIR,
)

text_splitter = RecursiveCharacterTextSplitter(
    chunk_size=1000,
    chunk_overlap=200,
)

anthropic_client = Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))

SYSTEM_PROMPT = (
    "Sen bir emlak asistanısın. Sadece verilen belgelerden cevap ver. "
    "Bilmiyorsan 'Bu konuda bilgim yok' de."
)

# session_id → [{"role": "user"|"assistant", "content": str}, ...]
conversation_history: dict[str, list[dict]] = {}


class ChatRequest(BaseModel):
    question: str
    session_id: str


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post("/upload")
async def upload(file: UploadFile = File(...)):
    if not file.filename.endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are accepted.")

    contents = await file.read()

    # PyPDFLoader dosya yolu ister, geçici dosyaya yazıyoruz
    with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
        tmp.write(contents)
        tmp_path = tmp.name

    try:
        loader = PyPDFLoader(tmp_path)
        pages = loader.load()
    finally:
        os.unlink(tmp_path)

    if not pages:
        raise HTTPException(status_code=422, detail="No text could be extracted from the PDF.")

    chunks = text_splitter.split_documents(pages)

    # Metadata'ya kaynak dosya adını ekle
    for chunk in chunks:
        chunk.metadata["source_file"] = file.filename

    vectorstore.add_documents(chunks)

    return {
        "filename": file.filename,
        "pages": len(pages),
        "chunks_indexed": len(chunks),
        "status": "ok",
    }


@app.post("/chat")
async def chat(request: ChatRequest):
    # 1. Soruyu ChromaDB'de ara, en benzer 4 chunk'ı getir
    results = vectorstore.similarity_search(request.question, k=4)

    if not results:
        return {
            "answer": "Bu konuda bilgim yok",
            "session_id": request.session_id,
            "sources": [],
        }

    # 2. Chunk'ları tek bir bağlam metni haline getir
    context = "\n\n---\n\n".join(doc.page_content for doc in results)

    user_message = (
        f"Aşağıdaki belgelerden yararlanarak soruyu yanıtla.\n\n"
        f"BELGELER:\n{context}\n\n"
        f"SORU: {request.question}"
    )

    # 3. Oturum geçmişini al; yeni kullanıcı mesajını ekle
    history = conversation_history.setdefault(request.session_id, [])
    history.append({"role": "user", "content": user_message})

    # Son 6 mesajı (3 tur) Claude'a gönder
    messages_to_send = history[-6:]

    # 4. Claude'a gönder
    response = anthropic_client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=1024,
        system=SYSTEM_PROMPT,
        messages=messages_to_send,
    )

    answer = response.content[0].text

    # Asistan yanıtını geçmişe ekle
    history.append({"role": "assistant", "content": answer})

    # 5. Kaynak belge bilgilerini topla (tekrar eden dosyaları filtrele)
    seen = set()
    sources = []
    for doc in results:
        source_file = doc.metadata.get("source_file", "unknown")
        page = doc.metadata.get("page", None)
        key = (source_file, page)
        if key not in seen:
            seen.add(key)
            sources.append({"file": source_file, "page": page})

    return {
        "answer": answer,
        "session_id": request.session_id,
        "sources": sources,
    }

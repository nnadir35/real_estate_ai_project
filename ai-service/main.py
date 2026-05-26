import os
import tempfile

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, UploadFile, File
from pydantic import BaseModel
from anthropic import Anthropic

from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_chroma import Chroma

load_dotenv()

app = FastAPI(title="Emlak RAG AI Service")

CHROMA_DIR = "./chroma_db"
COLLECTION_NAME = "emlak_docs"

embeddings = HuggingFaceEmbeddings(
    model_name="sentence-transformers/paraphrase-multilingual-mpnet-base-v2"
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
async def upload(files: list[UploadFile] = File(...)):
    results = []
    for file in files:
        if not file.filename.endswith(".pdf"):
            raise HTTPException(status_code=400, detail=f"{file.filename}: Only PDF files are accepted.")

        contents = await file.read()

        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
            tmp.write(contents)
            tmp_path = tmp.name

        try:
            loader = PyPDFLoader(tmp_path)
            pages = loader.load()
        finally:
            os.unlink(tmp_path)

        if not pages:
            raise HTTPException(status_code=422, detail=f"{file.filename}: No text could be extracted.")

        chunks = text_splitter.split_documents(pages)
        for chunk in chunks:
            chunk.metadata["source_file"] = file.filename

        vectorstore.add_documents(chunks)
        results.append({
            "filename": file.filename,
            "pages": len(pages),
            "chunks_indexed": len(chunks),
            "status": "ok",
        })

    return results


@app.get("/files")
async def list_files():
    collection = vectorstore._collection
    data = collection.get(include=["metadatas"])
    filenames = sorted({m.get("source_file", "unknown") for m in data["metadatas"] if m})
    return {"files": filenames}


@app.delete("/files/{filename:path}")
async def delete_file(filename: str):
    collection = vectorstore._collection
    data = collection.get(include=["metadatas"])
    ids_to_delete = [
        doc_id
        for doc_id, meta in zip(data["ids"], data["metadatas"])
        if meta.get("source_file") == filename
    ]
    if not ids_to_delete:
        raise HTTPException(status_code=404, detail=f"{filename} not found in index.")
    collection.delete(ids=ids_to_delete)
    return {"deleted": filename, "chunks_removed": len(ids_to_delete)}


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
        model="claude-sonnet-4-5",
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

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

CITIES = [
    "İstanbul", "istanbul",
    "Ankara", "ankara",
    "İzmir", "izmir",
    "Bursa", "bursa",
    "Antalya", "antalya",
    "Adana", "adana",
    "Konya", "konya",
    "Gaziantep", "gaziantep",
    "Mersin", "mersin",
    "Kocaeli", "kocaeli",
    "Eskişehir", "eskişehir",
    "Trabzon", "trabzon",
]

CITY_CANONICAL = {
    "istanbul": "İstanbul",
    "ankara": "Ankara",
    "izmir": "İzmir",
    "bursa": "Bursa",
    "antalya": "Antalya",
    "adana": "Adana",
    "konya": "Konya",
    "gaziantep": "Gaziantep",
    "mersin": "Mersin",
    "kocaeli": "Kocaeli",
    "eskişehir": "Eskişehir",
    "trabzon": "Trabzon",
}

DISTRICTS = [
    "Ataşehir", "ataşehir",
    "Kadıköy", "kadıköy",
    "Maltepe", "maltepe",
    "Şişli", "şişli",
    "Beşiktaş", "beşiktaş",
    "Üsküdar", "üsküdar",
    "Beyoğlu", "beyoğlu",
    "Bağcılar", "bağcılar",
    "Pendik", "pendik",
    "Kartal", "kartal",
    "Ümraniye", "ümraniye",
    "Sarıyer", "sarıyer",
    "Bahçelievler", "bahçelievler",
    "Çankaya", "çankaya",
    "Keçiören", "keçiören",
    "Mamak", "mamak",
    "Yenimahalle", "yenimahalle",
    "Etimesgut", "etimesgut",
    "Konak", "konak",
    "Bornova", "bornova",
    "Karşıyaka", "karşıyaka",
    "Buca", "buca",
    "Osmangazi", "osmangazi",
    "Nilüfer", "nilüfer",
    "Yıldırım", "yıldırım",
    "Muratpaşa", "muratpaşa",
    "Kepez", "kepez",
]

DISTRICT_CANONICAL = {
    "ataşehir": "Ataşehir",
    "kadıköy": "Kadıköy",
    "maltepe": "Maltepe",
    "şişli": "Şişli",
    "beşiktaş": "Beşiktaş",
    "üsküdar": "Üsküdar",
    "beyoğlu": "Beyoğlu",
    "bağcılar": "Bağcılar",
    "pendik": "Pendik",
    "kartal": "Kartal",
    "ümraniye": "Ümraniye",
    "sarıyer": "Sarıyer",
    "bahçelievler": "Bahçelievler",
    "çankaya": "Çankaya",
    "keçiören": "Keçiören",
    "mamak": "Mamak",
    "yenimahalle": "Yenimahalle",
    "etimesgut": "Etimesgut",
    "konak": "Konak",
    "bornova": "Bornova",
    "karşıyaka": "Karşıyaka",
    "buca": "Buca",
    "osmangazi": "Osmangazi",
    "nilüfer": "Nilüfer",
    "yıldırım": "Yıldırım",
    "muratpaşa": "Muratpaşa",
    "kepez": "Kepez",
}


def extract_city(text: str) -> str | None:
    lower = text.lower()
    for key, canonical in CITY_CANONICAL.items():
        if key in lower:
            return canonical
    return None


def extract_district(text: str) -> str | None:
    lower = text.lower()
    for key, canonical in DISTRICT_CANONICAL.items():
        if key in lower:
            return canonical
    return None


def extract_listing_type(text: str) -> str | None:
    lower = text.lower()
    if "kiralık" in lower or "kiralik" in lower:
        return "kiralık"
    if "satılık" in lower or "satilik" in lower:
        return "satılık"
    return None

CHROMA_DIR = "./chroma_db"
COLLECTION_NAME = "emlak_docs"

_embeddings = None
_vectorstore = None


def get_vectorstore() -> Chroma:
    global _embeddings, _vectorstore
    if _vectorstore is None:
        _embeddings = HuggingFaceEmbeddings(
            model_name="intfloat/multilingual-e5-large",
            encode_kwargs={"normalize_embeddings": True}
        )
        _vectorstore = Chroma(
            collection_name=COLLECTION_NAME,
            embedding_function=_embeddings,
            persist_directory=CHROMA_DIR,
        )
    return _vectorstore

text_splitter = RecursiveCharacterTextSplitter(
    chunk_size=1000,
    chunk_overlap=200,
)

anthropic_client = Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))

SYSTEM_PROMPT = """You are a real estate assistant. You only answer questions based on the property documents provided to you.
If no relevant documents are found, say exactly: 'I don't have any listings matching your criteria in our portfolio. Feel free to ask about other properties!'
Never make up property information."""

GREETING_KEYWORDS = {"hi", "hello", "hey", "merhaba", "selam", "hola", "salut", "ciao", "howdy", "greetings"}


def is_greeting(text: str) -> bool:
    normalized = text.strip().lower().rstrip("!.,")
    return normalized in GREETING_KEYWORDS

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
        full_text = " ".join(p.page_content for p in pages)
        doc_city = extract_city(full_text)
        doc_district = extract_district(full_text)
        doc_type = extract_listing_type(full_text)

        for chunk in chunks:
            chunk.page_content = "passage: " + chunk.page_content
            chunk.metadata["source_file"] = file.filename
            if doc_city:
                chunk.metadata["city"] = doc_city
            if doc_district:
                chunk.metadata["district"] = doc_district
            if doc_type:
                chunk.metadata["type"] = doc_type

        get_vectorstore().add_documents(chunks)
        results.append({
            "filename": file.filename,
            "pages": len(pages),
            "chunks_indexed": len(chunks),
            "status": "ok",
        })

    return results


@app.get("/files")
async def list_files():
    collection = get_vectorstore()._collection
    data = collection.get(include=["metadatas"])
    filenames = sorted({m.get("source_file", "unknown") for m in data["metadatas"] if m})
    return {"files": filenames}


@app.delete("/files/{filename:path}")
async def delete_file(filename: str):
    collection = get_vectorstore()._collection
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
    history = conversation_history.setdefault(request.session_id, [])

    # Return hardcoded welcome for first-message greetings
    if not history and is_greeting(request.question):
        welcome = "Hello! I'm your real estate assistant. I can help you find properties from our portfolio. What are you looking for?"
        history.append({"role": "user", "content": request.question})
        history.append({"role": "assistant", "content": welcome})
        return {"answer": welcome, "session_id": request.session_id, "sources": []}

    # 1. Detect city/district in question for metadata filtering
    question_city = extract_city(request.question)
    question_district = extract_district(request.question)

    chroma_filter: dict | None = None
    if question_city and question_district:
        chroma_filter = {"$and": [{"city": question_city}, {"district": question_district}]}
    elif question_city:
        chroma_filter = {"city": question_city}
    elif question_district:
        chroma_filter = {"district": question_district}

    k = 10 if chroma_filter else 6

    results = get_vectorstore().similarity_search(
        "query: " + request.question,
        k=k,
        filter=chroma_filter,
    )

    if not results:
        return {
            "answer": "I don't have information about that in our portfolio.",
            "session_id": request.session_id,
            "sources": [],
        }

    # 2. Build context from retrieved chunks
    context = "\n\n---\n\n".join(doc.page_content for doc in results)

    user_message = (
        f"Answer the question using the documents below.\n\n"
        f"DOCUMENTS:\n{context}\n\n"
        f"QUESTION: {request.question}"
    )

    # 3. Append user message to session history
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

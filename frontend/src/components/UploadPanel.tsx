import { useEffect, useRef, useState } from 'react';
import { uploadPDFs, listFiles, deleteFile } from '../api';

interface Props {
  onUploaded: () => void;
}

export default function UploadPanel({ onUploaded }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState('');
  const [uploadError, setUploadError] = useState(false);
  const [files, setFiles] = useState<string[]>([]);
  const [deletingFile, setDeletingFile] = useState<string | null>(null);

  async function fetchFiles() {
    try {
      const res = await listFiles();
      setFiles(res.files);
    } catch {
      // silently ignore
    }
  }

  useEffect(() => {
    fetchFiles();
  }, []);

  async function handleFiles(selected: FileList | null) {
    if (!selected || selected.length === 0) return;
    const arr = Array.from(selected).filter((f) => f.name.endsWith('.pdf'));
    if (arr.length === 0) {
      setUploadError(true);
      setUploadMsg('Sadece PDF dosyaları kabul edilir.');
      return;
    }
    setUploading(true);
    setUploadMsg('');
    setUploadError(false);
    try {
      const results = await uploadPDFs(arr);
      const summary = results
        .map((r) => `${r.filename} (${r.chunks_indexed} parça)`)
        .join(', ');
      setUploadMsg(`✓ ${summary}`);
      setUploadError(false);
      onUploaded();
      await fetchFiles();
    } catch (err: unknown) {
      setUploadError(true);
      setUploadMsg(`Hata: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  async function handleDelete(filename: string) {
    setDeletingFile(filename);
    try {
      await deleteFile(filename);
      await fetchFiles();
    } catch (err: unknown) {
      alert(`Silinemedi: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setDeletingFile(null);
    }
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    handleFiles(e.dataTransfer.files);
  }

  return (
    <div className="upload-panel-wrapper">
      <div
        className={`upload-drop-zone ${uploading ? 'loading' : uploadError ? 'error' : uploadMsg ? 'done' : ''}`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
        onClick={() => !uploading && inputRef.current?.click()}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf"
          multiple
          style={{ display: 'none' }}
          onChange={(e) => handleFiles(e.target.files)}
        />
        {uploading ? (
          <p>Yükleniyor...</p>
        ) : (
          <>
            <p>📄 PDF sürükleyin ya da tıklayın (çoklu seçim)</p>
            {uploadMsg && <span className="upload-msg">{uploadMsg}</span>}
          </>
        )}
      </div>

      {files.length > 0 && (
        <div className="file-scroll-track">
          {files.map((f) => (
            <div key={f} className="file-card">
              <span className="file-card-icon">📄</span>
              <span className="file-card-name">{f}</span>
              <button
                className="file-card-delete"
                onClick={() => handleDelete(f)}
                disabled={deletingFile === f}
              >
                {deletingFile === f ? '…' : 'Sil'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

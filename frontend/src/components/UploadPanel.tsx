import { useEffect, useRef, useState } from 'react';
import { uploadPDFs, listFiles, deleteFile } from '../api';
import './UploadPanel.css' with { type: 'css' };

interface Props {
  onUploaded: () => void;
  onFilesLoaded?: (count: number) => void;
}

function cleanFilename(raw: string, index: number): string {
  const idMatch = raw.match(/P\d+/i);
  if (idMatch) {
    return idMatch[0].toUpperCase();
  }

  let name = raw;
  if (name.startsWith('ilan_')) name = name.slice('ilan_'.length);
  name = name.replace(/_referrerPage__2Ftr\.pdf$/i, '');
  name = name.replace(/\.pdf$/i, '');

  if (!name || /^\d+$/.test(name)) {
    return `Listing #${index + 1}`;
  }
  return name;
}

export default function UploadPanel({ onUploaded, onFilesLoaded }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState('');
  const [uploadError, setUploadError] = useState(false);
  const [files, setFiles] = useState<string[]>([]);
  const [deletingFile, setDeletingFile] = useState<string | null>(null);
  const [clearingAll, setClearingAll] = useState(false);

  async function fetchFiles() {
    try {
      const res = await listFiles();
      setFiles(res.files);
      if (onFilesLoaded) onFilesLoaded(res.files.length);
    } catch {
      // ignore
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
      setUploadMsg('Only PDF files are accepted.');
      return;
    }

    setUploading(true);
    setUploadMsg('');
    setUploadError(false);

    try {
      await uploadPDFs(arr);
      setUploadMsg(`✓ ${arr.length} file(s) uploaded`);
      setUploadError(false);
      onUploaded();
      await fetchFiles();
    } catch (err: unknown) {
      setUploadError(true);
      setUploadMsg(`Error: ${err instanceof Error ? err.message : String(err)}`);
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
      alert(`Could not delete: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setDeletingFile(null);
    }
  }

  async function handleClearAll() {
    if (!window.confirm(`Delete all ${files.length} file(s)?`)) return;
    setClearingAll(true);
    try {
      await Promise.all(files.map((f) => deleteFile(f)));
      await fetchFiles();
    } catch (err: unknown) {
      alert(`Could not delete: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setClearingAll(false);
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
          <p>Uploading...</p>
        ) : (
          <>
            <p>📄 Drag & drop PDFs or click to browse</p>
            {uploadMsg && <span className="upload-msg">{uploadMsg}</span>}
          </>
        )}
      </div>

      {files.length > 0 && (
        <div className="file-list-section">
          <div className="file-list-header">
            <span className="file-count-badge">
              {files.length} document(s) uploaded
            </span>
            {files.length > 0 && (
              <button
                className="btn-clear-all"
                onClick={handleClearAll}
                disabled={clearingAll}
              >
                {clearingAll ? 'Deleting…' : 'Clear All'}
              </button>
            )}
          </div>

          <div className="file-list">
            {files.map((f, i) => (
              <div key={f} className="file-card">
                <span style={{ filter: 'grayscale(100%) opacity(70%)' }}>
                  📄
                </span>
                <span className="file-card-name" title={f}>
                  {cleanFilename(f, i)}
                </span>
                <button
                  className="file-card-delete"
                  onClick={() => handleDelete(f)}
                  disabled={deletingFile === f}
                >
                  {deletingFile === f ? '…' : 'Delete'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

import { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import Header from "../components/Header";
import { AdBannerHorizontal, AdBannerSquare } from "../components/AdBanner";
import "../components/AdBanner.css";
import toast from "react-hot-toast";
import { usePageSEO } from "../utils/usePageSEO";
import {
  Upload, Layers, Download, Trash2, ArrowUp, ArrowDown,
  CheckCircle, Loader, FileText
} from "lucide-react";
import "./Merge.css";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:5000";

export default function Merge() {
  usePageSEO({
    title: "Merge PDF & Word Documents Online Free | DocuFlow",
    description: "Combine multiple PDF and Word documents into a single organized file in seconds. Drag and drop reordering, 100% private and free.",
    canonical: "https://first-project-1f568.web.app/merge",
    keywords: "merge pdf online, combine pdf files, merge word documents, free pdf joiner, combine docx online",
  });

  const [files, setFiles]         = useState([]);
  const [mergeType, setMergeType] = useState("pdf");
  const [merging, setMerging]     = useState(false);
  const [result, setResult]       = useState(null);
  const [progress, setProgress]   = useState(0);

  const accept = mergeType === "pdf"
    ? { "application/pdf": [".pdf"] }
    : { "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"] };

  const onDrop = useCallback((accepted) => {
    setFiles(prev => [...prev, ...accepted.map(f => ({ file: f, id: `${Date.now()}-${Math.random()}` }))]);
    setResult(null);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept,
    maxSize: 50 * 1024 * 1024,
  });

  const moveUp   = (i) => { if (i === 0) return; const f = [...files]; [f[i-1], f[i]] = [f[i], f[i-1]]; setFiles(f); };
  const moveDown = (i) => { if (i === files.length-1) return; const f = [...files]; [f[i], f[i+1]] = [f[i+1], f[i]]; setFiles(f); };
  const remove   = (i) => setFiles(f => f.filter((_, idx) => idx !== i));

  const handleMerge = async () => {
    if (files.length < 2) { toast.error("Add at least 2 files to merge"); return; }
    setMerging(true); setProgress(10);
    try {
      const formData = new FormData();
      files.forEach(({ file }) => formData.append("files", file));
      formData.append("type", mergeType);

      setProgress(35);
      const res = await fetch(`${BACKEND_URL}/api/merge`, { method: "POST", body: formData });
      setProgress(85);

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Merge failed");
      }

      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      setResult({ url, name: `merged_document.${mergeType}` });
      setProgress(100);
      toast.success("Documents merged successfully!");
    } catch (e) {
      toast.error(e.message || "Merge failed. Backend may be starting up — try again in 30 s.");
      setProgress(0);
    }
    setMerging(false);
  };

  return (
    <div className="merge-page">
      <Header />
      <div className="merge-wrapper">

        {/* ── Main ── */}
        <div className="merge-main">
          <div className="page-header">
            <div className="badge badge-primary"><Layers size={12} /> Document Merger</div>
            <h1 className="page-title">Merge Documents</h1>
            <p className="page-subtitle">Combine multiple PDF or DOCX files into one. Reorder with the arrows.</p>
          </div>

          <AdBannerHorizontal />

          {/* Type selector */}
          <div className="merge-type-selector">
            {["pdf", "docx"].map(t => (
              <button
                key={t}
                className={`type-btn ${mergeType === t ? "active" : ""}`}
                onClick={() => { setMergeType(t); setFiles([]); setResult(null); }}
              >
                <FileText size={16} /> Merge {t.toUpperCase()}s
              </button>
            ))}
          </div>

          {/* Drop zone */}
          <div {...getRootProps()} className={`upload-zone ${isDragActive ? "drag-active" : ""}`}>
            <input {...getInputProps()} />
            <Upload size={32} className="upload-icon" />
            <p className="upload-text">
              {isDragActive ? "Drop files here" : `Add ${mergeType.toUpperCase()} files`}
            </p>
            <p className="upload-hint">Drop multiple files or click to browse</p>
          </div>

          {/* File list */}
          {files.length > 0 && (
            <div className="file-list-section">
              <h3 className="file-list-title">
                {files.length} file{files.length !== 1 ? "s" : ""} — use arrows to reorder
              </h3>
              <div className="file-list">
                {files.map(({ file, id }, idx) => (
                  <div key={id} className="file-list-item">
                    <div className="file-order">{idx + 1}</div>
                    <FileText size={18} className="file-icon-sm" />
                    <div className="file-info">
                      <span className="file-name">{file.name}</span>
                      <span className="file-size">{(file.size / 1024).toFixed(1)} KB</span>
                    </div>
                    <div className="file-controls">
                      <button className="btn btn-icon btn-ghost btn-sm" onClick={() => moveUp(idx)} disabled={idx === 0}><ArrowUp size={14} /></button>
                      <button className="btn btn-icon btn-ghost btn-sm" onClick={() => moveDown(idx)} disabled={idx === files.length - 1}><ArrowDown size={14} /></button>
                      <button className="btn btn-icon btn-danger btn-sm" onClick={() => remove(idx)}><Trash2 size={14} /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Progress */}
          {merging && (
            <div className="progress-section">
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${progress}%` }} />
              </div>
              <p className="progress-text">Merging… {progress}%</p>
            </div>
          )}

          {/* Actions */}
          <div className="merge-actions">
            <button
              className="btn btn-primary btn-lg"
              onClick={handleMerge}
              disabled={files.length < 2 || merging}
            >
              {merging
                ? <><Loader size={18} className="spin-icon" /> Merging…</>
                : <><Layers size={18} /> Merge {files.length > 0 ? files.length + " " : ""}Files</>}
            </button>
            {files.length > 0 && (
              <button className="btn btn-ghost" onClick={() => { setFiles([]); setResult(null); }}>
                Clear All
              </button>
            )}
          </div>

          {/* Result */}
          {result && (
            <div className="result-card card animate-fadeUp">
              <CheckCircle size={32} className="result-icon" />
              <div className="result-info">
                <h3>Merge Complete!</h3>
                <p>{files.length} documents merged → {result.name}</p>
              </div>
              <a href={result.url} download={result.name} className="btn btn-primary">
                <Download size={16} /> Download
              </a>
            </div>
          )}

          <div style={{ marginTop: 32 }}><AdBannerHorizontal /></div>
        </div>

        {/* ── Sidebar ── */}
        <aside className="merge-sidebar">
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>How It Works</h3>
            <div className="how-list">
              {[
                "Upload 2 or more PDF or DOCX files",
                "Drag or use arrows to reorder pages",
                "Click Merge to combine all files",
                "Download your merged document",
              ].map((s, i) => (
                <div key={i} className="how-item">
                  <span className="how-num">{i + 1}</span>
                  <span>{s}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="card">
            <h3 style={{ marginBottom: 8 }}>Supported Formats</h3>
            <p style={{ fontSize: 14, color: "var(--text-muted)", lineHeight: 1.6 }}>
              <strong>PDF</strong> — merge up to 20 PDFs at once.<br />
              <strong>DOCX</strong> — merge Word documents, preserving text.
            </p>
          </div>
          <AdBannerSquare />
        </aside>
      </div>
    </div>
  );
}

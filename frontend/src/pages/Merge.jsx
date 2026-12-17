import { useState, useCallback, useEffect } from "react";
import { Link } from "react-router-dom";
import { useDropzone } from "react-dropzone";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { AdBannerHorizontal } from "../components/AdBanner";
import "../components/AdBanner.css";
import "./ContentPages.css";
import toast from "react-hot-toast";
import { usePageSEO } from "../utils/usePageSEO";
import { mergePdfsClientSide, mergeDocxClientSide } from "../utils/clientConverter";
import {
  Upload, Layers, Download, Trash2, ArrowUp, ArrowDown,
  CheckCircle, Loader, FileText, GripVertical
} from "lucide-react";
import "./Merge.css";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:5000";

async function isBackendOnline() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${BACKEND_URL}/health`, { signal: controller.signal });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

export default function Merge() {
  usePageSEO({
    title: "Merge PDF & Word Documents Online Free | DocuFlow",
    description: "Combine multiple PDF and Word documents into a single organized file in seconds. Drag and drop reordering, 100% private and free.",
    canonical: "https://first-project-1f568.web.app/merge",
    keywords: "merge pdf online, combine pdf files, merge word documents, free pdf joiner, combine docx online",
  });

  const [files, setFiles]           = useState([]);
  const [mergeType, setMergeType]   = useState("pdf");
  const [merging, setMerging]       = useState(false);
  const [result, setResult]         = useState(null);
  const [progress, setProgress]     = useState(0);
  const [dragIndex, setDragIndex]   = useState(null);
  const [dragOverIdx, setDragOverIdx] = useState(null);

  useEffect(() => {
    return () => {
      if (result?.url) URL.revokeObjectURL(result.url);
    };
  }, [result]);

  const accept = mergeType === "pdf"
    ? { "application/pdf": [".pdf"] }
    : { "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"] };

  const onDrop = useCallback(async (accepted) => {
    if (!accepted.length) return;
    const prepared = await Promise.all(
      accepted.map(async (rawFile) => {
        const cleanName = rawFile.name.replace(/^~\$/, "");
        const file = cleanName !== rawFile.name
          ? new File([rawFile], cleanName, { type: rawFile.type })
          : rawFile;

        let pageCount = null;
        if (mergeType === "pdf") {
          try {
            const { PDFDocument } = await import("pdf-lib");
            const bytes = await file.arrayBuffer();
            const pdf = await PDFDocument.load(bytes);
            pageCount = pdf.getPageCount();
          } catch {
            pageCount = null;
          }
        }

        return {
          file,
          id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          pageCount,
        };
      })
    );

    setFiles(prev => [...prev, ...prepared]);
    setResult(prev => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
  }, [mergeType]);

  const onDropRejected = useCallback((rejections) => {
    const err = rejections?.[0]?.errors?.[0];
    if (err?.code === "file-too-large") {
      toast.error("File exceeds the 50 MB size limit.");
    } else {
      toast.error(`Please upload valid .${mergeType.toUpperCase()} files.`);
    }
  }, [mergeType]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    onDropRejected,
    accept,
    maxSize: 50 * 1024 * 1024,
  });

  const moveUp   = (i) => { if (i === 0) return; const f = [...files]; [f[i-1], f[i]] = [f[i], f[i-1]]; setFiles(f); };
  const moveDown = (i) => { if (i === files.length-1) return; const f = [...files]; [f[i], f[i+1]] = [f[i+1], f[i]]; setFiles(f); };
  const remove   = (i) => setFiles(f => f.filter((_, idx) => idx !== i));

  // HTML5 Drag & Drop reordering
  const handleDragStart = (idx) => setDragIndex(idx);
  const handleDragOver = (e, idx) => {
    e.preventDefault();
    if (dragOverIdx !== idx) setDragOverIdx(idx);
  };
  const handleDropReorder = (idx) => {
    if (dragIndex === null || dragIndex === idx) {
      setDragIndex(null);
      setDragOverIdx(null);
      return;
    }
    const updated = [...files];
    const [moved] = updated.splice(dragIndex, 1);
    updated.splice(idx, 0, moved);
    setFiles(updated);
    setDragIndex(null);
    setDragOverIdx(null);
  };

  const handleClearAll = () => {
    if (result?.url) URL.revokeObjectURL(result.url);
    setFiles([]);
    setResult(null);
    setProgress(0);
  };

  const handleMerge = async () => {
    if (files.length < 2) {
      toast.error("Add at least 2 files to merge");
      return;
    }
    setMerging(true);
    setProgress(15);
    if (result?.url) URL.revokeObjectURL(result.url);
    setResult(null);

    try {
      const rawFiles = files.map(item => item.file);
      let blob = null;
      let totalPages = null;

      if (mergeType === "pdf") {
        // Direct lossless browser merge with pdf-lib (instant & zero server needed)
        setProgress(50);
        const merged = await mergePdfsClientSide(rawFiles);
        blob = merged.blob;
        totalPages = merged.totalPages;
        setProgress(95);
      } else {
        // DOCX merge: use backend if online, otherwise instant client merge
        const serverUp = await isBackendOnline();
        setProgress(40);
        if (serverUp) {
          try {
            const formData = new FormData();
            rawFiles.forEach(f => formData.append("files", f));
            formData.append("type", mergeType);
            const res = await fetch(`${BACKEND_URL}/api/merge`, { method: "POST", body: formData });
            if (!res.ok) throw new Error("Server merge failed");
            blob = await res.blob();
          } catch (serverErr) {
            console.warn("Server DOCX merge failed, using browser fallback:", serverErr);
          }
        }
        if (!blob) {
          blob = await mergeDocxClientSide(rawFiles);
        }
        setProgress(95);
      }

      const url = URL.createObjectURL(blob);
      setResult({
        url,
        name: `merged_document.${mergeType}`,
        size: blob.size,
        totalPages,
      });
      setProgress(100);
      toast.success("Documents merged successfully!");
    } catch (e) {
      console.error("Merge error:", e);
      toast.error(e.message || "Merge failed.");
      setProgress(0);
    } finally {
      setMerging(false);
    }
  };

  return (
    <div className="merge-page">
      <Header />
      <div className="merge-wrapper">

        {/* Main */}
        <div className="merge-main">
          <div className="page-header">
            <div className="badge badge-primary"><Layers size={12} /> Document Merger</div>
            <h1 className="page-title">Merge Documents</h1>
            <p className="page-subtitle">Combine multiple PDF or DOCX files into one. Drag & drop or use arrows to reorder.</p>
          </div>

          {/* Type selector */}
          <div className="merge-type-selector">
            {["pdf", "docx"].map(t => (
              <button
                key={t}
                className={`type-btn ${mergeType === t ? "active" : ""}`}
                onClick={() => { setMergeType(t); handleClearAll(); }}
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
            <p className="upload-hint">Drop multiple files or click to browse (max 50 MB each)</p>
          </div>

          {/* File list */}
          {files.length > 0 && (
            <div className="file-list-section">
              <h3 className="file-list-title">
                {files.length} file{files.length !== 1 ? "s" : ""} — drag or use arrows to reorder
              </h3>
              <div className="file-list">
                {files.map(({ file, id, pageCount }, idx) => (
                  <div
                    key={id}
                    className={`file-list-item ${dragOverIdx === idx ? "drag-over-item" : ""}`}
                    draggable
                    onDragStart={() => handleDragStart(idx)}
                    onDragOver={(e) => handleDragOver(e, idx)}
                    onDragLeave={() => setDragOverIdx(null)}
                    onDrop={() => handleDropReorder(idx)}
                    onDragEnd={() => { setDragIndex(null); setDragOverIdx(null); }}
                  >
                    <GripVertical size={16} className="drag-handle-icon" title="Drag to reorder" />
                    <div className="file-order">{idx + 1}</div>
                    <FileText size={18} className="file-icon-sm" />
                    <div className="file-info">
                      <span className="file-name">{file.name}</span>
                      <span className="file-size">
                        {(file.size / 1024).toFixed(1)} KB
                        {pageCount !== null ? ` • ${pageCount} page${pageCount !== 1 ? "s" : ""}` : ""}
                      </span>
                    </div>
                    <div className="file-controls">
                      <button className="btn btn-icon btn-ghost btn-sm" onClick={() => moveUp(idx)} disabled={idx === 0} title="Move up"><ArrowUp size={14} /></button>
                      <button className="btn btn-icon btn-ghost btn-sm" onClick={() => moveDown(idx)} disabled={idx === files.length - 1} title="Move down"><ArrowDown size={14} /></button>
                      <button className="btn btn-icon btn-danger btn-sm" onClick={() => remove(idx)} title="Remove"><Trash2 size={14} /></button>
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
              <p className="progress-text">Merging... {progress}%</p>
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
                ? <><Loader size={18} className="spin-icon" /> Merging...</>
                : <><Layers size={18} /> Merge {files.length > 0 ? files.length + " " : ""}Files</>}
            </button>
            {files.length > 0 && (
              <button className="btn btn-ghost" onClick={handleClearAll} disabled={merging}>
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
                <p>
                  {files.length} documents merged → {result.name} ({(result.size / 1024).toFixed(1)} KB
                  {result.totalPages ? `, ${result.totalPages} pages` : ""})
                </p>
              </div>
              <a href={result.url} download={result.name} className="btn btn-primary">
                <Download size={16} /> Download
              </a>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <aside className="merge-sidebar">
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>How It Works</h3>
            <div className="how-list">
              {[
                "Upload 2 or more PDF or DOCX files",
                "Drag or use arrows to reorder files",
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
              <strong>PDF</strong> — instant lossless client-side merging.<br />
              <strong>DOCX</strong> — merge Word documents cleanly.
            </p>
          </div>
        </aside>
      </div>

      {/* Rich Publisher Reference Content */}
      <section className="tool-editorial-section">
        <article className="editorial-card">
          <h2>Lossless Document Merging Explained</h2>
          <p>
            Unlike workflows that flatten documents by printing or converting pages to screenshots before combining them, DocuFlow merges PDF documents at the object-tree level directly in your browser. Embedded vector fonts, sharp illustrations, and searchable text remain completely intact inside the final output PDF.
          </p>

          <div className="editorial-grid-2">
            <div className="editorial-mini-box">
              <h4>Exact Page Ordering &amp; Count Preview</h4>
              <p style={{ margin: 0, fontSize: 14 }}>
                Each queued PDF displays its page count right away. Drag items directly or use the Up/Down arrow controls to organize cover sheets, contracts, and appendices before merging.
              </p>
            </div>
            <div className="editorial-mini-box">
              <h4>Client-Side Zero-Upload Security</h4>
              <p style={{ margin: 0, fontSize: 14 }}>
                Sensitive PDF packets such as invoices, bank statements, and applications are combined inside client memory without sitting on external file servers.
              </p>
            </div>
          </div>

          <h3>Best Practices Before Combining Files</h3>
          <ul>
            <li>Check page orientation (portrait vs. landscape) across mixed PDF reports before assembling large packets.</li>
            <li>For Word documents, inspect heading hierarchy so merged sections flow cleanly under consistent typography.</li>
            <li>Need to pull pages or convert Word reports into PDF first? Convert them via our{" "}
              <Link to="/convert" style={{ color: "var(--accent-light)" }}>Document Converter</Link>{" "}
              and merge the resulting PDFs losslessly.
            </li>
          </ul>

          <div style={{ margin: "24px 0" }}>
            <AdBannerHorizontal />
          </div>

          <h3>Related Technical Guides</h3>
          <p>
            Learn more in our{" "}
            <Link to="/guides/pdf-merging-page-order-optimization" style={{ color: "var(--accent-light)" }}>
              PDF Merging &amp; Quality Preservation Guide
            </Link>{" "}
            and{" "}
            <Link to="/guides/client-side-document-privacy" style={{ color: "var(--accent-light)" }}>
              Client-Side Document Privacy Overview
            </Link>
            .
          </p>
        </article>
      </section>

      <Footer />
    </div>
  );
}

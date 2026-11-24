import { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import Header from "../components/Header";
import { AdBannerHorizontal, AdBannerSquare } from "../components/AdBanner";
import "../components/AdBanner.css";
import toast from "react-hot-toast";
import { usePageSEO } from "../utils/usePageSEO";
import {
  Upload, FileType, ArrowRight, Download, CheckCircle,
  FileText, Loader, AlertCircle
} from "lucide-react";
import "./Convert.css";

const CONVERSIONS = [
  { from: "pdf",  to: "docx", label: "PDF → DOCX", desc: "Convert PDF to editable Word doc" },
  { from: "pdf",  to: "doc",  label: "PDF → DOC",  desc: "Convert PDF to Word doc" },
  { from: "pdf",  to: "txt",  label: "PDF → TXT",  desc: "Extract plain text from PDF" },
  { from: "docx", to: "pdf",  label: "DOCX → PDF", desc: "Convert Word document to PDF" },
  { from: "doc",  to: "pdf",  label: "DOC → PDF",  desc: "Convert Word document to PDF" },
  { from: "docx", to: "txt",  label: "DOCX → TXT", desc: "Extract plain text from Word doc" },
  { from: "doc",  to: "txt",  label: "DOC → TXT",  desc: "Extract plain text from Word doc" },
  { from: "txt",  to: "pdf",  label: "TXT → PDF",  desc: "Convert text file to PDF" },
  { from: "txt",  to: "docx", label: "TXT → DOCX", desc: "Convert text file to Word doc" },
  { from: "xlsx", to: "pdf",  label: "XLSX → PDF", desc: "Convert Excel spreadsheet to PDF" },
  { from: "xls",  to: "pdf",  label: "XLS → PDF",  desc: "Convert Excel spreadsheet to PDF" },
];

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:5000";

export default function Convert() {
  usePageSEO({
    title: "Online Document Converter — PDF, DOCX, XLSX, TXT | DocuFlow",
    description: "Convert documents between PDF, Word DOCX, Excel XLSX, and Text with 100% layout and image preservation. Free, accurate, and instant.",
    canonical: "https://first-project-1f568.web.app/convert",
    keywords: "convert pdf to docx, convert docx to pdf, convert excel to pdf, online document converter free, pdf to word exact",
  });

  const [file, setFile]               = useState(null);
  const [targetFormat, setTargetFormat] = useState("");
  const [converting, setConverting]   = useState(false);
  const [result, setResult]           = useState(null);
  const [progress, setProgress]       = useState(0);

  const onDrop = useCallback((accepted) => {
    if (!accepted[0]) return;
    setFile(accepted[0]);
    setResult(null);
    setProgress(0);
    const ext = accepted[0].name.split(".").pop()?.toLowerCase();
    const avail = CONVERSIONS.filter(c => c.from === ext);
    if (avail.length > 0) setTargetFormat(avail[0].to);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    maxFiles: 1,
    maxSize: 50 * 1024 * 1024,
    accept: {
      "application/pdf": [".pdf"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
      "application/msword": [".doc"],
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
      "application/vnd.ms-excel": [".xls"],
      "text/plain": [".txt"],
    },
  });

  const fileExt = file?.name.split(".").pop()?.toLowerCase();
  const availableFormats = CONVERSIONS.filter(c => c.from === fileExt).map(c => c.to);

  const handleConvert = async () => {
    if (!file || !targetFormat) { toast.error("Select a file and target format"); return; }
    setConverting(true);
    setProgress(10);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("targetFormat", targetFormat);

      setProgress(30);
      const res = await fetch(`${BACKEND_URL}/api/convert`, {
        method: "POST",
        body: formData,
      });
      setProgress(80);

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Conversion failed");
      }

      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const outName = file.name.replace(/\.[^.]+$/, `.${targetFormat}`);
      setResult({ url, name: outName });
      setProgress(100);
      toast.success("Conversion complete!");
    } catch (e) {
      toast.error(e.message || "Conversion failed. Backend may be starting up — try again in 30 s.");
      setProgress(0);
    }
    setConverting(false);
  };

  return (
    <div className="convert-page">
      <Header />
      <div className="convert-wrapper">
        {/* ── Main ── */}
        <div className="convert-main">
          <div className="page-header">
            <div className="badge badge-primary"><FileType size={12} /> Format Converter</div>
            <h1 className="page-title">Convert Documents</h1>
            <p className="page-subtitle">Convert between PDF, DOCX, TXT, XLSX and more. Fast and free.</p>
          </div>

          <AdBannerHorizontal />

          {/* Upload */}
          <div {...getRootProps()} className={`upload-zone ${isDragActive ? "drag-active" : ""}`} style={{ marginTop: 24 }}>
            <input {...getInputProps()} />
            {file ? (
              <div className="file-selected">
                <FileText size={40} className="file-selected-icon" />
                <div>
                  <p className="file-selected-name">{file.name}</p>
                  <p className="file-selected-size">{(file.size / 1024).toFixed(1)} KB</p>
                </div>
              </div>
            ) : (
              <>
                <Upload size={36} className="upload-icon" />
                <p className="upload-text">{isDragActive ? "Drop your file here" : "Drag & drop a file to convert"}</p>
                <p className="upload-hint">PDF, DOCX, XLSX, TXT — max 50 MB</p>
              </>
            )}
          </div>

          {/* Format selection */}
          {file && (
            <div className="format-section">
              <h3 className="format-title">Convert to:</h3>
              {availableFormats.length === 0 ? (
                <div className="format-unsupported">
                  <AlertCircle size={20} />
                  <span>Conversion not supported for .{fileExt} files yet</span>
                </div>
              ) : (
                <div className="format-grid">
                  {availableFormats.map(fmt => (
                    <button
                      key={fmt}
                      className={`format-btn ${targetFormat === fmt ? "active" : ""}`}
                      onClick={() => setTargetFormat(fmt)}
                    >
                      <span className="format-ext">.{fmt.toUpperCase()}</span>
                      <span className="format-desc">
                        {CONVERSIONS.find(c => c.from === fileExt && c.to === fmt)?.desc}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Progress */}
          {converting && (
            <div className="progress-section">
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${progress}%` }} />
              </div>
              <p className="progress-text">Converting… {progress}%</p>
            </div>
          )}

          {/* Action */}
          <div className="convert-actions">
            <button
              className="btn btn-primary btn-lg"
              onClick={handleConvert}
              disabled={!file || !targetFormat || converting}
            >
              {converting
                ? <><Loader size={18} className="spin-icon" /> Converting…</>
                : <><FileType size={18} /> Convert Now <ArrowRight size={18} /></>}
            </button>
            {file && (
              <button className="btn btn-ghost" onClick={() => { setFile(null); setResult(null); }}>
                Clear
              </button>
            )}
          </div>

          {/* Result */}
          {result && (
            <div className="result-card card animate-fadeUp">
              <CheckCircle size={32} className="result-icon" />
              <div className="result-info">
                <h3>Conversion Complete!</h3>
                <p>{result.name}</p>
              </div>
              <a href={result.url} download={result.name} className="btn btn-primary">
                <Download size={16} /> Download
              </a>
            </div>
          )}

          <div style={{ marginTop: 32 }}><AdBannerHorizontal /></div>
        </div>

        {/* ── Sidebar ── */}
        <aside className="convert-sidebar">
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>Supported Conversions</h3>
            <div className="conversions-list">
              {CONVERSIONS.map(c => (
                <div key={`${c.from}-${c.to}`} className="conversion-item">
                  <span className="conv-from">.{c.from.toUpperCase()}</span>
                  <ArrowRight size={14} className="conv-arrow" />
                  <span className="conv-to">.{c.to.toUpperCase()}</span>
                </div>
              ))}
            </div>
          </div>
          <AdBannerSquare />
        </aside>
      </div>
    </div>
  );
}

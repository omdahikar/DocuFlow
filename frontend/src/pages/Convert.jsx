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
import { convertDocumentClientSide } from "../utils/clientConverter";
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
  { from: "xlsx", to: "csv",  label: "XLSX → CSV", desc: "Export spreadsheet to CSV" },
  { from: "xls",  to: "csv",  label: "XLS → CSV",  desc: "Export spreadsheet to CSV" },
  { from: "csv",  to: "pdf",  label: "CSV → PDF",  desc: "Convert CSV table to PDF" },
];

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:5000";

async function isBackendOnline() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    const res = await fetch(`${BACKEND_URL}/health`, { signal: controller.signal });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

export default function Convert() {
  usePageSEO({
    title: "Online Document Converter — PDF, DOCX, XLSX, TXT | DocuFlow",
    description: "Convert documents between PDF, Word DOCX, Excel XLSX, CSV, and Text with layout and image preservation. Free, accurate, and instant.",
    canonical: "https://first-project-1f568.web.app/convert",
    keywords: "convert pdf to docx, convert docx to pdf, convert excel to pdf, online document converter free, pdf to word exact",
  });

  const [file, setFile]                 = useState(null);
  const [targetFormat, setTargetFormat] = useState("");
  const [converting, setConverting]     = useState(false);
  const [result, setResult]             = useState(null);
  const [progress, setProgress]         = useState(0);

  // Clean up blob URLs on change/unmount
  useEffect(() => {
    return () => {
      if (result?.url) URL.revokeObjectURL(result.url);
    };
  }, [result]);

  const clearSelection = () => {
    if (result?.url) URL.revokeObjectURL(result.url);
    setFile(null);
    setTargetFormat("");
    setResult(null);
    setProgress(0);
  };

  const onDrop = useCallback((accepted) => {
    if (!accepted[0]) return;
    const rawFile = accepted[0];
    const cleanName = rawFile.name.replace(/^~\$/, "");
    const cleanFile = cleanName !== rawFile.name
      ? new File([rawFile], cleanName, { type: rawFile.type })
      : rawFile;

    setResult(prev => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    setFile(cleanFile);
    setProgress(0);
    const ext = cleanFile.name.split(".").pop()?.toLowerCase();
    const avail = CONVERSIONS.filter(c => c.from === ext);
    setTargetFormat(avail.length > 0 ? avail[0].to : "");
  }, []);

  const onDropRejected = useCallback((rejections) => {
    const firstErr = rejections?.[0]?.errors?.[0];
    if (firstErr?.code === "file-too-large") {
      toast.error("File exceeds the 50 MB limit.");
    } else {
      toast.error("Unsupported file format. Supported: PDF, DOCX, DOC, XLSX, XLS, CSV, TXT.");
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    onDropRejected,
    maxFiles: 1,
    maxSize: 50 * 1024 * 1024,
    accept: {
      "application/pdf": [".pdf"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
      "application/msword": [".doc"],
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
      "application/vnd.ms-excel": [".xls"],
      "text/csv": [".csv"],
      "text/plain": [".txt"],
    },
  });

  const fileExt = file?.name.split(".").pop()?.toLowerCase();
  const availableFormats = CONVERSIONS.filter(c => c.from === fileExt).map(c => c.to);

  const handleConvert = async () => {
    if (!file || !targetFormat) {
      toast.error("Select a file and target format");
      return;
    }

    setConverting(true);
    setProgress(15);
    if (result?.url) URL.revokeObjectURL(result.url);
    setResult(null);

    const outName = file.name.replace(/\.[^.]+$/, `.${targetFormat}`);

    try {
      let blob = null;
      let engine = "Browser Engine";

      // Check quickly if exact conversion backend is online
      const serverUp = await isBackendOnline();
      setProgress(35);

      if (serverUp) {
        try {
          const formData = new FormData();
          formData.append("file", file);
          formData.append("targetFormat", targetFormat);

          const res = await fetch(`${BACKEND_URL}/api/convert`, {
            method: "POST",
            body: formData,
          });
          setProgress(80);

          if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.error || "Server conversion failed");
          }

          blob = await res.blob();
          engine = "Exact Fidelity Engine";
        } catch (serverErr) {
          console.warn("Server conversion failed, falling back to browser engine:", serverErr);
        }
      }

      if (!blob) {
        setProgress(55);
        blob = await convertDocumentClientSide(file, targetFormat);
        setProgress(90);
      }

      const url = URL.createObjectURL(blob);
      setResult({ url, name: outName, size: blob.size, engine });
      setProgress(100);
      toast.success(`Conversion complete (${engine})!`);
    } catch (e) {
      console.error("Convert error:", e);
      toast.error(e.message || "Conversion failed for this file.");
      setProgress(0);
    } finally {
      setConverting(false);
    }
  };

  return (
    <div className="convert-page">
      <Header />
      <div className="convert-wrapper">
        {/* Main */}
        <div className="convert-main">
          <div className="page-header">
            <div className="badge badge-primary"><FileType size={12} /> Format Converter</div>
            <h1 className="page-title">Convert Documents</h1>
            <p className="page-subtitle">Convert between PDF, DOCX, TXT, XLSX, and CSV. Fast, private, and free.</p>
          </div>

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
                <p className="upload-hint">PDF, DOCX, DOC, XLSX, XLS, CSV, TXT — max 50 MB</p>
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
              <p className="progress-text">Converting... {progress}%</p>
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
                ? <><Loader size={18} className="spin-icon" /> Converting...</>
                : <><FileType size={18} /> Convert Now <ArrowRight size={18} /></>}
            </button>
            {file && (
              <button className="btn btn-ghost" onClick={clearSelection} disabled={converting}>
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
                <p>
                  {result.name} • {(result.size / 1024).toFixed(1)} KB ({result.engine})
                </p>
              </div>
                <a href={result.url} download={result.name} className="btn btn-primary">
                <Download size={16} /> Download
              </a>
            </div>
          )}
        </div>

        {/* Sidebar */}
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
        </aside>
      </div>

      {/* Rich Publisher Reference Content */}
      <section className="tool-editorial-section">
        <article className="editorial-card">
          <h2>How DocuFlow Format Conversion Works</h2>
          <p>
            Reliable file conversion requires understanding how each format stores typography, tables, and embedded assets. Plain-text formats like <strong>.txt</strong> and <strong>.csv</strong> store sequential characters, whereas Microsoft Word (<strong>.docx</strong>) and Excel (<strong>.xlsx</strong>) store structured XML hierarchies inside compressed ZIP archives, and <strong>.pdf</strong> files preserve fixed coordinates for exact print rendering.
          </p>

          <div className="editorial-grid-2">
            <div className="editorial-mini-box">
              <h4>Browser-First Privacy</h4>
              <p style={{ margin: 0, fontSize: 14 }}>
                Word, spreadsheet, CSV, and plain-text conversions run directly inside browser memory with zero third-party file retention, keeping contracts, financial tables, and notes private.
              </p>
            </div>
            <div className="editorial-mini-box">
              <h4>Layout Fidelity Preservation</h4>
              <p style={{ margin: 0, fontSize: 14 }}>
                When reconstructing PDF pages into editable DOCX documents, DocuFlow inspects reading columns, vector table borders, and embedded JPEG/PNG image streams so content remains editable without losing visual context.
              </p>
            </div>
          </div>

          <h3>Recommended Format Conversions</h3>
          <ul>
            <li><strong>PDF to DOCX:</strong> Ideal when you need to edit paragraphs, update table figures, or reuse content from finalized reports.</li>
            <li><strong>DOCX / DOC to PDF:</strong> Best before sending invoices, resumes, or signed proposals so margins and fonts stay identical across every operating system.</li>
            <li><strong>XLSX / XLS to CSV or PDF:</strong> Export clean UTF-8 CSV data for databases and scripts, or freeze workbook sheets into printable PDF tables.</li>
          </ul>

          <div style={{ margin: "24px 0" }}>
            <AdBannerHorizontal />
          </div>

          <h3>Related Documentation</h3>
          <p>
            Read our detailed technical articles in the{" "}
            <Link to="/guides/pdf-to-docx-layout-preservation" style={{ color: "var(--accent-light)" }}>
              PDF to DOCX Layout Preservation Guide
            </Link>
            ,{" "}
            <Link to="/guides/excel-csv-encoding-formatting-guide" style={{ color: "var(--accent-light)" }}>
              XLSX &amp; CSV Encoding Guide
            </Link>
            , or{" "}
            <Link to="/guides/troubleshooting-locked-corrupted-office-files" style={{ color: "var(--accent-light)" }}>
              Troubleshooting ~$ Temporary Lock Files
            </Link>
            .
          </p>
        </article>
      </section>

      <Footer />
    </div>
  );
}

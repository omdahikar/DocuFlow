import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { db } from "../firebase";
import { doc, getDoc, updateDoc, addDoc, collection, serverTimestamp } from "firebase/firestore";
import { loadFileBlob } from "../utils/fileStorage";
import toast from "react-hot-toast";
import Header from "../components/Header";
import { AdBannerSidebar } from "../components/AdBanner";
import "../components/AdBanner.css";
import {
  Save, Download, ArrowLeft, FileText, Bold, Italic, Underline,
  AlignLeft, AlignCenter, AlignRight, List, Link2, Image,
  ZoomIn, ZoomOut, ChevronLeft, ChevronRight, Printer,
  Type, Palette, RotateCcw, RotateCw, Maximize2
} from "lucide-react";
import "./Editor.css";

// PDF.js worker
import * as pdfjsLib from "pdfjs-dist";
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

export default function Editor() {
  const { docId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [docData, setDocData] = useState(null);
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(!!docId);
  const [saving, setSaving] = useState(false);
  const [docType, setDocType] = useState("txt");
  const [fileName, setFileName] = useState("Untitled Document");

  // PDF state
  const [pdfDoc, setPdfDoc] = useState(null);
  const [pageNum, setPageNum] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1.2);
  const canvasRef = useRef(null);

  // Editor ref for rich text
  const editorRef = useRef(null);

  // Load document
  useEffect(() => {
    if (!docId) { setLoading(false); return; }
    (async () => {
      try {
        const snap = await getDoc(doc(db, "documents", docId));
        if (!snap.exists()) { toast.error("Document not found"); navigate("/dashboard"); return; }
        const data = { id: snap.id, ...snap.data() };
        setDocData(data);
        setFileName(data.name);
        setDocType(data.type || "txt");

        // Resolve file URL — stored in IndexedDB (localId) or legacy base64 url
        const fileUrl = data.localId
          ? await loadFileBlob(data.localId)
          : data.url || null;

        if (!fileUrl) {
          toast.error("File not found in local storage. It may have been cleared.");
          setLoading(false);
          return;
        }

        if (data.type === "txt") {
          const res = await fetch(fileUrl);
          setContent(await res.text());
        } else if (data.type === "docx" || data.type === "doc") {
          try {
            const res = await fetch(fileUrl);
            const arrayBuffer = await res.arrayBuffer();
            const mammothModule = await import("mammoth/mammoth.browser.js");
            const mammoth = mammothModule.default || mammothModule;
            const result = await mammoth.convertToHtml({ arrayBuffer });
            setContent(result.value || "<p><em>(Empty document)</em></p>");
          } catch (docErr) {
            console.warn("Word parse error:", docErr);
            if (data.name?.startsWith("~$")) {
              setContent(`
                <div style="padding: 32px; text-align: center; max-width: 600px; margin: 40px auto; background: rgba(251, 146, 60, 0.1); border: 1px solid rgba(251, 146, 60, 0.3); border-radius: 12px;">
                  <h3 style="color: #fb923c; margin-bottom: 12px; font-size: 20px;">⚠️ Temporary Word Lock File</h3>
                  <p style="color: var(--text-secondary); line-height: 1.6; margin-bottom: 16px;">
                    <strong>${data.name}</strong> is a 162-byte lock file created automatically by Microsoft Word while the real document is open on your computer.
                  </p>
                  <p style="color: var(--text-primary); font-size: 15px;">
                    👉 Please upload the actual document (<strong>${data.name.replace(/^~\$/, "")}</strong>) instead.
                  </p>
                </div>
              `);
            } else {
              setContent(`
                <div style="padding: 32px; text-align: center; max-width: 600px; margin: 40px auto; background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.3); border-radius: 12px;">
                  <h3 style="color: #ef4444; margin-bottom: 12px; font-size: 20px;">Unable to Preview Document</h3>
                  <p style="color: var(--text-secondary); line-height: 1.6;">
                    This file could not be parsed as a standard Word document. You can still download it or convert it to PDF using the Converter tool.
                  </p>
                </div>
              `);
            }
          }
        } else if (data.type === "pdf") {
          loadPDF(fileUrl);
        }
      } catch (e) {
        toast.error("Failed to load document");
      }
      setLoading(false);
    })();
  }, [docId]);

  // PDF rendering
  const loadPDF = async (url) => {
    try {
      const loadingTask = pdfjsLib.getDocument(url);
      const pdfDocument = await loadingTask.promise;
      setPdfDoc(pdfDocument);
      setNumPages(pdfDocument.numPages);
    } catch (e) {
      toast.error("Failed to load PDF");
    }
  };

  const renderPage = useCallback(async () => {
    if (!pdfDoc || !canvasRef.current) return;
    const page = await pdfDoc.getPage(pageNum);
    const viewport = page.getViewport({ scale });
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    canvas.height = viewport.height;
    canvas.width = viewport.width;
    await page.render({ canvasContext: ctx, viewport }).promise;
  }, [pdfDoc, pageNum, scale]);

  useEffect(() => { renderPage(); }, [renderPage]);

  // Save
  const handleSave = async () => {
    setSaving(true);
    try {
      const textContent = docType === "txt"
        ? (editorRef.current?.innerText || content)
        : (editorRef.current?.innerHTML || content);

      if (docId) {
        await updateDoc(doc(db, "documents", docId), {
          content: textContent,
          updatedAt: serverTimestamp(),
        });
        toast.success("Saved!");
      } else {
        // Save new document
        const blob = new Blob([textContent], { type: "text/plain" });
        const name = `${fileName}.txt`;
        const storageRef = ref(storage, `documents/${user.uid}/${Date.now()}_${name}`);
        const snap = await uploadBytes(storageRef, blob);
        const url = await getDownloadURL(snap.ref);
        const newDoc = await addDoc(collection(db, "documents"), {
          uid: user.uid,
          name,
          size: blob.size,
          type: "txt",
          url,
          content: textContent,
          storagePath: snap.ref.fullPath,
          createdAt: serverTimestamp(),
        });
        navigate(`/editor/${newDoc.id}`);
        toast.success("Document saved!");
      }
    } catch (e) {
      toast.error("Save failed");
    }
    setSaving(false);
  };

  // Download
  const handleDownload = () => {
    const text = editorRef.current?.innerHTML || content;
    const blob = new Blob([text], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName || "document.html";
    a.click();
    URL.revokeObjectURL(url);
  };

  // Rich text commands
  const execCmd = (cmd, val = null) => {
    document.execCommand(cmd, false, val);
    editorRef.current?.focus();
  };

  if (loading) {
    return (
      <div className="editor-loading">
        <Header />
        <div className="loading-center">
          <div className="spinner" style={{ width: 48, height: 48 }} />
          <p>Loading document...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="editor-layout">
      <Header />

      <div className="editor-wrapper">
        {/* Editor Toolbar */}
        <div className="editor-toolbar glass">
          <button className="btn btn-ghost btn-sm" onClick={() => navigate("/dashboard")}>
            <ArrowLeft size={16} /> Back
          </button>

          <div className="toolbar-divider" />

          <input
            className="doc-name-input"
            value={fileName}
            onChange={e => setFileName(e.target.value)}
            placeholder="Document name..."
          />

          <div className="toolbar-divider" />

          {/* Text formatting - only for text/docx */}
          {(docType === "txt" || docType === "docx" || docType === "doc") && (
            <>
              <div className="toolbar-group">
                <button className="toolbar-btn" onClick={() => execCmd("bold")} title="Bold"><Bold size={16} /></button>
                <button className="toolbar-btn" onClick={() => execCmd("italic")} title="Italic"><Italic size={16} /></button>
                <button className="toolbar-btn" onClick={() => execCmd("underline")} title="Underline"><Underline size={16} /></button>
              </div>
              <div className="toolbar-divider" />
              <div className="toolbar-group">
                <button className="toolbar-btn" onClick={() => execCmd("justifyLeft")}><AlignLeft size={16} /></button>
                <button className="toolbar-btn" onClick={() => execCmd("justifyCenter")}><AlignCenter size={16} /></button>
                <button className="toolbar-btn" onClick={() => execCmd("justifyRight")}><AlignRight size={16} /></button>
              </div>
              <div className="toolbar-divider" />
              <div className="toolbar-group">
                <button className="toolbar-btn" onClick={() => execCmd("insertUnorderedList")}><List size={16} /></button>
                <button className="toolbar-btn" onClick={() => execCmd("undo")}><RotateCcw size={16} /></button>
                <button className="toolbar-btn" onClick={() => execCmd("redo")}><RotateCw size={16} /></button>
              </div>
              <div className="toolbar-group" style={{ marginLeft: 4 }}>
                <select className="toolbar-select" onChange={e => execCmd("fontSize", e.target.value)}>
                  <option value="3">Normal</option>
                  <option value="4">Large</option>
                  <option value="5">XL</option>
                  <option value="6">XXL</option>
                  <option value="2">Small</option>
                </select>
                <select className="toolbar-select" onChange={e => execCmd("formatBlock", e.target.value)}>
                  <option value="p">Paragraph</option>
                  <option value="h1">Heading 1</option>
                  <option value="h2">Heading 2</option>
                  <option value="h3">Heading 3</option>
                </select>
              </div>
              <div className="toolbar-divider" />
            </>
          )}

          {/* PDF controls */}
          {docType === "pdf" && (
            <>
              <div className="toolbar-group">
                <button className="toolbar-btn" onClick={() => setPageNum(p => Math.max(1, p - 1))} disabled={pageNum <= 1}>
                  <ChevronLeft size={16} />
                </button>
                <span className="page-info">{pageNum} / {numPages}</span>
                <button className="toolbar-btn" onClick={() => setPageNum(p => Math.min(numPages, p + 1))} disabled={pageNum >= numPages}>
                  <ChevronRight size={16} />
                </button>
              </div>
              <div className="toolbar-divider" />
              <div className="toolbar-group">
                <button className="toolbar-btn" onClick={() => setScale(s => Math.max(0.5, s - 0.2))}><ZoomOut size={16} /></button>
                <span className="page-info">{Math.round(scale * 100)}%</span>
                <button className="toolbar-btn" onClick={() => setScale(s => Math.min(3, s + 0.2))}><ZoomIn size={16} /></button>
              </div>
              <div className="toolbar-divider" />
            </>
          )}

          <div className="toolbar-spacer" />

          <button className="btn btn-ghost btn-sm" onClick={() => window.print()} title="Print">
            <Printer size={16} />
          </button>
          <button className="btn btn-ghost btn-sm" onClick={handleDownload}>
            <Download size={16} /> Download
          </button>
          <button className="btn btn-primary btn-sm" onClick={handleSave} disabled={saving}>
            {saving ? <span className="spinner" /> : <Save size={16} />}
            {saving ? "Saving..." : "Save"}
          </button>
        </div>

        {/* Editor Content */}
        <div className="editor-content-wrapper">
          <div className="editor-main-area">
            {/* PDF Viewer */}
            {docType === "pdf" && (
              <div className="pdf-viewer">
                <div className="pdf-canvas-wrapper">
                  <canvas ref={canvasRef} className="pdf-canvas" />
                </div>
              </div>
            )}

            {/* Text / DOCX Editor */}
            {(docType === "txt" || docType === "docx" || docType === "doc") && (
              <div className="text-editor-wrapper">
                <div
                  ref={editorRef}
                  className="text-editor"
                  contentEditable
                  suppressContentEditableWarning
                  dangerouslySetInnerHTML={{ __html: content || "<p>Start typing your document here...</p>" }}
                  onInput={e => setContent(e.target.innerHTML)}
                />
              </div>
            )}

            {/* New document (no type) */}
            {!docId && !docType && (
              <div className="text-editor-wrapper">
                <div
                  ref={editorRef}
                  className="text-editor"
                  contentEditable
                  suppressContentEditableWarning
                  onInput={e => setContent(e.target.innerHTML)}
                >
                  <p>Start typing your document here...</p>
                </div>
              </div>
            )}

            {/* New TXT document */}
            {!docId && (
              <div className="text-editor-wrapper">
                <div
                  ref={editorRef}
                  className="text-editor"
                  contentEditable
                  suppressContentEditableWarning
                  onInput={e => setContent(e.target.innerHTML)}
                >
                  <p>Start typing your document here...</p>
                </div>
              </div>
            )}
          </div>

          {/* Right sidebar with Ad */}
          <aside className="editor-sidebar">
            <div className="editor-sidebar-info">
              <h4>Document Info</h4>
              {docData && (
                <div className="doc-meta-list">
                  <div className="meta-item">
                    <span>Type</span>
                    <span className="badge badge-primary">{docType?.toUpperCase()}</span>
                  </div>
                  <div className="meta-item">
                    <span>Size</span>
                    <span>{docData.size ? (docData.size / 1024).toFixed(1) + " KB" : "—"}</span>
                  </div>
                </div>
              )}
            </div>
            <AdBannerSidebar />
          </aside>
        </div>
      </div>
    </div>
  );
}

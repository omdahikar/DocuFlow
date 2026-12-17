import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { db } from "../firebase";
import { doc, getDoc, updateDoc, addDoc, collection, serverTimestamp } from "firebase/firestore";
import { loadFileBlob, saveFileLocally, saveBlobLocally } from "../utils/fileStorage";
import { createDocxBlobFromLines, createPdfBlobFromText } from "../utils/clientConverter";
import toast from "react-hot-toast";
import DeleteAccountModal from "../components/DeleteAccountModal";
import { usePageSEO } from "../utils/usePageSEO";
import {
  Save, Download, ArrowLeft, FileText, Bold, Italic, Underline, Strikethrough,
  AlignLeft, AlignCenter, AlignRight, AlignJustify, List, ListOrdered, Link2, Image,
  ZoomIn, ZoomOut, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Printer, RotateCw, Maximize2, Minimize2,
  Table, Minus, Check, Clock, Eye, Sparkles, ChevronDown, RefreshCw, X,
  Indent, Outdent, Quote, Code2, Eraser, Undo2, Redo2, Search,
  Share2, Sun, Moon, LogOut, User as UserIcon, Plus, Info, Trash2,
  Copy, FileSpreadsheet, Presentation, FileCode, Upload, FileWarning, Layers
} from "lucide-react";
import "./Editor.css";

// PDF.js worker setup (local same-origin worker avoids CORS SecurityError)
import * as pdfjsLib from "pdfjs-dist";
try {
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL("/pdf.worker.min.mjs", window.location.origin).href;
} catch {
  pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
}

const TOOLBAR_CMDS = ["bold", "italic", "underline", "strikeThrough", "justifyLeft", "justifyCenter", "justifyRight", "justifyFull"];
const ZOOM_PRESETS = [50, 75, 90, 100, 125, 150, 200];

function PdfPageCanvas({ pdfDoc, pageNumber, scale, rotation, shouldRender, searchQuery }) {
  const canvasRef = useRef(null);
  const renderTaskRef = useRef(null);
  const [dims, setDims] = useState({ width: 734, height: 950 });
  const [highlights, setHighlights] = useState([]);

  useEffect(() => {
    let cancelled = false;

    const render = async () => {
      if (!pdfDoc) return;
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const viewport = page.getViewport({ scale, rotation });
        const cssW = Math.floor(viewport.width);
        const cssH = Math.floor(viewport.height);
        setDims({ width: cssW, height: cssH });

        if (!shouldRender || !canvasRef.current) return;

        if (renderTaskRef.current) {
          const prev = renderTaskRef.current;
          renderTaskRef.current = null;
          try {
            prev.cancel();
            await prev.promise;
          } catch {}
        }
        if (cancelled || !canvasRef.current) return;

        const pixelRatio = window.devicePixelRatio || 1;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext("2d");

        canvas.width = Math.floor(viewport.width * pixelRatio);
        canvas.height = Math.floor(viewport.height * pixelRatio);
        canvas.style.width = `${cssW}px`;
        canvas.style.height = `${cssH}px`;

        const renderContext = {
          canvasContext: ctx,
          viewport,
          transform: pixelRatio !== 1 ? [pixelRatio, 0, 0, pixelRatio, 0, 0] : null,
        };

        const task = page.render(renderContext);
        renderTaskRef.current = task;
        await task.promise;
        if (!cancelled) {
          renderTaskRef.current = null;
        }
      } catch (err) {
        if (err?.name !== "RenderingCancelledException" && !cancelled) {
          console.error(`Page ${pageNumber} render error:`, err);
        }
      }
    };

    render();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try { renderTaskRef.current.cancel(); } catch {}
        renderTaskRef.current = null;
      }
    };
  }, [pdfDoc, pageNumber, scale, rotation, shouldRender]);

  // Compute search match highlight rectangles on this page
  useEffect(() => {
    let cancelled = false;
    const q = (searchQuery || "").trim().toLowerCase();
    if (!pdfDoc || !shouldRender || !q) {
      setHighlights([]);
      return;
    }

    (async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;
        const viewport = page.getViewport({ scale, rotation });
        const textContent = await page.getTextContent();
        if (cancelled) return;

        const rects = [];
        for (const item of textContent.items) {
          const str = item.str || "";
          if (!str.toLowerCase().includes(q)) continue;
          const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
          const fontHeight = Math.hypot(tx[2], tx[3]) || 12;
          const itemWidth = Math.max(12, (item.width || 0) * scale);
          const left = tx[4];
          const top = tx[5] - fontHeight;
          rects.push({
            left: Math.max(0, left - 2),
            top: Math.max(0, top - 1),
            width: itemWidth + 4,
            height: fontHeight + 4,
          });
        }
        if (!cancelled) setHighlights(rects);
      } catch {
        if (!cancelled) setHighlights([]);
      }
    })();

    return () => { cancelled = true; };
  }, [pdfDoc, pageNumber, scale, rotation, shouldRender, searchQuery]);

  if (!shouldRender) {
    return (
      <div className="pdf-page-placeholder" style={{ width: dims.width, height: dims.height }}>
        <span>Loading page {pageNumber}...</span>
      </div>
    );
  }

  return (
    <div className="pdf-page-canvas-wrap" style={{ width: dims.width, height: dims.height }}>
      <canvas ref={canvasRef} className="pdf-canvas-element" />
      {highlights.length > 0 && (
        <div className="pdf-highlight-layer">
          {highlights.map((rect, idx) => (
            <span
              key={idx}
              className="pdf-text-highlight"
              style={{
                left: `${rect.left}px`,
                top: `${rect.top}px`,
                width: `${rect.width}px`,
                height: `${rect.height}px`,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function getExcelColName(index) {
  let name = "";
  let n = index;
  while (n >= 0) {
    name = String.fromCharCode((n % 26) + 65) + name;
    n = Math.floor(n / 26) - 1;
  }
  return name;
}

export default function Editor() {
  usePageSEO({
    title: "Document Viewer & Editor | DocuFlow Workspace",
    description: "Private document reading and editing workspace in DocuFlow.",
    canonical: "https://first-project-1f568.web.app/editor",
    robots: "noindex, nofollow",
  });
  const { docId } = useParams();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  // Document metadata & status
  const [docData, setDocData]         = useState(null);
  const [content, setContent]         = useState("");
  const [loading, setLoading]         = useState(!!docId);
  const [saving, setSaving]           = useState(false);
  const [docType, setDocType]         = useState("docx");
  const [fileName, setFileName]       = useState("Untitled document");
  const [fileSize, setFileSize]       = useState(0);
  const [sourceUrl, setSourceUrl]     = useState(null);
  const [hasChanges, setHasChanges]   = useState(false);
  const [lastSaved, setLastSaved]     = useState(null);
  const [fullscreen, setFullscreen]   = useState(false);
  const [showRuler, setShowRuler]     = useState(true);
  const [showSidePanel, setShowSidePanel] = useState(false);
  const [cacheMissing, setCacheMissing] = useState(false);

  // Uploaded documents are opened in pure View-Only mode;
  // New blank documents (or documents created with DocuFlow Editor) stay editable!
  const isViewerMode = Boolean(docId && docData?.source !== "editor");

  // Menus
  const [openMenu, setOpenMenu]             = useState(null);
  const [userMenuOpen, setUserMenuOpen]     = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Universal Zoom Level (40 - 250%)
  const [zoomLevel, setZoomLevel]     = useState(100);

  // Editor formatting state
  const [activeFormats, setActiveFormats] = useState({});
  const [fontSize, setFontSizeState]  = useState(11);
  const [lineSpacing, setLineSpacing] = useState("1.7");

  // Universal Find & Replace
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [findText, setFindText]       = useState("");
  const [replaceText, setReplaceText] = useState("");
  const [matchCount, setMatchCount]   = useState(0);
  const [pdfSearchMatches, setPdfSearchMatches] = useState([]); // Array of page numbers
  const [pdfMatchCursor, setPdfMatchCursor]     = useState(0);

  // Word Count Dialog & Stats
  const [showWordCountModal, setShowWordCountModal] = useState(false);
  const [wordCount, setWordCount]     = useState(0);
  const [charCount, setCharCount]     = useState(0);
  const [charNoSpaces, setCharNoSpaces] = useState(0);

  // ── PDF SPECIFIC STATE ────────────────────────────────────────────────────
  const [pdfDoc, setPdfDoc]                 = useState(null);
  const [pageNum, setPageNum]               = useState(1);
  const [pageInputStr, setPageInputStr]     = useState("1");
  const [numPages, setNumPages]             = useState(0);
  const [pdfScale, setPdfScale]             = useState(1.25);
  const [pdfRotation, setPdfRotation]       = useState(0);
  const [pdfViewLayout, setPdfViewLayout]   = useState("continuous"); // "continuous" | "single"
  const [visiblePdfPages, setVisiblePdfPages] = useState(() => new Set([1, 2, 3]));
  const [editorInitVersion, setEditorInitVersion] = useState(0);
  const programmaticScrollUntilRef        = useRef(0);

  // ── SPREADSHEET (XLSX / XLS / CSV) STATE ─────────────────────────────────
  const [sheetNames, setSheetNames]         = useState([]);
  const [activeSheet, setActiveSheet]       = useState("");
  const [sheetsData, setSheetsData]         = useState({});
  const [sheetSearch, setSheetSearch]       = useState("");
  const [visibleRowLimit, setVisibleRowLimit] = useState(300);

  // ── PRESENTATION (PPTX / PPT) STATE ──────────────────────────────────────
  const [slides, setSlides]                 = useState([]);
  const [currentSlide, setCurrentSlide]     = useState(1);

  // ── TEXT VIEWER (TXT / MD / JSON / LOG) STATE ────────────────────────────
  const [showLineNumbers, setShowLineNumbers] = useState(true);
  const [wrapLines, setWrapLines]           = useState(true);
  const [isMonospace, setIsMonospace]       = useState(false);

  // Refs
  const editorRef     = useRef(null);
  const viewportRef   = useRef(null);
  const autoSaveTimer = useRef(null);
  const menuBarRef    = useRef(null);
  const userMenuRef   = useRef(null);
  const exportMenuRef = useRef(null);
  const objectUrlsRef = useRef([]);

  const registerObjectUrl = (url) => {
    if (url && url.startsWith("blob:")) {
      objectUrlsRef.current.push(url);
    }
    return url;
  };

  useEffect(() => {
    return () => {
      objectUrlsRef.current.forEach((u) => {
        try { URL.revokeObjectURL(u); } catch {}
      });
      objectUrlsRef.current = [];
    };
  }, []);

  // Sync pageInputStr when pageNum changes
  useEffect(() => {
    setPageInputStr(String(pageNum));
  }, [pageNum]);

  // Close all dropdown menus on outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (menuBarRef.current && !menuBarRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target)) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  // ── 1. Load document ──────────────────────────────────────────────────────
  const loadDocumentData = useCallback(async () => {
    if (!docId) {
      setDocData(null);
      setDocType("docx");
      setFileName("Untitled document");
      setLoading(false);
      setContent("<p>Start typing your document here...</p>");
      setEditorInitVersion(v => v + 1);
      return;
    }

    setLoading(true);
    setCacheMissing(false);
    setPdfDoc(null);
    setSlides([]);
    setSheetsData({});

    try {
      const snap = await getDoc(doc(db, "documents", docId));
      if (!snap.exists()) {
        toast.error("Document not found");
        navigate("/dashboard");
        return;
      }

      const data = { id: snap.id, ...snap.data() };
      setDocData(data);
      setFileName(data.name || "Untitled document");
      setFileSize(data.size || 0);

      const rawExt = data.name?.split(".").pop()?.toLowerCase();
      let detectedType = data.type || rawExt || "docx";
      if (rawExt === "csv") detectedType = "csv";
      if (rawExt === "pptx" || rawExt === "ppt") detectedType = rawExt;
      if (rawExt === "xlsx" || rawExt === "xls") detectedType = rawExt;
      setDocType(detectedType);

      // If this doc was created inside DocuFlow Editor and has HTML content stored directly
      if (data.source === "editor" && data.content) {
        setContent(data.content);
        setEditorInitVersion(v => v + 1);
        setLoading(false);
        return;
      }

      const fileUrl = data.localId
        ? registerObjectUrl(await loadFileBlob(data.localId))
        : data.url || null;

      setSourceUrl(fileUrl);

      if (!fileUrl && !data.content) {
        setCacheMissing(true);
        setLoading(false);
        return;
      }

      if (detectedType === "pdf") {
        if (fileUrl) {
          await loadPDF(fileUrl);
        } else {
          setCacheMissing(true);
        }
      } else if (detectedType === "xlsx" || detectedType === "xls" || detectedType === "csv") {
        if (fileUrl) {
          await loadSpreadsheet(fileUrl);
        } else {
          setCacheMissing(true);
        }
      } else if (detectedType === "pptx" || detectedType === "ppt") {
        if (fileUrl) {
          await loadPresentation(fileUrl, detectedType);
        } else {
          setCacheMissing(true);
        }
      } else if (detectedType === "docx" || detectedType === "doc") {
        if (fileUrl) {
          await loadWordDoc(fileUrl, data, detectedType);
        } else if (data.content) {
          setContent(data.content);
        } else {
          setCacheMissing(true);
        }
      } else {
        // Plain text / code (txt, md, json, log)
        if (fileUrl) {
          const res = await fetch(fileUrl);
          const text = await res.text();
          setContent(text);
        } else if (data.content) {
          setContent(data.content);
        }
      }
    } catch (e) {
      console.error("Load error:", e);
      toast.error("Failed to load document: " + (e.message || "Unknown error"));
    } finally {
      setLoading(false);
    }
  }, [docId, navigate]);

  useEffect(() => {
    loadDocumentData();
  }, [loadDocumentData]);

  // ── Word Document Loader ──────────────────────────────────────────────────
  const loadWordDoc = async (fileUrl, data, ext) => {
    if (ext === "doc") {
      setContent(`<div class="doc-viewer-notice">
        <h3>Legacy Word Document (.doc)</h3>
        <p><strong>${data.name}</strong> uses the older binary Word 97–2003 format (.doc). Download the original file or use the Document Converter to convert it to PDF or DOCX for full preview.</p>
      </div>`);
      return;
    }

    try {
      const res = await fetch(fileUrl);
      const arrayBuffer = await res.arrayBuffer();
      const mammothModule = await import("mammoth/mammoth.browser.js");
      const mammoth = mammothModule.default || mammothModule;
      const result = await mammoth.convertToHtml({ arrayBuffer });
      setContent(result.value || "<p><em>(Empty document)</em></p>");
    } catch (docErr) {
      console.warn("Mammoth parse warning:", docErr);
      if (data.content) {
        setContent(data.content);
      } else {
        setContent(`<div class="doc-viewer-notice">
          <h3>${data.name || "Word Document"}</h3>
          <p>Could not render this Word file directly in the browser. You can download the original file or convert it to PDF via the Convert tool.</p>
        </div>`);
      }
    }
  };

  // ── Spreadsheet Loader (XLSX / XLS / CSV) ─────────────────────────────────
  const loadSpreadsheet = async (fileUrl) => {
    try {
      const res = await fetch(fileUrl);
      const arrayBuffer = await res.arrayBuffer();
      const XLSX = await import("xlsx");
      const workbook = XLSX.read(arrayBuffer, { type: "array" });

      const parsedSheets = {};
      workbook.SheetNames.forEach(name => {
        const sheet = workbook.Sheets[name];
        const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
        parsedSheets[name] = rows;
      });

      setSheetNames(workbook.SheetNames);
      setActiveSheet(workbook.SheetNames[0] || "");
      setSheetsData(parsedSheets);
      setVisibleRowLimit(300);
    } catch (err) {
      console.error("Spreadsheet parse error:", err);
      toast.error("Failed to parse spreadsheet");
    }
  };

  // ── Presentation Loader (PPTX & PPT) ──────────────────────────────────────
  const loadPresentation = async (fileUrl, ext) => {
    if (ext === "ppt") {
      setSlides([{
        slideNumber: 1,
        title: "Legacy PowerPoint File (.ppt)",
        paragraphs: ["Legacy binary .ppt presentations cannot be parsed directly in the browser. Download the file or save it as .pptx to preview slides here."],
        body: ["Legacy binary .ppt presentations cannot be parsed directly in the browser. Download the file or save it as .pptx to preview slides here."],
        images: [],
      }]);
      setCurrentSlide(1);
      return;
    }

    try {
      const res = await fetch(fileUrl);
      const arrayBuffer = await res.arrayBuffer();
      const JSZipModule = await import("jszip");
      const JSZip = JSZipModule.default || JSZipModule;
      const zip = await JSZip.loadAsync(arrayBuffer);

      const slideFiles = Object.keys(zip.files)
        .filter(name => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
        .sort((a, b) => {
          const numA = parseInt(a.match(/\d+/)?.[0] || "0", 10);
          const numB = parseInt(b.match(/\d+/)?.[0] || "0", 10);
          return numA - numB;
        });

      const parsedSlides = [];
      for (let i = 0; i < slideFiles.length; i++) {
        const slidePath = slideFiles[i];
        const xmlText = await zip.files[slidePath].async("text");
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlText, "application/xml");

        const paragraphs = [];
        const pNodes = xmlDoc.getElementsByTagName("a:p");
        for (let p = 0; p < pNodes.length; p++) {
          const tNodes = pNodes[p].getElementsByTagName("a:t");
          let pText = "";
          for (let t = 0; t < tNodes.length; t++) {
            pText += tNodes[t].textContent || "";
          }
          if (pText.trim()) paragraphs.push(pText.trim());
        }

        // Extract slide images via relationships
        const slideImages = [];
        const slideFileName = slidePath.split("/").pop();
        const relsPath = `ppt/slides/_rels/${slideFileName}.rels`;
        if (zip.files[relsPath]) {
          try {
            const relsXml = await zip.files[relsPath].async("text");
            const relsDoc = parser.parseFromString(relsXml, "application/xml");
            const relNodes = relsDoc.getElementsByTagName("Relationship");
            for (let r = 0; r < relNodes.length; r++) {
              const typeAttr = relNodes[r].getAttribute("Type") || "";
              const targetAttr = relNodes[r].getAttribute("Target") || "";
              if (typeAttr.endsWith("/image")) {
                const mediaPath = targetAttr.replace(/^\.\.\//, "ppt/");
                if (zip.files[mediaPath]) {
                  const blob = await zip.files[mediaPath].async("blob");
                  slideImages.push(registerObjectUrl(URL.createObjectURL(blob)));
                }
              }
            }
          } catch {}
        }

        const title = paragraphs[0] || `Slide ${i + 1}`;
        const body = paragraphs.slice(1);
        parsedSlides.push({
          slideNumber: i + 1,
          title,
          paragraphs,
          body,
          images: slideImages,
        });
      }

      setSlides(parsedSlides);
      setCurrentSlide(1);
    } catch (err) {
      console.error("PPTX parse error:", err);
      toast.error("Failed to parse presentation slides");
    }
  };

  // ── Cache Recovery Re-upload ──────────────────────────────────────────────
  const handleReuploadCache = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !docData) return;
    try {
      const localId = await saveFileLocally(file);
      await updateDoc(doc(db, "documents", docId), { localId });
      toast.success("File cached successfully!");
      setCacheMissing(false);
      loadDocumentData();
    } catch (err) {
      toast.error("Failed to re-cache file: " + err.message);
    }
  };

  // ── Word & Character Counter (Works across all formats!) ──────────────────
  const updateStats = useCallback(() => {
    if (docType === "txt" || docType === "md" || docType === "json" || docType === "log") {
      const text = content || "";
      setWordCount(text.trim() ? text.trim().split(/\s+/).length : 0);
      setCharCount(text.length);
      setCharNoSpaces(text.replace(/\s/g, "").length);
      return;
    }

    if (docType === "pptx") {
      const text = slides.map(s => s.paragraphs.join(" ")).join(" ");
      setWordCount(text.trim() ? text.trim().split(/\s+/).length : 0);
      setCharCount(text.length);
      setCharNoSpaces(text.replace(/\s/g, "").length);
      return;
    }

    if (editorRef.current) {
      const text = editorRef.current.innerText || "";
      setWordCount(text.trim() ? text.trim().split(/\s+/).length : 0);
      setCharCount(text.length);
      setCharNoSpaces(text.replace(/\s/g, "").length);
    }
  }, [content, docType, slides]);

  useEffect(() => {
    updateStats();
  }, [updateStats]);

  // Populate contentEditable DOM ONLY on initial document load (prevents React re-renders wiping typing/cursor)
  useEffect(() => {
    if (!isViewerMode && editorRef.current) {
      editorRef.current.innerHTML = content || "<p></p>";
      updateStats();
    }
  }, [editorInitVersion, isViewerMode, loading]);

  // ── Active Format Polling (Editor mode only) ───────────────────────────────
  const updateActiveFormats = useCallback(() => {
    if (isViewerMode) return;
    const result = {};
    TOOLBAR_CMDS.forEach(cmd => {
      try { result[cmd] = document.queryCommandState(cmd); } catch {}
    });
    try {
      const block = document.queryCommandValue("formatBlock");
      result.blockFormat = block?.toLowerCase() || "p";
    } catch {}
    setActiveFormats(result);
  }, [isViewerMode]);

  // ── Auto-save (Editor mode only) ──────────────────────────────────────────
  const triggerAutoSave = useCallback(() => {
    if (isViewerMode) return;
    clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(() => {
      if (docId && user) handleSave(true);
    }, 25000);
  }, [docId, user, isViewerMode]);

  // ── Keyboard Shortcuts ────────────────────────────────────────────────────
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setShowFindReplace(f => !f);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "p") {
        e.preventDefault();
        window.print();
      } else if (!isViewerMode && (e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleSave();
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "c") {
        e.preventDefault();
        setShowWordCountModal(m => !m);
      } else if (docType === "pdf" && (e.key === "PageDown" || (e.altKey && e.key === "ArrowDown"))) {
        e.preventDefault();
        jumpToPdfPage(Math.min(numPages, pageNum + 1));
      } else if (docType === "pdf" && (e.key === "PageUp" || (e.altKey && e.key === "ArrowUp"))) {
        e.preventDefault();
        jumpToPdfPage(Math.max(1, pageNum - 1));
      } else if (docType === "pptx" && (e.key === "ArrowRight" || e.key === "PageDown")) {
        e.preventDefault();
        setCurrentSlide(s => Math.min(slides.length, s + 1));
      } else if (docType === "pptx" && (e.key === "ArrowLeft" || e.key === "PageUp")) {
        e.preventDefault();
        setCurrentSlide(s => Math.max(1, s - 1));
      } else if ((e.ctrlKey || e.metaKey) && (e.key === "=" || e.key === "+")) {
        e.preventDefault();
        handleZoomStep(15);
      } else if ((e.ctrlKey || e.metaKey) && (e.key === "-" || e.key === "_")) {
        e.preventDefault();
        handleZoomStep(-15);
      } else if (e.key === "Escape") {
        setShowFindReplace(false);
        setShowWordCountModal(false);
        setOpenMenu(null);
        setExportMenuOpen(false);
        setUserMenuOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [docId, user, isViewerMode, docType, numPages, pageNum, slides.length]);

  // ── PDF Loading & Rendering ───────────────────────────────────────────────
  const loadPDF = async (source) => {
    try {
      let docInitParams;
      if (source instanceof ArrayBuffer || source instanceof Uint8Array) {
        docInitParams = { data: source };
      } else if (typeof source === "string") {
        if (source.startsWith("blob:") || source.startsWith("http")) {
          try {
            const res = await fetch(source);
            const arrayBuffer = await res.arrayBuffer();
            docInitParams = { data: new Uint8Array(arrayBuffer) };
          } catch (fetchErr) {
            console.warn("Direct fetch fallback:", fetchErr);
            docInitParams = { url: source };
          }
        } else {
          docInitParams = { url: source };
        }
      } else {
        docInitParams = source;
      }

      docInitParams.cMapUrl = "/cmaps/";
      docInitParams.cMapPacked = true;
      docInitParams.standardFontDataUrl = "/standard_fonts/";

      const loadingTask = pdfjsLib.getDocument(docInitParams);
      const docInstance = await loadingTask.promise;

      setPdfDoc(docInstance);
      setNumPages(docInstance.numPages);
      setPageNum(1);
      setVisiblePdfPages(new Set([1, 2, 3].filter(p => p <= docInstance.numPages)));

      // Compute PDF word count asynchronously in the background
      computePdfStats(docInstance);
    } catch (e) {
      console.error("PDF load error:", e);
      toast.error("Failed to load PDF viewer: " + (e.message || "Invalid PDF file"));
    }
  };

  const computePdfStats = async (docInstance) => {
    try {
      let totalWords = 0;
      let totalChars = 0;
      let totalNoSpaces = 0;
      const maxSample = Math.min(docInstance.numPages, 50);
      for (let p = 1; p <= maxSample; p++) {
        const page = await docInstance.getPage(p);
        const textContent = await page.getTextContent();
        const text = textContent.items.map(i => i.str || "").join(" ");
        if (text.trim()) totalWords += text.trim().split(/\s+/).length;
        totalChars += text.length;
        totalNoSpaces += text.replace(/\s/g, "").length;
      }
      setWordCount(totalWords);
      setCharCount(totalChars);
      setCharNoSpaces(totalNoSpaces);
    } catch {}
  };

  // IntersectionObserver for Lazy Continuous PDF Rendering + Accurate Active Page Tracking
  useEffect(() => {
    if (docType !== "pdf" || pdfViewLayout !== "continuous" || !pdfDoc || !viewportRef.current) return;
    const rootEl = viewportRef.current;

    const observer = new IntersectionObserver(
      (entries) => {
        setVisiblePdfPages(prev => {
          const next = new Set(prev);
          let changed = false;
          entries.forEach(entry => {
            const pNum = parseInt(entry.target.getAttribute("data-page-num"), 10);
            if (!isNaN(pNum) && entry.isIntersecting) {
              for (let adj = Math.max(1, pNum - 1); adj <= Math.min(pdfDoc.numPages, pNum + 2); adj++) {
                if (!next.has(adj)) {
                  next.add(adj);
                  changed = true;
                }
              }
            }
          });
          return changed ? next : prev;
        });
      },
      { root: rootEl, rootMargin: "450px 0px", threshold: 0.01 }
    );

    const cards = rootEl.querySelectorAll(".pdf-page-card");
    cards.forEach(card => observer.observe(card));

    const handleScroll = () => {
      if (Date.now() < programmaticScrollUntilRef.current) return;
      const containerTop = rootEl.scrollTop;
      let activeP = 1;
      for (let i = 0; i < cards.length; i++) {
        const card = cards[i];
        if (card.offsetTop - rootEl.offsetTop <= containerTop + 180) {
          activeP = i + 1;
        } else {
          break;
        }
      }
      setPageNum(activeP);
    };

    rootEl.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      observer.disconnect();
      rootEl.removeEventListener("scroll", handleScroll);
    };
  }, [docType, pdfViewLayout, pdfDoc, numPages]);

  const jumpToPdfPage = (targetPage) => {
    const clamped = Math.max(1, Math.min(numPages || 1, targetPage));
    programmaticScrollUntilRef.current = Date.now() + 750;
    setPageNum(clamped);
    setPageInputStr(String(clamped));
    setVisiblePdfPages(prev => {
      const next = new Set(prev);
      for (let adj = Math.max(1, clamped - 1); adj <= Math.min(numPages || 1, clamped + 2); adj++) {
        next.add(adj);
      }
      return next;
    });
    if (pdfViewLayout === "continuous") {
      setTimeout(() => {
        document.getElementById(`pdf-page-card-${clamped}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 25);
    }
  };

  const handlePageInputCommit = () => {
    const val = parseInt(pageInputStr, 10);
    if (!isNaN(val)) {
      jumpToPdfPage(val);
    } else {
      setPageInputStr(String(pageNum));
    }
  };

  // Copy Full Document Text (Works on PDF, DOCX, XLSX, PPTX, TXT)
  const handleCopyDocumentText = async () => {
    try {
      let textToCopy = "";
      if (docType === "pdf" && pdfDoc) {
        toast.loading("Extracting text from PDF...", { id: "copy-text" });
        for (let p = 1; p <= pdfDoc.numPages; p++) {
          const page = await pdfDoc.getPage(p);
          const textContent = await page.getTextContent();
          const pageText = textContent.items.map(item => item.str || "").join(" ");
          textToCopy += `--- Page ${p} ---\n${pageText}\n\n`;
        }
      } else if (docType === "xlsx" || docType === "xls" || docType === "csv") {
        const rows = sheetsData[activeSheet] || [];
        textToCopy = rows.map(r => r.join("\t")).join("\n");
      } else if (docType === "pptx") {
        textToCopy = slides.map(s => `[Slide ${s.slideNumber}: ${s.title}]\n${s.paragraphs.join("\n")}`).join("\n\n");
      } else if (editorRef.current) {
        textToCopy = editorRef.current.innerText || "";
      } else {
        textToCopy = content;
      }

      if (!textToCopy.trim()) {
        toast.error("No text found in document", { id: "copy-text" });
        return;
      }

      await navigator.clipboard.writeText(textToCopy);
      toast.success("Document text copied to clipboard!", { id: "copy-text" });
    } catch (err) {
      console.error(err);
      toast.error("Failed to copy text: " + err.message, { id: "copy-text" });
    }
  };

  // Zoom Helpers
  const handleZoomStep = (deltaPercent) => {
    if (docType === "pdf") {
      setPdfScale(s => Math.max(0.4, Math.min(3.5, +(s + deltaPercent / 100).toFixed(2))));
    } else {
      setZoomLevel(z => Math.max(40, Math.min(250, z + deltaPercent)));
    }
  };

  const handleFitWidth = async () => {
    if (docType === "pdf" && pdfDoc) {
      try {
        const page = await pdfDoc.getPage(pageNum);
        const containerWidth = viewportRef.current?.clientWidth || window.innerWidth - 120;
        const unscaledViewport = page.getViewport({ scale: 1, rotation: pdfRotation });
        const targetScale = Math.max(0.4, Math.min(3.5, ((containerWidth - 64) / unscaledViewport.width)));
        setPdfScale(+(targetScale.toFixed(2)));
      } catch (e) { console.error(e); }
    } else {
      setZoomLevel(100);
    }
  };

  const handleFitPage = async () => {
    if (docType === "pdf" && pdfDoc) {
      try {
        const page = await pdfDoc.getPage(pageNum);
        const containerHeight = viewportRef.current?.clientHeight || window.innerHeight - 160;
        const unscaledViewport = page.getViewport({ scale: 1, rotation: pdfRotation });
        const targetScale = Math.max(0.4, Math.min(3.5, ((containerHeight - 48) / unscaledViewport.height)));
        setPdfScale(+(targetScale.toFixed(2)));
      } catch (e) { console.error(e); }
    } else {
      setZoomLevel(90);
    }
  };

  // ── Universal Find & Search (Supports PDF canvas search + Spreadsheet filter + Text/HTML!) ──
  const handleFind = useCallback(async (direction = 1) => {
    if (!findText.trim()) {
      setMatchCount(0);
      setPdfSearchMatches([]);
      if (docType === "xlsx" || docType === "xls" || docType === "csv") setSheetSearch("");
      return;
    }

    if (docType === "xlsx" || docType === "xls" || docType === "csv") {
      setSheetSearch(findText);
      const rows = sheetsData[activeSheet] || [];
      const hits = rows.filter(r => r.some(c => String(c).toLowerCase().includes(findText.toLowerCase()))).length;
      setMatchCount(hits);
      return;
    }

    if (docType === "pdf" && pdfDoc) {
      const query = findText.trim().toLowerCase();
      const matchingPages = [];
      let totalHits = 0;

      for (let p = 1; p <= pdfDoc.numPages; p++) {
        const page = await pdfDoc.getPage(p);
        const textContent = await page.getTextContent();
        const pageStr = textContent.items.map(i => i.str || "").join(" ").toLowerCase();
        const matchesInPage = pageStr.split(query).length - 1;
        if (matchesInPage > 0) {
          matchingPages.push(p);
          totalHits += matchesInPage;
        }
      }

      setMatchCount(totalHits);
      setPdfSearchMatches(matchingPages);

      if (matchingPages.length === 0) {
        toast.error(`"${findText}" not found in PDF`);
        return;
      }

      const nextIdx = (pdfMatchCursor + direction + matchingPages.length) % matchingPages.length;
      setPdfMatchCursor(nextIdx);
      jumpToPdfPage(matchingPages[nextIdx]);
      return;
    }

    if (docType === "txt" || docType === "md" || docType === "json" || docType === "log") {
      const escaped = findText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const hits = (content.match(new RegExp(escaped, "gi")) || []).length;
      setMatchCount(hits);
      window.find(findText, false, direction < 0, true);
      return;
    }

    if (editorRef.current) {
      const text = editorRef.current.innerText || "";
      const escaped = findText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const count = (text.match(new RegExp(escaped, "gi")) || []).length;
      setMatchCount(count);
    }
    window.find(findText, false, direction < 0, true);
  }, [findText, docType, pdfDoc, pdfMatchCursor, sheetsData, activeSheet, content]);

  const handleReplace = () => {
    if (isViewerMode || !editorRef.current || !findText) return;
    const html = editorRef.current.innerHTML;
    const regex = new RegExp(findText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    editorRef.current.innerHTML = html.replace(regex, replaceText);
    setHasChanges(true);
    updateStats();
    toast.success("Replaced all matches");
  };

  // ── Save Document (Active for newly created DocuFlow editor documents) ────
  const handleSave = async (silent = false) => {
    if (!user) {
      if (!silent) toast.error("Sign in to save documents");
      return;
    }
    setSaving(true);
    try {
      const htmlContent = editorRef.current?.innerHTML || content;

      if (docId) {
        await updateDoc(doc(db, "documents", docId), {
          name: fileName,
          content: htmlContent,
          source: "editor",
          updatedAt: serverTimestamp(),
        });

        if (docData?.localId) {
          const blob = new Blob([htmlContent], { type: "text/html" });
          await saveBlobLocally(docData.localId, blob, fileName);
        }

        setHasChanges(false);
        setLastSaved(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
        if (!silent) toast.success("Saved to cloud!");
      } else {
        const blob = new Blob([htmlContent], { type: "text/html" });
        const localId = await saveBlobLocally(null, blob, fileName);
        const cleanFileName = fileName.endsWith(".docx") || fileName.endsWith(".txt") ? fileName : `${fileName}.docx`;

        const newDocRef = await addDoc(collection(db, "documents"), {
          uid: user.uid,
          name: cleanFileName,
          size: blob.size,
          type: "docx",
          source: "editor",
          localId,
          content: htmlContent,
          createdAt: serverTimestamp(),
        });

        setDocData({ id: newDocRef.id, name: cleanFileName, type: "docx", source: "editor", localId });
        setHasChanges(false);
        setLastSaved(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
        toast.success("Document saved!");
        navigate(`/editor/${newDocRef.id}`, { replace: true });
      }
    } catch (e) {
      console.error("Save error:", e);
      if (!silent) toast.error("Save failed: " + e.message);
    } finally {
      setSaving(false);
    }
  };

  // ── Formatting & Inserts (Editor mode only) ───────────────────────────────
  const execCmd = (cmd, val = null) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, val);
    setHasChanges(true);
    updateStats();
    updateActiveFormats();
    triggerAutoSave();
  };

  const setHeadingStyle = (value) => {
    editorRef.current?.focus();
    document.execCommand("formatBlock", false, value);
    setHasChanges(true);
    updateActiveFormats();
  };

  const handleFontSizeChange = (deltaOrVal) => {
    let newSize = fontSize;
    if (typeof deltaOrVal === "number") {
      newSize = Math.max(6, Math.min(96, fontSize + deltaOrVal));
    } else {
      const parsed = parseInt(deltaOrVal, 10);
      if (!isNaN(parsed) && parsed > 0) newSize = parsed;
    }
    setFontSizeState(newSize);
    editorRef.current?.focus();
    document.execCommand("fontSize", false, "7");
    const fontEls = editorRef.current?.querySelectorAll("font[size='7']");
    fontEls?.forEach(el => {
      el.removeAttribute("size");
      el.style.fontSize = `${newSize}pt`;
    });
    setHasChanges(true);
    triggerAutoSave();
  };

  const insertTable = (rows = 3, cols = 3) => {
    let tableHtml = `<table style="width:100%;border-collapse:collapse;margin:16px 0;border:1px solid #cbd5e1;"><tbody>`;
    for (let r = 0; r < rows; r++) {
      tableHtml += "<tr>";
      for (let c = 0; c < cols; c++) {
        const tag = r === 0 ? "th" : "td";
        const style = r === 0
          ? "border:1px solid #cbd5e1;padding:8px 12px;background:#f8fafc;text-align:left;font-weight:600;font-size:14px;"
          : "border:1px solid #cbd5e1;padding:8px 12px;font-size:14px;";
        tableHtml += `<${tag} style="${style}">${r === 0 ? `Header ${c + 1}` : `Cell ${r},${c + 1}`}</${tag}>`;
      }
      tableHtml += "</tr>";
    }
    tableHtml += "</tbody></table><p></p>";
    execCmd("insertHTML", tableHtml);
  };

  const insertLink = () => {
    const url = prompt("Enter hyperlink URL:", "https://");
    if (url) execCmd("createLink", url);
  };

  const insertImage = () => {
    const url = prompt("Enter image URL:", "https://");
    if (url) execCmd("insertImage", url);
  };

  const insertQuoteBlock = () => {
    execCmd("insertHTML", `<blockquote style="border-left:4px solid #6366f1;margin:16px 0;padding:12px 20px;background:#f8f7ff;color:#3730a3;font-style:italic;border-radius:0 8px 8px 0;">Quote text here...</blockquote><p></p>`);
  };

  const insertCodeBlock = () => {
    execCmd("insertHTML", `<pre style="background:#1e293b;color:#e2e8f0;padding:16px;border-radius:6px;font-family:'Courier New',monospace;font-size:13px;overflow-x:auto;margin:16px 0;"><code>// Code block</code></pre><p></p>`);
  };

  const insertPageBreak = () => {
    execCmd("insertHTML", `<div style="page-break-after:always;border-top:2px dashed #cbd5e1;margin:32px 0;text-align:center;position:relative;"><span style="position:absolute;top:-10px;left:50%;transform:translateX(-50%);background:#fff;padding:0 12px;font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:.05em;">Page Break</span></div><p></p>`);
  };

  // ── Downloads & Exports ───────────────────────────────────────────────────
  const downloadBlob = (blob, name) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadOriginal = async () => {
    try {
      // If document came from DocuFlow Editor (source === "editor"), export valid DOCX/PDF
      if (docData?.source === "editor") {
        await exportAsDocx();
        return;
      }

      if (docData?.localId) {
        const url = await loadFileBlob(docData.localId);
        if (url) {
          const a = document.createElement("a");
          a.href = url;
          a.download = fileName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          toast.success("Download started!");
          return;
        }
      }

      if (sourceUrl) {
        const res = await fetch(sourceUrl);
        const blob = await res.blob();
        downloadBlob(blob, fileName);
        toast.success("Download started!");
        return;
      }

      if (docType === "pdf" && pdfDoc) {
        const bytes = await pdfDoc.getData();
        downloadBlob(new Blob([bytes], { type: "application/pdf" }), fileName);
        toast.success("PDF downloaded!");
        return;
      }

      exportAsPdf();
    } catch (err) {
      toast.error("Download failed: " + err.message);
    }
  };

  const exportAsPdf = async () => {
    try {
      toast.loading("Generating PDF...", { id: "export-pdf" });
      if (docType === "pdf" && pdfDoc) {
        const bytes = await pdfDoc.getData();
        downloadBlob(new Blob([bytes], { type: "application/pdf" }), `${fileName.replace(/\.[^.]+$/, "")}.pdf`);
        toast.success("PDF downloaded!", { id: "export-pdf" });
        return;
      }
      const text = editorRef.current?.innerText || content || "";
      const blob = await createPdfBlobFromText(text);
      downloadBlob(blob, `${fileName.replace(/\.[^.]+$/, "")}.pdf`);
      toast.success("PDF downloaded!", { id: "export-pdf" });
    } catch (err) {
      console.error(err);
      toast.error("Failed to export PDF: " + err.message, { id: "export-pdf" });
    }
  };

  const exportAsDocx = async () => {
    try {
      toast.loading("Generating Word (.docx)...", { id: "export-docx" });
      const text = editorRef.current?.innerText || content || "";
      const blob = await createDocxBlobFromLines(text.split(/\r?\n/));
      downloadBlob(blob, `${fileName.replace(/\.[^.]+$/, "")}.docx`);
      toast.success("Word document downloaded!", { id: "export-docx" });
    } catch (err) {
      toast.error("Failed to export DOCX: " + err.message, { id: "export-docx" });
    }
  };

  const exportAsTxt = () => {
    const text = editorRef.current?.innerText || content || "";
    downloadBlob(new Blob([text], { type: "text/plain;charset=utf-8" }), `${fileName.replace(/\.[^.]+$/, "")}.txt`);
  };

  const exportAsHtml = () => {
    const html = editorRef.current?.innerHTML || content || "";
    const fullHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${fileName}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.6; max-width: 816px; margin: 40px auto; padding: 0 40px; color: #1e293b; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; }
    td, th { border: 1px solid #cbd5e1; padding: 8px 12px; }
    blockquote { border-left: 4px solid #6366f1; margin: 16px 0; padding: 12px 20px; background: #f8f7ff; color: #3730a3; font-style: italic; }
    pre { background: #1e293b; color: #e2e8f0; padding: 16px; border-radius: 6px; font-family: monospace; }
  </style>
</head>
<body>${html}</body>
</html>`;
    downloadBlob(new Blob([fullHtml], { type: "text/html;charset=utf-8" }), `${fileName.replace(/\.[^.]+$/, "")}.html`);
  };

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  // Format Badge Color & Icon Helper
  const getFormatBadge = (type) => {
    switch (type) {
      case "pdf":  return { label: "PDF",  color: "#ef4444", icon: <FileText size={14} /> };
      case "xlsx":
      case "xls":
      case "csv":  return { label: "SHEET", color: "#22c55e", icon: <FileSpreadsheet size={14} /> };
      case "pptx":
      case "ppt":  return { label: "SLIDES", color: "#f97316", icon: <Presentation size={14} /> };
      case "txt":
      case "md":
      case "json":
      case "log":  return { label: "TEXT", color: "#a855f7", icon: <FileCode size={14} /> };
      default:     return { label: "DOCX", color: "#3b82f6", icon: <FileText size={14} /> };
    }
  };
  const formatBadge = getFormatBadge(docType);

  // Active Sheet Derived Dimensions
  const activeSheetRows = sheetsData[activeSheet] || [];
  const filteredSheetRows = sheetSearch
    ? activeSheetRows.filter(row => row.some(cell => String(cell).toLowerCase().includes(sheetSearch.toLowerCase())))
    : activeSheetRows;
  const maxSheetCols = Math.max(
    1,
    ...filteredSheetRows.slice(0, visibleRowLimit).map(r => r.length)
  );

  // ── Loading Screen ────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="gdocs-loading-screen">
        <div className="spinner" style={{ width: 44, height: 44 }} />
        <p>Opening document in high-fidelity viewer...</p>
      </div>
    );
  }

  return (
    <div className={`gdocs-app ${fullscreen ? "is-fullscreen" : ""}`} data-theme={theme}>

      {/* ══════════════════════════════════════════════════════════════════════
          1. HEADER
         ══════════════════════════════════════════════════════════════════════ */}
      <header className="gdocs-header">
        <div className="gdocs-header-left">
          <Link to="/dashboard" className="gdocs-logo-btn" title="DocuFlow Home — Return to Dashboard">
            <div className="gdocs-logo-icon">
              {formatBadge.icon}
            </div>
          </Link>

          <div className="gdocs-title-menu-block" ref={menuBarRef}>
            <div className="gdocs-title-row">
              {isViewerMode ? (
                <span className="gdocs-title-text" title={fileName}>
                  {fileName}
                </span>
              ) : (
                <input
                  type="text"
                  className="gdocs-title-input"
                  value={fileName}
                  onChange={e => { setFileName(e.target.value); setHasChanges(true); }}
                  title="Rename document"
                  placeholder="Untitled document"
                />
              )}

              <div className="gdocs-header-badges">
                <span
                  className="viewer-type-pill"
                  style={{ background: `${formatBadge.color}1a`, color: formatBadge.color, borderColor: `${formatBadge.color}33` }}
                >
                  {formatBadge.label}
                </span>
                {isViewerMode ? (
                  <span className="viewer-readonly-pill">
                    <Eye size={12} /> View Only
                  </span>
                ) : (
                  <div className="gdocs-save-status">
                    {saving ? (
                      <span className="status-item saving">
                        <RefreshCw size={12} className="spin-icon" /> Saving...
                      </span>
                    ) : hasChanges ? (
                      <span className="status-item unsaved" title="Unsaved changes">● Unsaved</span>
                    ) : (
                      <span className="status-item saved" title="All changes saved">
                        <Check size={13} /> {lastSaved ? `Saved ${lastSaved}` : "Saved to cloud"}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Editor Menus (only in Editor mode) */}
            {!isViewerMode && (
              <div className="gdocs-menu-row">
                {/* FILE MENU */}
                <div className="gdocs-menu-item-wrapper">
                  <button
                    className={`gdocs-menu-trigger ${openMenu === "file" ? "active" : ""}`}
                    onClick={() => setOpenMenu(m => m === "file" ? null : "file")}
                  >
                    File
                  </button>
                  {openMenu === "file" && (
                    <div className="gdocs-dropdown-menu">
                      <button onClick={() => { setOpenMenu(null); navigate("/editor"); }}><Plus size={14} /> New document</button>
                      <button onClick={() => { setOpenMenu(null); handleSave(); }}><Save size={14} /> Save <span className="menu-shortcut">Ctrl+S</span></button>
                      <div className="gdocs-dropdown-divider" />
                      <button onClick={() => { setOpenMenu(null); exportAsPdf(); }}><Download size={14} /> Download PDF (.pdf)</button>
                      <button onClick={() => { setOpenMenu(null); exportAsDocx(); }}><FileText size={14} /> Download Word (.docx)</button>
                      <button onClick={() => { setOpenMenu(null); exportAsHtml(); }}><FileText size={14} /> Download HTML (.html)</button>
                      <button onClick={() => { setOpenMenu(null); exportAsTxt(); }}><FileText size={14} /> Download Text (.txt)</button>
                      <button onClick={() => { setOpenMenu(null); window.print(); }}><Printer size={14} /> Print <span className="menu-shortcut">Ctrl+P</span></button>
                      <div className="gdocs-dropdown-divider" />
                      <button onClick={() => { setOpenMenu(null); navigate("/convert"); }}><Sparkles size={14} /> Open in Converter</button>
                      <button onClick={() => { setOpenMenu(null); navigate("/dashboard"); }}><ArrowLeft size={14} /> Back to Dashboard</button>
                    </div>
                  )}
                </div>

                {/* EDIT MENU */}
                <div className="gdocs-menu-item-wrapper">
                  <button
                    className={`gdocs-menu-trigger ${openMenu === "edit" ? "active" : ""}`}
                    onClick={() => setOpenMenu(m => m === "edit" ? null : "edit")}
                  >
                    Edit
                  </button>
                  {openMenu === "edit" && (
                    <div className="gdocs-dropdown-menu">
                      <button onClick={() => { setOpenMenu(null); execCmd("undo"); }}><Undo2 size={14} /> Undo <span className="menu-shortcut">Ctrl+Z</span></button>
                      <button onClick={() => { setOpenMenu(null); execCmd("redo"); }}><Redo2 size={14} /> Redo <span className="menu-shortcut">Ctrl+Y</span></button>
                      <div className="gdocs-dropdown-divider" />
                      <button onClick={() => { setOpenMenu(null); execCmd("selectAll"); }}>Select all <span className="menu-shortcut">Ctrl+A</span></button>
                      <button onClick={() => { setOpenMenu(null); setShowFindReplace(true); }}><Search size={14} /> Find and replace <span className="menu-shortcut">Ctrl+F</span></button>
                    </div>
                  )}
                </div>

                {/* VIEW MENU */}
                <div className="gdocs-menu-item-wrapper">
                  <button
                    className={`gdocs-menu-trigger ${openMenu === "view" ? "active" : ""}`}
                    onClick={() => setOpenMenu(m => m === "view" ? null : "view")}
                  >
                    View
                  </button>
                  {openMenu === "view" && (
                    <div className="gdocs-dropdown-menu">
                      <button onClick={() => { setOpenMenu(null); setFullscreen(f => !f); }}><Maximize2 size={14} /> {fullscreen ? "Exit Fullscreen" : "Full screen"}</button>
                      <button onClick={() => { setOpenMenu(null); setShowRuler(r => !r); }}><Check size={14} style={{ opacity: showRuler ? 1 : 0 }} /> Show ruler</button>
                      <button onClick={() => { setOpenMenu(null); setShowSidePanel(s => !s); }}><Check size={14} style={{ opacity: showSidePanel ? 1 : 0 }} /> Show side panel</button>
                    </div>
                  )}
                </div>

                {/* INSERT MENU */}
                <div className="gdocs-menu-item-wrapper">
                  <button
                    className={`gdocs-menu-trigger ${openMenu === "insert" ? "active" : ""}`}
                    onClick={() => setOpenMenu(m => m === "insert" ? null : "insert")}
                  >
                    Insert
                  </button>
                  {openMenu === "insert" && (
                    <div className="gdocs-dropdown-menu">
                      <button onClick={() => { setOpenMenu(null); insertImage(); }}><Image size={14} /> Image</button>
                      <button onClick={() => { setOpenMenu(null); insertTable(3, 3); }}><Table size={14} /> Table (3×3)</button>
                      <button onClick={() => { setOpenMenu(null); insertLink(); }}><Link2 size={14} /> Link</button>
                      <div className="gdocs-dropdown-divider" />
                      <button onClick={() => { setOpenMenu(null); execCmd("insertHorizontalRule"); }}><Minus size={14} /> Horizontal line</button>
                      <button onClick={() => { setOpenMenu(null); insertPageBreak(); }}>Page break</button>
                      <button onClick={() => { setOpenMenu(null); insertQuoteBlock(); }}><Quote size={14} /> Quote block</button>
                      <button onClick={() => { setOpenMenu(null); insertCodeBlock(); }}><Code2 size={14} /> Code block</button>
                    </div>
                  )}
                </div>

                {/* FORMAT MENU */}
                <div className="gdocs-menu-item-wrapper">
                  <button
                    className={`gdocs-menu-trigger ${openMenu === "format" ? "active" : ""}`}
                    onClick={() => setOpenMenu(m => m === "format" ? null : "format")}
                  >
                    Format
                  </button>
                  {openMenu === "format" && (
                    <div className="gdocs-dropdown-menu">
                      <button onClick={() => { setOpenMenu(null); execCmd("bold"); }}><Bold size={14} /> Bold <span className="menu-shortcut">Ctrl+B</span></button>
                      <button onClick={() => { setOpenMenu(null); execCmd("italic"); }}><Italic size={14} /> Italic <span className="menu-shortcut">Ctrl+I</span></button>
                      <button onClick={() => { setOpenMenu(null); execCmd("underline"); }}><Underline size={14} /> Underline <span className="menu-shortcut">Ctrl+U</span></button>
                      <button onClick={() => { setOpenMenu(null); execCmd("strikeThrough"); }}><Strikethrough size={14} /> Strikethrough</button>
                      <div className="gdocs-dropdown-divider" />
                      <button onClick={() => { setOpenMenu(null); execCmd("removeFormat"); }}><Eraser size={14} /> Clear formatting</button>
                    </div>
                  )}
                </div>

                {/* TOOLS MENU */}
                <div className="gdocs-menu-item-wrapper">
                  <button
                    className={`gdocs-menu-trigger ${openMenu === "tools" ? "active" : ""}`}
                    onClick={() => setOpenMenu(m => m === "tools" ? null : "tools")}
                  >
                    Tools
                  </button>
                  {openMenu === "tools" && (
                    <div className="gdocs-dropdown-menu">
                      <button onClick={() => { setOpenMenu(null); setShowWordCountModal(true); }}><Info size={14} /> Word count <span className="menu-shortcut">Ctrl+Shift+C</span></button>
                      <button onClick={() => { setOpenMenu(null); navigate("/convert"); }}><Sparkles size={14} /> Document Converter</button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Header Right Actions */}
        <div className="gdocs-header-right">
          <button
            className="gdocs-btn gdocs-btn-secondary"
            onClick={() => navigate("/dashboard")}
            title="Return to library"
          >
            <ArrowLeft size={14} />
            <span className="hide-sm">Dashboard</span>
          </button>

          <button className="gdocs-icon-btn" onClick={toggleTheme} title="Switch theme">
            {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
          </button>

          {!isViewerMode ? (
            <>
              <button
                className="gdocs-btn gdocs-btn-secondary"
                onClick={() => handleSave()}
                disabled={saving}
                title="Save document (Ctrl+S)"
              >
                {saving ? <RefreshCw size={14} className="spin-icon" /> : <Save size={14} />}
                <span className="hide-sm">{saving ? "Saving..." : "Save"}</span>
              </button>

              <div className="gdocs-dropdown-container" ref={exportMenuRef}>
                <button
                  className="gdocs-btn gdocs-btn-primary gdocs-share-btn"
                  onClick={() => setExportMenuOpen(o => !o)}
                >
                  <Share2 size={15} />
                  <span>Export</span>
                  <ChevronDown size={13} />
                </button>
                {exportMenuOpen && (
                  <div className="gdocs-dropdown-menu export-menu">
                    <button onClick={() => { setExportMenuOpen(false); exportAsPdf(); }}><Download size={15} /> Download PDF (.pdf)</button>
                    <button onClick={() => { setExportMenuOpen(false); exportAsDocx(); }}><FileText size={15} /> Download Word (.docx)</button>
                    <button onClick={() => { setExportMenuOpen(false); exportAsHtml(); }}><FileText size={15} /> Download HTML (.html)</button>
                    <button onClick={() => { setExportMenuOpen(false); exportAsTxt(); }}><FileText size={15} /> Download Plain Text (.txt)</button>
                    <button onClick={() => { setExportMenuOpen(false); window.print(); }}><Printer size={15} /> Print</button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <button
              className="gdocs-btn gdocs-btn-primary gdocs-share-btn"
              onClick={handleDownloadOriginal}
              title="Download document file"
            >
              <Download size={15} />
              <span>Download</span>
            </button>
          )}

          {user ? (
            <div className="gdocs-avatar-wrapper" ref={userMenuRef}>
              <button className="gdocs-avatar-btn" onClick={() => setUserMenuOpen(o => !o)}>
                {user.photoURL ? (
                  <img src={user.photoURL} alt="avatar" className="gdocs-avatar" />
                ) : (
                  <div className="gdocs-avatar-fallback">
                    {user.displayName?.[0] || user.email?.[0] || "U"}
                  </div>
                )}
              </button>
              {userMenuOpen && (
                <div className="gdocs-dropdown-menu user-menu">
                  <div className="user-info-header">
                    <p className="user-name">{user.displayName || "DocuFlow User"}</p>
                    <p className="user-email">{user.email}</p>
                  </div>
                  <div className="gdocs-dropdown-divider" />
                  <Link to="/dashboard" className="gdocs-dropdown-link" onClick={() => setUserMenuOpen(false)}>
                    <UserIcon size={14} /> My Documents
                  </Link>
                  <button className="gdocs-dropdown-link" onClick={handleLogout}>
                    <LogOut size={14} /> Sign out
                  </button>
                  <button className="gdocs-dropdown-danger" onClick={() => { setUserMenuOpen(false); setShowDeleteModal(true); }}>
                    <Trash2 size={14} /> Delete account
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link to="/login" className="gdocs-btn gdocs-btn-primary">Sign In</Link>
          )}
        </div>
      </header>

      {/* ══════════════════════════════════════════════════════════════════════
          2. TOOLBAR: DEDICATED DOCUMENT VIEWER vs RICH-TEXT EDITOR
         ══════════════════════════════════════════════════════════════════════ */}
      {isViewerMode ? (
        <div className="gdocs-toolbar viewer-toolbar">
          <div className="gdocs-toolbar-inner">

            {/* 1. PDF Page Navigation */}
            {docType === "pdf" && (
              <>
                <div className="viewer-nav-group">
                  <button className="tb-btn" onClick={() => jumpToPdfPage(1)} disabled={pageNum <= 1} title="First page">
                    <ChevronsLeft size={16} />
                  </button>
                  <button className="tb-btn" onClick={() => jumpToPdfPage(pageNum - 1)} disabled={pageNum <= 1} title="Previous page">
                    <ChevronLeft size={16} />
                  </button>

                  <div className="pdf-page-jump">
                    <span className="pdf-page-label">Page</span>
                    <input
                      type="text"
                      className="pdf-page-input"
                      value={pageInputStr}
                      onChange={e => setPageInputStr(e.target.value)}
                      onBlur={handlePageInputCommit}
                      onKeyDown={e => e.key === "Enter" && handlePageInputCommit()}
                      title="Type page number and press Enter"
                    />
                    <span className="pdf-page-total">of {numPages || 1}</span>
                  </div>

                  <button className="tb-btn" onClick={() => jumpToPdfPage(pageNum + 1)} disabled={pageNum >= numPages} title="Next page">
                    <ChevronRight size={16} />
                  </button>
                  <button className="tb-btn" onClick={() => jumpToPdfPage(numPages)} disabled={pageNum >= numPages} title="Last page">
                    <ChevronsRight size={16} />
                  </button>
                </div>

                <div className="tb-divider" />

                <div className="viewer-mode-toggle" title="Switch page view layout">
                  <button
                    className={`tb-btn ${pdfViewLayout === "continuous" ? "active" : ""}`}
                    onClick={() => setPdfViewLayout("continuous")}
                    title="Continuous Scroll Mode"
                  >
                    <Layers size={15} />
                  </button>
                  <button
                    className={`tb-btn ${pdfViewLayout === "single" ? "active" : ""}`}
                    onClick={() => setPdfViewLayout("single")}
                    title="Single Page Mode"
                  >
                    <FileText size={15} />
                  </button>
                </div>

                <button
                  className="tb-btn"
                  onClick={() => setPdfRotation(r => (r + 90) % 360)}
                  title="Rotate 90° clockwise"
                >
                  <RotateCw size={15} />
                </button>

                <div className="tb-divider" />
              </>
            )}

            {/* 2. Slide Navigation (PPTX) */}
            {(docType === "pptx" || docType === "ppt") && slides.length > 0 && (
              <>
                <div className="viewer-nav-group">
                  <button className="tb-btn" onClick={() => setCurrentSlide(1)} disabled={currentSlide <= 1} title="First slide"><ChevronsLeft size={16} /></button>
                  <button className="tb-btn" onClick={() => setCurrentSlide(s => Math.max(1, s - 1))} disabled={currentSlide <= 1} title="Previous slide"><ChevronLeft size={16} /></button>
                  <span className="viewer-nav-label">Slide {currentSlide} of {slides.length}</span>
                  <button className="tb-btn" onClick={() => setCurrentSlide(s => Math.min(slides.length, s + 1))} disabled={currentSlide >= slides.length} title="Next slide"><ChevronRight size={16} /></button>
                  <button className="tb-btn" onClick={() => setCurrentSlide(slides.length)} disabled={currentSlide >= slides.length} title="Last slide"><ChevronsRight size={16} /></button>
                </div>
                <div className="tb-divider" />
              </>
            )}

            {/* 3. Universal Zoom Controls */}
            <div className="viewer-zoom-group">
              <button className="tb-btn" onClick={() => handleZoomStep(-15)} title="Zoom out (-)">
                <ZoomOut size={16} />
              </button>

              <select
                className="tb-select tb-zoom-select"
                value={docType === "pdf" ? Math.round(pdfScale * 100) : zoomLevel}
                onChange={e => {
                  const val = e.target.value;
                  if (val === "fit-width") handleFitWidth();
                  else if (val === "fit-page") handleFitPage();
                  else {
                    const parsed = parseInt(val, 10);
                    if (docType === "pdf") setPdfScale(parsed / 100);
                    else setZoomLevel(parsed);
                  }
                }}
                title="Zoom level"
              >
                {docType === "pdf" && !ZOOM_PRESETS.includes(Math.round(pdfScale * 100)) && (
                  <option value={Math.round(pdfScale * 100)}>{Math.round(pdfScale * 100)}%</option>
                )}
                {docType !== "pdf" && !ZOOM_PRESETS.includes(zoomLevel) && (
                  <option value={zoomLevel}>{zoomLevel}%</option>
                )}
                <option value="50">50%</option>
                <option value="75">75%</option>
                <option value="90">90%</option>
                <option value="100">100%</option>
                <option value="125">125%</option>
                <option value="150">150%</option>
                <option value="200">200%</option>
                <option value="fit-width">Fit Width</option>
                <option value="fit-page">Fit Page</option>
              </select>

              <button className="tb-btn" onClick={() => handleZoomStep(15)} title="Zoom in (+)">
                <ZoomIn size={16} />
              </button>
            </div>

            <div className="tb-divider" />

            {/* 4. Text Controls */}
            {(docType === "txt" || docType === "md" || docType === "json" || docType === "log") && (
              <>
                <button className={`tb-btn tb-text-btn ${showLineNumbers ? "active" : ""}`} onClick={() => setShowLineNumbers(l => !l)} title="Toggle Line Numbers"># Lines</button>
                <button className={`tb-btn tb-text-btn ${wrapLines ? "active" : ""}`} onClick={() => setWrapLines(w => !w)} title="Toggle Line Wrap">Wrap</button>
                <button className={`tb-btn tb-text-btn ${isMonospace ? "active" : ""}`} onClick={() => setIsMonospace(m => !m)} title="Toggle Monospace Font">Mono</button>
                <div className="tb-divider" />
              </>
            )}

            {/* 5. Spreadsheet Sheet Tabs */}
            {(docType === "xlsx" || docType === "xls" || docType === "csv") && sheetNames.length > 0 && (
              <>
                <div className="sheet-quick-tabs">
                  {sheetNames.map(name => (
                    <button
                      key={name}
                      className={`sheet-tab-btn ${activeSheet === name ? "active" : ""}`}
                      onClick={() => { setActiveSheet(name); setVisibleRowLimit(300); }}
                    >
                      {name}
                    </button>
                  ))}
                </div>
                <div className="tb-divider" />
              </>
            )}

            {/* 6. Reading & Utility Tools */}
            <button className={`tb-btn ${showFindReplace ? "active" : ""}`} onClick={() => setShowFindReplace(f => !f)} title="Search in document (Ctrl+F)">
              <Search size={16} />
            </button>
            <button className="tb-btn" onClick={handleCopyDocumentText} title="Copy all document text">
              <Copy size={16} />
            </button>
            <button className="tb-btn" onClick={() => window.print()} title="Print document (Ctrl+P)">
              <Printer size={16} />
            </button>
            <button className={`tb-btn ${showSidePanel ? "active" : ""}`} onClick={() => setShowSidePanel(s => !s)} title="Document Details & Stats">
              <Info size={16} />
            </button>
            <button className="tb-btn" onClick={() => setFullscreen(f => !f)} title={fullscreen ? "Exit fullscreen" : "Fullscreen view"}>
              {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
          </div>
        </div>
      ) : (
        /* Full Google Docs Editor Toolbar for New / DocuFlow Documents */
        <div className="gdocs-toolbar">
          <div className="gdocs-toolbar-inner">
            <button className="tb-btn" onClick={() => execCmd("undo")} title="Undo (Ctrl+Z)"><Undo2 size={15} /></button>
            <button className="tb-btn" onClick={() => execCmd("redo")} title="Redo (Ctrl+Y)"><Redo2 size={15} /></button>
            <button className="tb-btn" onClick={() => window.print()} title="Print (Ctrl+P)"><Printer size={15} /></button>
            <button className="tb-btn" onClick={() => execCmd("removeFormat")} title="Clear formatting"><Eraser size={15} /></button>

            <div className="tb-divider" />

            <select className="tb-select tb-zoom-select" value={zoomLevel} onChange={e => setZoomLevel(parseInt(e.target.value, 10))} title="Zoom">
              <option value="50">50%</option>
              <option value="75">75%</option>
              <option value="90">90%</option>
              <option value="100">100%</option>
              <option value="125">125%</option>
              <option value="150">150%</option>
            </select>

            <div className="tb-divider" />

            <select className="tb-select tb-style-select" value={activeFormats.blockFormat || "p"} onChange={e => setHeadingStyle(e.target.value)} title="Paragraph styles">
              <option value="p">Normal text</option>
              <option value="h1">Title</option>
              <option value="h2">Heading 1</option>
              <option value="h3">Heading 2</option>
              <option value="h4">Heading 3</option>
              <option value="pre">Code</option>
            </select>

            <select className="tb-select tb-font-select" onChange={e => execCmd("fontName", e.target.value)} defaultValue="Inter" title="Font">
              <option value="Inter">Inter</option>
              <option value="Arial">Arial</option>
              <option value="Roboto">Roboto</option>
              <option value="Times New Roman">Times New Roman</option>
              <option value="Georgia">Georgia</option>
              <option value="Courier New">Courier New</option>
              <option value="Verdana">Verdana</option>
            </select>

            <div className="gdocs-font-size-control">
              <button className="tb-btn tb-btn-sm" onClick={() => handleFontSizeChange(-1)} title="Decrease font size">-</button>
              <input type="text" className="tb-size-input" value={fontSize} onChange={e => handleFontSizeChange(e.target.value)} title="Font size (pt)" />
              <button className="tb-btn tb-btn-sm" onClick={() => handleFontSizeChange(1)} title="Increase font size">+</button>
            </div>

            <div className="tb-divider" />

            <button className={`tb-btn ${activeFormats.bold ? "active" : ""}`} onClick={() => execCmd("bold")} title="Bold (Ctrl+B)"><Bold size={15} /></button>
            <button className={`tb-btn ${activeFormats.italic ? "active" : ""}`} onClick={() => execCmd("italic")} title="Italic (Ctrl+I)"><Italic size={15} /></button>
            <button className={`tb-btn ${activeFormats.underline ? "active" : ""}`} onClick={() => execCmd("underline")} title="Underline (Ctrl+U)"><Underline size={15} /></button>
            <button className={`tb-btn ${activeFormats.strikeThrough ? "active" : ""}`} onClick={() => execCmd("strikeThrough")} title="Strikethrough"><Strikethrough size={15} /></button>

            <label className="tb-color-picker" title="Text color">
              <span className="tb-color-letter" style={{ color: "#ef4444" }}>A</span>
              <input type="color" onChange={e => execCmd("foreColor", e.target.value)} />
            </label>
            <label className="tb-color-picker" title="Highlight color">
              <span className="tb-highlight-box" style={{ background: "#fef08a" }}>H</span>
              <input type="color" defaultValue="#fef08a" onChange={e => execCmd("hiliteColor", e.target.value)} />
            </label>

            <div className="tb-divider" />

            <button className="tb-btn" onClick={insertLink} title="Insert link"><Link2 size={15} /></button>
            <button className="tb-btn" onClick={insertImage} title="Insert image"><Image size={15} /></button>
            <button className="tb-btn" onClick={() => insertTable(3, 3)} title="Insert table (3×3)"><Table size={15} /></button>

            <div className="tb-divider" />

            <button className={`tb-btn ${activeFormats.justifyLeft ? "active" : ""}`} onClick={() => execCmd("justifyLeft")} title="Align left"><AlignLeft size={15} /></button>
            <button className={`tb-btn ${activeFormats.justifyCenter ? "active" : ""}`} onClick={() => execCmd("justifyCenter")} title="Center align"><AlignCenter size={15} /></button>
            <button className={`tb-btn ${activeFormats.justifyRight ? "active" : ""}`} onClick={() => execCmd("justifyRight")} title="Align right"><AlignRight size={15} /></button>
            <button className={`tb-btn ${activeFormats.justifyFull ? "active" : ""}`} onClick={() => execCmd("justifyFull")} title="Justify"><AlignJustify size={15} /></button>

            <select
              className="tb-select tb-spacing-select"
              value={lineSpacing}
              onChange={e => {
                setLineSpacing(e.target.value);
                if (editorRef.current) editorRef.current.style.lineHeight = e.target.value;
              }}
              title="Line spacing"
            >
              <option value="1">1.0</option>
              <option value="1.15">1.15</option>
              <option value="1.5">1.5</option>
              <option value="1.7">1.7</option>
              <option value="2">2.0</option>
            </select>

            <div className="tb-divider" />

            <button className="tb-btn" onClick={() => execCmd("insertUnorderedList")} title="Bulleted list"><List size={15} /></button>
            <button className="tb-btn" onClick={() => execCmd("insertOrderedList")} title="Numbered list"><ListOrdered size={15} /></button>
            <button className="tb-btn" onClick={() => execCmd("outdent")} title="Decrease indent"><Outdent size={15} /></button>
            <button className="tb-btn" onClick={() => execCmd("indent")} title="Increase indent"><Indent size={15} /></button>

            <div className="tb-divider" />

            <button className="tb-btn" onClick={insertQuoteBlock} title="Quote block"><Quote size={15} /></button>
            <button className="tb-btn" onClick={insertCodeBlock} title="Code block"><Code2 size={15} /></button>
            <button className={`tb-btn ${showFindReplace ? "active" : ""}`} onClick={() => setShowFindReplace(f => !f)} title="Find and replace (Ctrl+F)"><Search size={15} /></button>
            <button className={`tb-btn ${showSidePanel ? "active" : ""}`} onClick={() => setShowSidePanel(s => !s)} title="Document details"><Info size={15} /></button>
            <button className="tb-btn" onClick={() => setFullscreen(f => !f)} title={fullscreen ? "Exit fullscreen" : "Fullscreen"}>
              {fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>
          </div>
        </div>
      )}

      {/* ── Floating Find / Find & Replace Bar ────────────────────────────── */}
      {showFindReplace && (
        <div className="gdocs-find-replace-bar animate-fadeIn">
          <div className="find-input-group">
            <Search size={14} className="find-icon" />
            <input
              type="text"
              placeholder="Find in document..."
              value={findText}
              onChange={e => {
                setFindText(e.target.value);
                if (!e.target.value && (docType === "xlsx" || docType === "xls" || docType === "csv")) {
                  setSheetSearch("");
                }
              }}
              onKeyDown={e => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleFind(1);
                }
              }}
              className="fr-text-input"
              autoFocus
            />
            {matchCount > 0 && (
              <span className="fr-match-count">
                {matchCount} match{matchCount !== 1 ? "es" : ""}
                {pdfSearchMatches.length > 0 ? ` (${pdfSearchMatches.length} pg)` : ""}
              </span>
            )}
          </div>
          {!isViewerMode && (
            <div className="find-input-group">
              <input
                type="text"
                placeholder="Replace with..."
                value={replaceText}
                onChange={e => setReplaceText(e.target.value)}
                className="fr-text-input"
              />
            </div>
          )}
          <div className="find-actions">
            {docType === "pdf" && pdfSearchMatches.length > 1 && (
              <button className="fr-action-btn" onClick={() => handleFind(-1)} title="Previous match page">Prev</button>
            )}
            <button className="fr-action-btn primary" onClick={() => handleFind(1)}>
              {docType === "pdf" && pdfSearchMatches.length > 0 ? "Next" : "Find"}
            </button>
            {!isViewerMode && (
              <button className="fr-action-btn primary" onClick={handleReplace}>Replace All</button>
            )}
            <button
              className="fr-close-btn"
              onClick={() => {
                setShowFindReplace(false);
                setSheetSearch("");
                setPdfSearchMatches([]);
                setMatchCount(0);
              }}
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          3. MAIN DOCUMENT VIEWPORT
         ══════════════════════════════════════════════════════════════════════ */}
      <div className="gdocs-workspace-container">
        <main className="gdocs-document-viewport" ref={viewportRef}>

          {cacheMissing ? (
            <div className="doc-missing-cache-card">
              <div className="missing-icon"><FileWarning size={48} /></div>
              <h3>Document Not Cached Locally</h3>
              <p>
                The file <strong>{fileName}</strong> was uploaded on another browser or device and is not in this browser's local cache.
              </p>
              <div className="missing-actions">
                <label className="reupload-btn">
                  <Upload size={16} /> Select {fileName} to View
                  <input type="file" onChange={handleReuploadCache} style={{ display: "none" }} />
                </label>
                <button className="secondary-btn" onClick={() => navigate("/dashboard")}>
                  <ArrowLeft size={16} /> Back to Dashboard
                </button>
              </div>
            </div>
          ) : docType === "pdf" ? (
            /* PDF VIEWER */
            pdfViewLayout === "continuous" ? (
              <div className="pdf-continuous-container">
                {Array.from({ length: numPages || 1 }, (_, i) => {
                  const p = i + 1;
                  const isMatchPage = pdfSearchMatches.includes(p);
                  return (
                    <div
                      key={p}
                      id={`pdf-page-card-${p}`}
                      data-page-num={p}
                      className={`pdf-page-card ${isMatchPage ? "pdf-page-match" : ""}`}
                    >
                      <div className="pdf-card-header">
                        <span>Page {p} of {numPages}{isMatchPage ? " • Match" : ""}</span>
                      </div>
                      <PdfPageCanvas
                        pdfDoc={pdfDoc}
                        pageNumber={p}
                        scale={pdfScale}
                        rotation={pdfRotation}
                        shouldRender={visiblePdfPages.has(p)}
                        searchQuery={showFindReplace ? findText : ""}
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="pdf-single-viewport">
                <PdfPageCanvas
                  pdfDoc={pdfDoc}
                  pageNumber={pageNum}
                  scale={pdfScale}
                  rotation={pdfRotation}
                  shouldRender={true}
                  searchQuery={showFindReplace ? findText : ""}
                />
              </div>
            )
          ) : docType === "xlsx" || docType === "xls" || docType === "csv" ? (
            /* SPREADSHEET VIEWER */
            <div className="spreadsheet-container" style={{ zoom: `${zoomLevel}%` }}>
              <div className="spreadsheet-card">
                <div className="spreadsheet-table-wrapper">
                  <table className="spreadsheet-table">
                    <thead>
                      <tr>
                        <th className="row-index-header">#</th>
                        {Array.from({ length: maxSheetCols }, (_, colIdx) => (
                          <th key={colIdx} className="col-index-header">
                            {getExcelColName(colIdx)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredSheetRows.slice(0, visibleRowLimit).map((row, rIdx) => (
                        <tr key={rIdx}>
                          <td className="row-number-cell">{rIdx + 1}</td>
                          {Array.from({ length: maxSheetCols }, (_, cIdx) => {
                            const cell = row[cIdx] ?? "";
                            return (
                              <td key={cIdx} className="spreadsheet-data-cell" title={String(cell)}>
                                {cell !== "" ? String(cell) : <span className="empty-cell-dash">-</span>}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {filteredSheetRows.length > visibleRowLimit && (
                  <div className="spreadsheet-more-bar">
                    <span>
                      Showing {visibleRowLimit} of {filteredSheetRows.length} rows
                    </span>
                    <button
                      className="sheet-load-more-btn"
                      onClick={() => setVisibleRowLimit(r => r + 300)}
                    >
                      Load +300 more rows
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : docType === "pptx" || docType === "ppt" ? (
            /* PRESENTATION VIEWER */
            <div className="presentation-container" style={{ zoom: `${zoomLevel}%` }}>
              {slides.length > 0 && slides[currentSlide - 1] ? (
                <div className="presentation-slide-card">
                  <div className="slide-card-header">
                    <span className="slide-card-badge">Slide {currentSlide} of {slides.length}</span>
                    <h2 className="slide-card-title">{slides[currentSlide - 1].title}</h2>
                  </div>
                  <div className="slide-card-body">
                    {slides[currentSlide - 1].body.length > 0 && (
                      <ul className="slide-bullet-list">
                        {slides[currentSlide - 1].body.map((item, bIdx) => (
                          <li key={bIdx}>{item}</li>
                        ))}
                      </ul>
                    )}
                    {slides[currentSlide - 1].images?.length > 0 && (
                      <div className="slide-images-grid">
                        {slides[currentSlide - 1].images.map((src, imgIdx) => (
                          <img key={imgIdx} src={src} alt={`Slide ${currentSlide} visual ${imgIdx + 1}`} className="slide-embedded-img" />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="presentation-empty-card">
                  <Presentation size={48} />
                  <h3>PowerPoint Presentation Loaded</h3>
                  <p>{fileName}</p>
                </div>
              )}
            </div>
          ) : docType === "txt" || docType === "md" || docType === "json" || docType === "log" ? (
            /* PLAIN TEXT & CODE VIEWER */
            <div className="text-viewer-container" style={{ fontSize: `${Math.round(14 * (zoomLevel / 100))}px` }}>
              <div className={`text-viewer-card ${isMonospace ? "monospace-font" : "sans-font"} ${wrapLines ? "wrap-active" : "nowrap-active"}`}>
                <div className="text-viewer-lines">
                  {content.split("\n").map((line, lIdx) => (
                    <div key={lIdx} className="text-line-row">
                      {showLineNumbers && <span className="line-num">{lIdx + 1}</span>}
                      <span className="line-code">{line || " "}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* WORD / DOCX VIEWER OR BLANK-DOC EDITOR */
            <div className="gdocs-canvas-wrapper" style={{ zoom: `${zoomLevel}%` }}>
              {showRuler && !isViewerMode && (
                <div className="gdocs-ruler">
                  <div className="ruler-indent-marker left" style={{ left: 0 }} />
                  {Array.from({ length: 8 }, (_, i) => (
                    <div key={i} className="ruler-inch-mark" style={{ left: `${(i / 7.5) * 100}%` }}>
                      <span className="ruler-number">{i > 0 ? i : ""}</span>
                      <div className="ruler-sub-ticks">
                        <span className="sub-tick" />
                        <span className="sub-tick" />
                        <span className="sub-tick" />
                      </div>
                    </div>
                  ))}
                  <div className="ruler-indent-marker right" style={{ right: 0 }} />
                </div>
              )}

              {isViewerMode ? (
                <div
                  ref={editorRef}
                  className="gdocs-paper-sheet"
                  style={{ lineHeight: lineSpacing, cursor: "default" }}
                  dangerouslySetInnerHTML={{ __html: content }}
                />
              ) : (
                <div
                  ref={editorRef}
                  className="gdocs-paper-sheet"
                  contentEditable
                  suppressContentEditableWarning
                  spellCheck
                  style={{ lineHeight: lineSpacing, cursor: "text" }}
                  onInput={() => {
                    setHasChanges(true);
                    updateStats();
                    updateActiveFormats();
                    triggerAutoSave();
                  }}
                  onKeyUp={updateActiveFormats}
                  onMouseUp={updateActiveFormats}
                />
              )}
            </div>
          )}
        </main>

        {/* ══════════════════════════════════════════════════════════════════════
            4. RIGHT SIDE PANEL
           ══════════════════════════════════════════════════════════════════════ */}
        {showSidePanel && (
          <aside className="gdocs-side-panel">
            <div className="side-panel-header">
              <span className="panel-title">Document Details</span>
              <button className="panel-close-btn" onClick={() => setShowSidePanel(false)} title="Close panel">
                <X size={14} />
              </button>
            </div>

            <div className="side-panel-card">
              <h4 className="card-title"><Clock size={13} /> File Information</h4>
              <div className="stat-grid">
                <div className="stat-item">
                  <span className="stat-val">{formatBadge.label}</span>
                  <span className="stat-lbl">Format</span>
                </div>
                <div className="stat-item">
                  <span className="stat-val">
                    {fileSize ? (fileSize < 1024 * 1024 ? `${(fileSize / 1024).toFixed(1)} KB` : `${(fileSize / (1024 * 1024)).toFixed(1)} MB`) : "Local"}
                  </span>
                  <span className="stat-lbl">Size</span>
                </div>
                {docType === "pdf" && (
                  <div className="stat-item">
                    <span className="stat-val">{numPages}</span>
                    <span className="stat-lbl">Pages</span>
                  </div>
                )}
                {(docType === "pptx" || docType === "ppt") && (
                  <div className="stat-item">
                    <span className="stat-val">{slides.length}</span>
                    <span className="stat-lbl">Slides</span>
                  </div>
                )}
                {(docType === "xlsx" || docType === "xls" || docType === "csv") && (
                  <div className="stat-item">
                    <span className="stat-val">{activeSheetRows.length}</span>
                    <span className="stat-lbl">Rows</span>
                  </div>
                )}
                {wordCount > 0 && (
                  <div className="stat-item">
                    <span className="stat-val">{wordCount.toLocaleString()}</span>
                    <span className="stat-lbl">Words</span>
                  </div>
                )}
              </div>
            </div>

            <div className="side-panel-card">
              <h4 className="card-title">Quick Actions</h4>
              <button className="side-panel-action-btn" onClick={handleDownloadOriginal}>
                <Download size={14} /> Download File
              </button>
              <button className="side-panel-action-btn" onClick={handleCopyDocumentText}>
                <Copy size={14} /> Copy All Document Text
              </button>
              <button className="side-panel-action-btn" onClick={() => navigate("/convert")}>
                <Sparkles size={14} /> Convert to Another Format
              </button>
            </div>
          </aside>
        )}

        {!showSidePanel && (
          <button
            className="gdocs-side-panel-toggle"
            onClick={() => setShowSidePanel(true)}
            title="Open document details"
          >
            <ChevronLeft size={16} />
          </button>
        )}
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          5. BOTTOM STATUS BAR
         ══════════════════════════════════════════════════════════════════════ */}
      <footer className="gdocs-status-bar">
        <div className="status-bar-left">
          {docType === "pdf" ? (
            <>
              <span>Page {pageNum} of {numPages || 1}</span>
              {wordCount > 0 && (
                <>
                  <span className="dot-sep">•</span>
                  <span>{wordCount.toLocaleString()} words</span>
                </>
              )}
            </>
          ) : docType === "pptx" || docType === "ppt" ? (
            <span>Slide {currentSlide} of {slides.length}</span>
          ) : docType === "xlsx" || docType === "xls" || docType === "csv" ? (
            <span>Sheet: {activeSheet} ({activeSheetRows.length} rows)</span>
          ) : (
            <>
              <span>{wordCount.toLocaleString()} words</span>
              <span className="dot-sep">•</span>
              <span>{charCount.toLocaleString()} characters</span>
            </>
          )}
          <span className="dot-sep">•</span>
          <span>Zoom: {docType === "pdf" ? Math.round(pdfScale * 100) : zoomLevel}%</span>
        </div>
        <div className="status-bar-right">
          <span className="doc-type-badge">{formatBadge.label}</span>
          <span className="view-mode-pill">
            {isViewerMode ? "High-Fidelity Viewer" : "Editor"}
          </span>
        </div>
      </footer>

      {/* Word Count Modal */}
      {showWordCountModal && (
        <div className="gdocs-modal-overlay" onClick={() => setShowWordCountModal(false)}>
          <div className="gdocs-modal-card" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Word count</h3>
              <button className="modal-close-btn" onClick={() => setShowWordCountModal(false)}><X size={16} /></button>
            </div>
            <div className="modal-body">
              <div className="modal-stat-row"><span>Words</span><strong>{wordCount.toLocaleString()}</strong></div>
              <div className="modal-stat-row"><span>Characters</span><strong>{charCount.toLocaleString()}</strong></div>
              <div className="modal-stat-row"><span>Characters excluding spaces</span><strong>{charNoSpaces.toLocaleString()}</strong></div>
            </div>
            <div className="modal-footer">
              <button className="gdocs-btn gdocs-btn-primary" onClick={() => setShowWordCountModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Account Modal */}
      <DeleteAccountModal isOpen={showDeleteModal} onClose={() => setShowDeleteModal(false)} />
    </div>
  );
}

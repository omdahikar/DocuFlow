import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { db } from "../firebase";
import { doc, getDoc, updateDoc, addDoc, collection, serverTimestamp } from "firebase/firestore";
import { loadFileBlob, saveFileLocally, saveBlobLocally } from "../utils/fileStorage";
import toast from "react-hot-toast";
import DeleteAccountModal from "../components/DeleteAccountModal";
import { AdBannerSidebar } from "../components/AdBanner";
import "../components/AdBanner.css";
import {
  Save, Download, ArrowLeft, FileText, Bold, Italic, Underline, Strikethrough,
  AlignLeft, AlignCenter, AlignRight, AlignJustify, List, ListOrdered, Link2, Image,
  ZoomIn, ZoomOut, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Printer, RotateCw, Maximize2, Minimize2,
  Table, Minus, Check, Clock, Eye, Sparkles, ChevronDown, RefreshCw, X,
  Indent, Outdent, Quote, Code2, Eraser, Undo2, Redo2, Search,
  Share2, Sun, Moon, LogOut, User as UserIcon, Plus, Info, Trash2,
  Copy, FileSpreadsheet, Presentation, FileCode, Upload, FileWarning,
  Sliders, Layers, Grid
} from "lucide-react";
import "./Editor.css";

// PDF.js worker setup
import * as pdfjsLib from "pdfjs-dist";
try {
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL("/pdf.worker.min.mjs", window.location.origin).href;
} catch {
  pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
}

const TOOLBAR_CMDS = ["bold", "italic", "underline", "strikeThrough", "justifyLeft", "justifyCenter", "justifyRight", "justifyFull"];

export default function Editor() {
  const { docId } = useParams();
  const isViewerMode = !!docId; // Uploaded documents are in pure Document Viewer mode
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
  const [hasChanges, setHasChanges]   = useState(false);
  const [lastSaved, setLastSaved]     = useState(null);
  const [fullscreen, setFullscreen]   = useState(false);
  const [showRuler, setShowRuler]     = useState(true);
  const [showSidePanel, setShowSidePanel] = useState(false);
  const [cacheMissing, setCacheMissing] = useState(false);

  // Menus
  const [openMenu, setOpenMenu]             = useState(null);
  const [userMenuOpen, setUserMenuOpen]     = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Universal Zoom Level (50 - 250%)
  const [zoomLevel, setZoomLevel]     = useState(100);

  // Editor formatting state (only used in new blank doc editor mode)
  const [activeFormats, setActiveFormats] = useState({});
  const [fontSize, setFontSizeState]  = useState(11);
  const [lineSpacing, setLineSpacing] = useState("1.7");

  // Universal Find & Search
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [findText, setFindText]       = useState("");
  const [replaceText, setReplaceText] = useState("");
  const [matchCount, setMatchCount]   = useState(0);

  // Word Count Dialog
  const [showWordCountModal, setShowWordCountModal] = useState(false);
  const [wordCount, setWordCount]     = useState(0);
  const [charCount, setCharCount]     = useState(0);
  const [charNoSpaces, setCharNoSpaces] = useState(0);

  // ── PDF SPECIFIC STATE ────────────────────────────────────────────────────
  const [pdfDoc, setPdfDoc]                 = useState(null);
  const [pageNum, setPageNum]               = useState(1);
  const [pageInputStr, setPageInputStr]     = useState("1");
  const [numPages, setNumPages]             = useState(0);
  const [pdfScale, setPdfScale]             = useState(1.2);
  const [pdfRotation, setPdfRotation]       = useState(0);
  const [pdfViewLayout, setPdfViewLayout]   = useState("continuous"); // "continuous" | "single"
  const singleCanvasRef                     = useRef(null);
  const renderTaskRef                       = useRef(null);
  const continuousContainerRef              = useRef(null);
  const continuousCanvasRefs                = useRef({});
  const activeRenderTasksRef                = useRef({});

  // ── SPREADSHEET (XLSX / XLS / CSV) STATE ─────────────────────────────────
  const [sheetNames, setSheetNames]         = useState([]);
  const [activeSheet, setActiveSheet]       = useState("");
  const [sheetsData, setSheetsData]         = useState({}); // { [sheetName]: rows[][] }
  const [sheetSearch, setSheetSearch]       = useState("");

  // ── PRESENTATION (PPTX) STATE ─────────────────────────────────────────────
  const [slides, setSlides]                 = useState([]);
  const [currentSlide, setCurrentSlide]     = useState(1);

  // ── TEXT VIEWER (TXT / MD / CODE) STATE ──────────────────────────────────
  const [showLineNumbers, setShowLineNumbers] = useState(true);
  const [wrapLines, setWrapLines]           = useState(true);
  const [isMonospace, setIsMonospace]       = useState(false);

  // Refs
  const editorRef     = useRef(null);
  const autoSaveTimer = useRef(null);
  const menuBarRef    = useRef(null);

  // Sync pageInputStr when pageNum changes
  useEffect(() => {
    setPageInputStr(String(pageNum));
  }, [pageNum]);

  // Close menus on outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (menuBarRef.current && !menuBarRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  // ── 1. Load document ──────────────────────────────────────────────────────
  const loadDocumentData = useCallback(async () => {
    if (!docId) {
      setLoading(false);
      setContent("<p>Start typing your document here...</p>");
      return;
    }

    setLoading(true);
    setCacheMissing(false);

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
      if (rawExt === "pptx" || rawExt === "ppt") detectedType = "pptx";
      if (rawExt === "xlsx" || rawExt === "xls") detectedType = "xlsx";
      setDocType(detectedType);

      const fileUrl = data.localId
        ? await loadFileBlob(data.localId)
        : data.url || null;

      if (!fileUrl && !data.content) {
        setCacheMissing(true);
        setLoading(false);
        return;
      }

      // Handle based on document type
      if (detectedType === "pdf") {
        if (fileUrl) {
          await loadPDF(fileUrl);
        } else {
          setCacheMissing(true);
        }
      } else if (detectedType === "xlsx" || detectedType === "xls" || detectedType === "csv") {
        if (fileUrl) {
          await loadSpreadsheet(fileUrl, detectedType);
        } else {
          setCacheMissing(true);
        }
      } else if (detectedType === "pptx" || detectedType === "ppt") {
        if (fileUrl) {
          await loadPresentation(fileUrl);
        } else {
          setCacheMissing(true);
        }
      } else if (detectedType === "docx" || detectedType === "doc") {
        if (fileUrl) {
          await loadWordDoc(fileUrl, data);
        } else if (data.content) {
          setContent(data.content);
        } else {
          setCacheMissing(true);
        }
      } else {
        // Plain text (txt, md, log, json, etc.)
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
  const loadWordDoc = async (fileUrl, data) => {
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
          <p>This Word document could not be converted to web layout directly. You can download the original file or convert it to PDF via the Convert tool.</p>
        </div>`);
      }
    }
  };

  // ── Spreadsheet Loader (XLSX / XLS / CSV) ─────────────────────────────────
  const loadSpreadsheet = async (fileUrl, type) => {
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
    } catch (err) {
      console.error("Spreadsheet parse error:", err);
      toast.error("Failed to parse spreadsheet");
    }
  };

  // ── Presentation Loader (PPTX) ────────────────────────────────────────────
  const loadPresentation = async (fileUrl) => {
    try {
      const res = await fetch(fileUrl);
      const arrayBuffer = await res.arrayBuffer();
      const JSZipModule = await import("jszip");
      const JSZip = JSZipModule.default || JSZipModule;
      const zip = await JSZip.loadAsync(arrayBuffer);

      const slideFiles = Object.keys(zip.files).filter(name =>
        /^ppt\/slides\/slide\d+\.xml$/i.test(name)
      ).sort((a, b) => {
        const numA = parseInt(a.match(/\d+/)?.[0] || "0", 10);
        const numB = parseInt(b.match(/\d+/)?.[0] || "0", 10);
        return numA - numB;
      });

      const parsedSlides = [];
      for (let i = 0; i < slideFiles.length; i++) {
        const xmlText = await zip.files[slideFiles[i]].async("text");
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
          if (pText.trim()) {
            paragraphs.push(pText.trim());
          }
        }

        const title = paragraphs[0] || `Slide ${i + 1}`;
        const body = paragraphs.slice(1);
        parsedSlides.push({
          slideNumber: i + 1,
          title,
          paragraphs,
          body,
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

  // ── Word & Character Counter ───────────────────────────────────────────────
  const updateStats = useCallback(() => {
    if (!editorRef.current) return;
    const text = editorRef.current.innerText || "";
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    setWordCount(words);
    setCharCount(text.length);
    setCharNoSpaces(text.replace(/\s/g, "").length);
  }, []);

  useEffect(() => { updateStats(); }, [content, updateStats]);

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

  // ── Keyboard Shortcuts (Viewing & Navigation) ─────────────────────────────
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Find
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setShowFindReplace(f => !f);
      }
      // Print
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "p") {
        e.preventDefault();
        window.print();
      }
      // Save (only in editor mode)
      else if (!isViewerMode && (e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleSave();
      }
      // Page navigation (PDF / PPTX)
      else if (docType === "pdf" && (e.key === "PageDown" || (e.altKey && e.key === "ArrowDown"))) {
        e.preventDefault();
        setPageNum(p => Math.min(numPages, p + 1));
      } else if (docType === "pdf" && (e.key === "PageUp" || (e.altKey && e.key === "ArrowUp"))) {
        e.preventDefault();
        setPageNum(p => Math.max(1, p - 1));
      } else if (docType === "pptx" && (e.key === "ArrowRight" || e.key === "PageDown")) {
        e.preventDefault();
        setCurrentSlide(s => Math.min(slides.length, s + 1));
      } else if (docType === "pptx" && (e.key === "ArrowLeft" || e.key === "PageUp")) {
        e.preventDefault();
        setCurrentSlide(s => Math.max(1, s - 1));
      }
      // Zoom with Ctrl + '+' or '-'
      else if ((e.ctrlKey || e.metaKey) && (e.key === "=" || e.key === "+")) {
        e.preventDefault();
        handleZoomStep(15);
      } else if ((e.ctrlKey || e.metaKey) && (e.key === "-" || e.key === "_")) {
        e.preventDefault();
        handleZoomStep(-15);
      }
      // Escape
      else if (e.key === "Escape") {
        setShowFindReplace(false);
        setShowWordCountModal(false);
        setOpenMenu(null);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [docId, user, isViewerMode, docType, numPages, slides.length]);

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
            console.warn("Direct blob fetch failed, passing source directly:", fetchErr);
            docInitParams = { url: source };
          }
        } else {
          docInitParams = { url: source };
        }
      } else {
        docInitParams = source;
      }

      docInitParams.cMapUrl = "https://cdn.jsdelivr.net/npm/pdfjs-dist@legacy/cmaps/";
      docInitParams.cMapPacked = true;

      const loadingTask = pdfjsLib.getDocument(docInitParams);
      const docInstance = await loadingTask.promise;
      setPdfDoc(docInstance);
      setNumPages(docInstance.numPages);
      setPageNum(1);
    } catch (e) {
      console.error("PDF load error:", e);
      try {
        pdfjsLib.GlobalWorkerOptions.workerSrc = "";
        let dataBytes;
        if (typeof source === "string") {
          const res = await fetch(source);
          dataBytes = new Uint8Array(await res.arrayBuffer());
        } else {
          dataBytes = source;
        }
        const fallbackTask = pdfjsLib.getDocument({ data: dataBytes });
        const docInstance = await fallbackTask.promise;
        setPdfDoc(docInstance);
        setNumPages(docInstance.numPages);
        setPageNum(1);
      } catch (fallbackErr) {
        console.error("PDF fallback also failed:", fallbackErr);
        toast.error("Failed to load PDF viewer: " + (e.message || "Invalid PDF file"));
      }
    }
  };

  // Render Single Page Canvas
  const renderSinglePage = useCallback(async () => {
    if (!pdfDoc || !singleCanvasRef.current || pdfViewLayout !== "single") return;
    try {
      if (renderTaskRef.current) {
        try { renderTaskRef.current.cancel(); } catch {}
        renderTaskRef.current = null;
      }

      const page = await pdfDoc.getPage(pageNum);
      const pixelRatio = window.devicePixelRatio || 1;
      const viewport = page.getViewport({ scale: pdfScale, rotation: pdfRotation });
      const canvas = singleCanvasRef.current;
      const ctx = canvas.getContext("2d");

      canvas.width = Math.floor(viewport.width * pixelRatio);
      canvas.height = Math.floor(viewport.height * pixelRatio);
      canvas.style.width = Math.floor(viewport.width) + "px";
      canvas.style.height = Math.floor(viewport.height) + "px";

      const renderContext = {
        canvasContext: ctx,
        viewport,
        transform: pixelRatio !== 1 ? [pixelRatio, 0, 0, pixelRatio, 0, 0] : null,
      };

      const task = page.render(renderContext);
      renderTaskRef.current = task;
      await task.promise;
      renderTaskRef.current = null;
    } catch (err) {
      if (err?.name !== "RenderingCancelledException") {
        console.error("Single page render error:", err);
      }
    }
  }, [pdfDoc, pageNum, pdfScale, pdfRotation, pdfViewLayout]);

  // Render Continuous Scroll Pages
  const renderContinuousPages = useCallback(async () => {
    if (!pdfDoc || pdfViewLayout !== "continuous") return;

    for (let p = 1; p <= pdfDoc.numPages; p++) {
      const canvas = continuousCanvasRefs.current[p];
      if (!canvas) continue;

      if (activeRenderTasksRef.current[p]) {
        try { activeRenderTasksRef.current[p].cancel(); } catch {}
        delete activeRenderTasksRef.current[p];
      }

      try {
        const page = await pdfDoc.getPage(p);
        const pixelRatio = window.devicePixelRatio || 1;
        const viewport = page.getViewport({ scale: pdfScale, rotation: pdfRotation });
        const ctx = canvas.getContext("2d");

        canvas.width = Math.floor(viewport.width * pixelRatio);
        canvas.height = Math.floor(viewport.height * pixelRatio);
        canvas.style.width = Math.floor(viewport.width) + "px";
        canvas.style.height = Math.floor(viewport.height) + "px";

        const renderContext = {
          canvasContext: ctx,
          viewport,
          transform: pixelRatio !== 1 ? [pixelRatio, 0, 0, pixelRatio, 0, 0] : null,
        };

        const task = page.render(renderContext);
        activeRenderTasksRef.current[p] = task;
        await task.promise;
        delete activeRenderTasksRef.current[p];
      } catch (err) {
        if (err?.name !== "RenderingCancelledException") {
          console.warn(`Error rendering page ${p}:`, err);
        }
      }
    }
  }, [pdfDoc, pdfScale, pdfRotation, pdfViewLayout]);

  useEffect(() => {
    if (docType === "pdf") {
      if (pdfViewLayout === "single") {
        renderSinglePage();
      } else {
        renderContinuousPages();
      }
    }
  }, [docType, pdfViewLayout, renderSinglePage, renderContinuousPages]);

  // Page input jump handling (supports free typing and Enter/Blur commit)
  const handlePageInputCommit = () => {
    const val = parseInt(pageInputStr, 10);
    if (!isNaN(val)) {
      const clamped = Math.max(1, Math.min(numPages || 1, val));
      setPageNum(clamped);
      setPageInputStr(String(clamped));
      if (pdfViewLayout === "continuous") {
        const targetPageEl = document.getElementById(`pdf-page-card-${clamped}`);
        if (targetPageEl) targetPageEl.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    } else {
      setPageInputStr(String(pageNum));
    }
  };

  // Scroll listener to update pageNum indicator in continuous mode
  useEffect(() => {
    if (docType !== "pdf" || pdfViewLayout !== "continuous" || !continuousContainerRef.current) return;
    const container = continuousContainerRef.current;

    const handleScroll = () => {
      const cards = container.querySelectorAll(".pdf-page-card");
      const containerTop = container.scrollTop;
      let activeP = 1;

      for (let i = 0; i < cards.length; i++) {
        const card = cards[i];
        if (card.offsetTop - container.offsetTop <= containerTop + 150) {
          activeP = i + 1;
        } else {
          break;
        }
      }
      setPageNum(activeP);
    };

    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => container.removeEventListener("scroll", handleScroll);
  }, [docType, pdfViewLayout, numPages]);

  // Copy Full Document Text (Works on PDF, DOCX, TXT, PPTX)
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
        const containerWidth = continuousContainerRef.current?.clientWidth || window.innerWidth - 120;
        const unscaledViewport = page.getViewport({ scale: 1, rotation: pdfRotation });
        const targetScale = Math.max(0.4, Math.min(3.5, ((containerWidth - 60) / unscaledViewport.width)));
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
        const containerHeight = window.innerHeight - 200;
        const unscaledViewport = page.getViewport({ scale: 1, rotation: pdfRotation });
        const targetScale = Math.max(0.4, Math.min(3.5, (containerHeight / unscaledViewport.height)));
        setPdfScale(+(targetScale.toFixed(2)));
      } catch (e) { console.error(e); }
    } else {
      setZoomLevel(90);
    }
  };

  // ── Find in Document ──────────────────────────────────────────────────────
  const handleFind = useCallback(() => {
    if (!findText) return;
    if (docType === "xlsx") {
      setSheetSearch(findText);
      return;
    }
    if (editorRef.current) {
      const text = editorRef.current.innerHTML;
      const count = (text.match(new RegExp(findText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi")) || []).length;
      setMatchCount(count);
    }
    window.find(findText);
  }, [findText, docType]);

  // ── Save Document (Only active for blank newly created docs) ───────────────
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

        const newDocRef = await addDoc(collection(db, "documents"), {
          uid: user.uid,
          name: fileName.endsWith(".docx") || fileName.endsWith(".txt") ? fileName : `${fileName}.docx`,
          size: blob.size,
          type: "docx",
          localId,
          content: htmlContent,
          createdAt: serverTimestamp(),
        });

        toast.success("New document created!");
        navigate(`/editor/${newDocRef.id}`, { replace: true });
      }
    } catch (e) {
      console.error("Save error:", e);
      if (!silent) toast.error("Save failed: " + e.message);
    } finally {
      setSaving(false);
    }
  };

  // ── Formatting (Editor mode only) ─────────────────────────────────────────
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

  // ── Downloads & Exports ───────────────────────────────────────────────────
  const downloadBlob = (blob, name) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadOriginal = async () => {
    try {
      if (docData?.localId) {
        const url = await loadFileBlob(docData.localId);
        if (url) {
          const a = document.createElement("a");
          a.href = url;
          a.download = fileName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          toast.success("Download started!");
          return;
        }
      }
      exportAsPdf();
    } catch (err) {
      toast.error("Download failed: " + err.message);
    }
  };

  const exportAsPdf = async () => {
    try {
      toast.loading("Generating PDF...", { id: "export-pdf" });
      const text = editorRef.current?.innerText || content || "";
      const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
      const pdf = await PDFDocument.create();
      const font = await pdf.embedFont(StandardFonts.Helvetica);
      const fs = 11;
      const lh = fs + 4;
      const margin = 50;
      const pw = 612;
      const ph = 792;
      const cw = pw - (margin * 2);
      const ch = ph - (margin * 2);

      const cleanText = text.replace(/[^\x20-\x7E\xA0-\xFF\n\r\t]/g, " ");
      const paragraphs = cleanText.split(/\r?\n/);
      const lines = [];

      for (const p of paragraphs) {
        if (!p.trim()) { lines.push(""); continue; }
        const words = p.split(/\s+/);
        let cur = "";
        for (const w of words) {
          const test = cur ? `${cur} ${w}` : w;
          if (font.widthOfTextAtSize(test, fs) <= cw) cur = test;
          else {
            if (cur) lines.push(cur);
            cur = w;
          }
        }
        if (cur) lines.push(cur);
      }

      const lpp = Math.floor(ch / lh);
      for (let i = 0; i < lines.length; i += lpp) {
        const page = pdf.addPage([pw, ph]);
        const slice = lines.slice(i, i + lpp);
        let y = ph - margin - fs;
        for (const line of slice) {
          if (line) page.drawText(line, { x: margin, y, size: fs, font, color: rgb(0.1, 0.1, 0.1) });
          y -= lh;
        }
      }

      if (pdf.getPageCount() === 0) pdf.addPage([pw, ph]);

      const bytes = await pdf.save();
      downloadBlob(new Blob([bytes], { type: "application/pdf" }), `${fileName.replace(/\.[^.]+$/, "")}.pdf`);
      toast.success("PDF downloaded!", { id: "export-pdf" });
    } catch (err) {
      console.error(err);
      toast.error("Failed to export PDF: " + err.message, { id: "export-pdf" });
    }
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
      case "md":   return { label: "TEXT", color: "#a855f7", icon: <FileCode size={14} /> };
      default:     return { label: "DOCX", color: "#3b82f6", icon: <FileText size={14} /> };
    }
  };
  const formatBadge = getFormatBadge(docType);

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
          1. HEADER (Google Docs Style for Editor; Clean Pro Header for Viewer)
         ══════════════════════════════════════════════════════════════════════ */}
      <header className="gdocs-header">
        <div className="gdocs-header-left">
          {/* DocuFlow Home Icon */}
          <Link to="/dashboard" className="gdocs-logo-btn" title="DocuFlow Home — Return to Dashboard">
            <div className="gdocs-logo-icon">
              {formatBadge.icon}
            </div>
          </Link>

          {/* Title & Badge Block */}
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

              {/* Status / Type Badge */}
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
                      <span className="status-item saved" title="All changes saved to cloud">
                        <Check size={13} /> Saved to cloud
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* If New Document (Editor mode), show File/Edit/Insert/Format menus */}
            {!isViewerMode && (
              <div className="gdocs-menu-row">
                <div className="gdocs-menu-item-wrapper">
                  <button className="gdocs-menu-trigger" onClick={() => setOpenMenu(m => m === "file" ? null : "file")}>File</button>
                  {openMenu === "file" && (
                    <div className="gdocs-dropdown-menu">
                      <button onClick={() => { setOpenMenu(null); navigate("/editor"); }}><Plus size={14} /> New document</button>
                      <button onClick={() => { setOpenMenu(null); handleSave(); }}><Save size={14} /> Save <span className="menu-shortcut">Ctrl+S</span></button>
                      <div className="gdocs-dropdown-divider" />
                      <button onClick={() => { setOpenMenu(null); exportAsPdf(); }}><Download size={14} /> Download PDF</button>
                      <button onClick={() => { setOpenMenu(null); window.print(); }}><Printer size={14} /> Print <span className="menu-shortcut">Ctrl+P</span></button>
                    </div>
                  )}
                </div>
                <div className="gdocs-menu-item-wrapper">
                  <button className="gdocs-menu-trigger" onClick={() => setOpenMenu(m => m === "edit" ? null : "edit")}>Edit</button>
                  {openMenu === "edit" && (
                    <div className="gdocs-dropdown-menu">
                      <button onClick={() => { setOpenMenu(null); execCmd("undo"); }}><Undo2 size={14} /> Undo <span className="menu-shortcut">Ctrl+Z</span></button>
                      <button onClick={() => { setOpenMenu(null); execCmd("redo"); }}><Redo2 size={14} /> Redo <span className="menu-shortcut">Ctrl+Y</span></button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Header Right Actions */}
        <div className="gdocs-header-right">
          {/* Quick Back to Dashboard */}
          <button
            className="gdocs-btn gdocs-btn-secondary"
            onClick={() => navigate("/dashboard")}
            title="Return to library"
          >
            <ArrowLeft size={14} />
            <span className="hide-sm">Dashboard</span>
          </button>

          {/* Theme toggle */}
          <button className="gdocs-icon-btn" onClick={toggleTheme} title="Switch theme">
            {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
          </button>

          {/* Direct Download Action Button */}
          <button
            className="gdocs-btn gdocs-btn-primary gdocs-share-btn"
            onClick={handleDownloadOriginal}
            title="Download document file"
          >
            <Download size={15} />
            <span>Download</span>
          </button>

          {/* User Profile Avatar */}
          {user ? (
            <div className="gdocs-avatar-wrapper">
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
        /* ══════════════════════════════════════════════════════════════════════
           A. UNIVERSAL DOCUMENT VIEWER TOOLBAR (Clean, zero clutter, 100% view)
           ══════════════════════════════════════════════════════════════════════ */
        <div className="gdocs-toolbar viewer-toolbar">
          <div className="gdocs-toolbar-inner">

            {/* 1. Page Navigation (For PDF and Multi-Page Documents) */}
            {docType === "pdf" && (
              <>
                <div className="viewer-nav-group">
                  <button
                    className="tb-btn"
                    onClick={() => { setPageNum(1); setPageInputStr("1"); }}
                    disabled={pageNum <= 1}
                    title="First page"
                  >
                    <ChevronsLeft size={16} />
                  </button>
                  <button
                    className="tb-btn"
                    onClick={() => {
                      const p = Math.max(1, pageNum - 1);
                      setPageNum(p);
                      setPageInputStr(String(p));
                      if (pdfViewLayout === "continuous") {
                        document.getElementById(`pdf-page-card-${p}`)?.scrollIntoView({ behavior: "smooth" });
                      }
                    }}
                    disabled={pageNum <= 1}
                    title="Previous page"
                  >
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

                  <button
                    className="tb-btn"
                    onClick={() => {
                      const p = Math.min(numPages, pageNum + 1);
                      setPageNum(p);
                      setPageInputStr(String(p));
                      if (pdfViewLayout === "continuous") {
                        document.getElementById(`pdf-page-card-${p}`)?.scrollIntoView({ behavior: "smooth" });
                      }
                    }}
                    disabled={pageNum >= numPages}
                    title="Next page"
                  >
                    <ChevronRight size={16} />
                  </button>
                  <button
                    className="tb-btn"
                    onClick={() => {
                      setPageNum(numPages);
                      setPageInputStr(String(numPages));
                      if (pdfViewLayout === "continuous") {
                        document.getElementById(`pdf-page-card-${numPages}`)?.scrollIntoView({ behavior: "smooth" });
                      }
                    }}
                    disabled={pageNum >= numPages}
                    title="Last page"
                  >
                    <ChevronsRight size={16} />
                  </button>
                </div>

                <div className="tb-divider" />

                {/* View Layout Toggle: Continuous vs Single Page */}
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

                {/* Rotate 90° Clockwise */}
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

            {/* 2. Slide Navigation (For PPTX) */}
            {docType === "pptx" && slides.length > 0 && (
              <>
                <div className="viewer-nav-group">
                  <button
                    className="tb-btn"
                    onClick={() => setCurrentSlide(1)}
                    disabled={currentSlide <= 1}
                    title="First slide"
                  >
                    <ChevronsLeft size={16} />
                  </button>
                  <button
                    className="tb-btn"
                    onClick={() => setCurrentSlide(s => Math.max(1, s - 1))}
                    disabled={currentSlide <= 1}
                    title="Previous slide"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <span className="viewer-nav-label">Slide {currentSlide} of {slides.length}</span>
                  <button
                    className="tb-btn"
                    onClick={() => setCurrentSlide(s => Math.min(slides.length, s + 1))}
                    disabled={currentSlide >= slides.length}
                    title="Next slide"
                  >
                    <ChevronRight size={16} />
                  </button>
                  <button
                    className="tb-btn"
                    onClick={() => setCurrentSlide(slides.length)}
                    disabled={currentSlide >= slides.length}
                    title="Last slide"
                  >
                    <ChevronsRight size={16} />
                  </button>
                </div>
                <div className="tb-divider" />
              </>
            )}

            {/* 3. Universal Zoom Controls */}
            <div className="viewer-zoom-group">
              <button
                className="tb-btn"
                onClick={() => handleZoomStep(-15)}
                title="Zoom out (-)"
              >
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

              <button
                className="tb-btn"
                onClick={() => handleZoomStep(15)}
                title="Zoom in (+)"
              >
                <ZoomIn size={16} />
              </button>
            </div>

            <div className="tb-divider" />

            {/* 4. Text Controls (When viewing TXT / Code) */}
            {(docType === "txt" || docType === "md" || docType === "json") && (
              <>
                <button
                  className={`tb-btn tb-text-btn ${showLineNumbers ? "active" : ""}`}
                  onClick={() => setShowLineNumbers(l => !l)}
                  title="Toggle Line Numbers"
                >
                  # Lines
                </button>
                <button
                  className={`tb-btn tb-text-btn ${wrapLines ? "active" : ""}`}
                  onClick={() => setWrapLines(w => !w)}
                  title="Toggle Line Wrap"
                >
                  Wrap
                </button>
                <button
                  className={`tb-btn tb-text-btn ${isMonospace ? "active" : ""}`}
                  onClick={() => setIsMonospace(m => !m)}
                  title="Toggle Monospace / Clean Font"
                >
                  Mono
                </button>
                <div className="tb-divider" />
              </>
            )}

            {/* 5. Spreadsheet Controls (Sheet Tabs & Search) */}
            {(docType === "xlsx" || docType === "xls" || docType === "csv") && sheetNames.length > 0 && (
              <>
                <div className="sheet-quick-tabs">
                  {sheetNames.map(name => (
                    <button
                      key={name}
                      className={`sheet-tab-btn ${activeSheet === name ? "active" : ""}`}
                      onClick={() => setActiveSheet(name)}
                    >
                      {name}
                    </button>
                  ))}
                </div>
                <div className="tb-divider" />
              </>
            )}

            {/* 6. Reading & Utility Tools */}
            <button
              className="tb-btn"
              onClick={() => setShowFindReplace(f => !f)}
              title="Search in document (Ctrl+F)"
            >
              <Search size={16} />
            </button>

            <button
              className="tb-btn"
              onClick={handleCopyDocumentText}
              title="Copy all document text to clipboard"
            >
              <Copy size={16} />
            </button>

            <button
              className="tb-btn"
              onClick={() => window.print()}
              title="Print document (Ctrl+P)"
            >
              <Printer size={16} />
            </button>

            <button
              className="tb-btn"
              onClick={() => setShowSidePanel(s => !s)}
              title={showSidePanel ? "Hide Details Panel" : "Document Details & Stats"}
            >
              <Info size={16} />
            </button>

            <button
              className="tb-btn"
              onClick={() => setFullscreen(f => !f)}
              title={fullscreen ? "Exit fullscreen" : "Fullscreen view"}
            >
              {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
          </div>
        </div>
      ) : (
        /* ══════════════════════════════════════════════════════════════════════
           B. GOOGLE DOCS EDITING TOOLBAR (Only shown for New Blank Documents)
           ══════════════════════════════════════════════════════════════════════ */
        <div className="gdocs-toolbar">
          <div className="gdocs-toolbar-inner">
            <button className="tb-btn" onClick={() => execCmd("undo")} title="Undo (Ctrl+Z)"><Undo2 size={15} /></button>
            <button className="tb-btn" onClick={() => execCmd("redo")} title="Redo (Ctrl+Y)"><Redo2 size={15} /></button>
            <button className="tb-btn" onClick={() => window.print()} title="Print (Ctrl+P)"><Printer size={15} /></button>
            <button className="tb-btn" onClick={() => execCmd("removeFormat")} title="Clear formatting"><Eraser size={15} /></button>

            <div className="tb-divider" />

            <select
              className="tb-select tb-zoom-select"
              value={zoomLevel}
              onChange={e => setZoomLevel(parseInt(e.target.value, 10))}
              title="Zoom"
            >
              <option value="50">50%</option>
              <option value="75">75%</option>
              <option value="90">90%</option>
              <option value="100">100%</option>
              <option value="125">125%</option>
              <option value="150">150%</option>
            </select>

            <div className="tb-divider" />

            <select
              className="tb-select tb-style-select"
              value={activeFormats.blockFormat || "p"}
              onChange={e => setHeadingStyle(e.target.value)}
              title="Paragraph styles"
            >
              <option value="p">Normal text</option>
              <option value="h1">Title</option>
              <option value="h2">Heading 1</option>
              <option value="h3">Heading 2</option>
              <option value="h4">Heading 3</option>
              <option value="pre">Code</option>
            </select>

            <select
              className="tb-select tb-font-select"
              onChange={e => execCmd("fontName", e.target.value)}
              defaultValue="Inter"
              title="Font"
            >
              <option value="Inter">Inter</option>
              <option value="Arial">Arial</option>
              <option value="Roboto">Roboto</option>
              <option value="Times New Roman">Times New Roman</option>
              <option value="Georgia">Georgia</option>
              <option value="Courier New">Courier New</option>
            </select>

            <div className="gdocs-font-size-control">
              <button className="tb-btn tb-btn-sm" onClick={() => handleFontSizeChange(-1)} title="Decrease font size">-</button>
              <input type="text" className="tb-size-input" value={fontSize} onChange={e => handleFontSizeChange(e.target.value)} />
              <button className="tb-btn tb-btn-sm" onClick={() => handleFontSizeChange(1)} title="Increase font size">+</button>
            </div>

            <div className="tb-divider" />

            <button className={`tb-btn ${activeFormats.bold ? "active" : ""}`} onClick={() => execCmd("bold")} title="Bold (Ctrl+B)"><Bold size={15} /></button>
            <button className={`tb-btn ${activeFormats.italic ? "active" : ""}`} onClick={() => execCmd("italic")} title="Italic (Ctrl+I)"><Italic size={15} /></button>
            <button className={`tb-btn ${activeFormats.underline ? "active" : ""}`} onClick={() => execCmd("underline")} title="Underline (Ctrl+U)"><Underline size={15} /></button>
            <button className={`tb-btn ${activeFormats.strikeThrough ? "active" : ""}`} onClick={() => execCmd("strikeThrough")} title="Strikethrough"><Strikethrough size={15} /></button>

            <div className="tb-divider" />

            <button className={`tb-btn ${activeFormats.justifyLeft ? "active" : ""}`} onClick={() => execCmd("justifyLeft")} title="Align left"><AlignLeft size={15} /></button>
            <button className={`tb-btn ${activeFormats.justifyCenter ? "active" : ""}`} onClick={() => execCmd("justifyCenter")} title="Center align"><AlignCenter size={15} /></button>
            <button className={`tb-btn ${activeFormats.justifyRight ? "active" : ""}`} onClick={() => execCmd("justifyRight")} title="Align right"><AlignRight size={15} /></button>
            <button className={`tb-btn ${activeFormats.justifyFull ? "active" : ""}`} onClick={() => execCmd("justifyFull")} title="Justify"><AlignJustify size={15} /></button>

            <div className="tb-divider" />

            <button className="tb-btn" onClick={() => execCmd("insertUnorderedList")} title="Bulleted list"><List size={15} /></button>
            <button className="tb-btn" onClick={() => execCmd("insertOrderedList")} title="Numbered list"><ListOrdered size={15} /></button>
          </div>
        </div>
      )}

      {/* ── Floating Find Bar ─────────────────────────────────────────────── */}
      {showFindReplace && (
        <div className="gdocs-find-replace-bar animate-fadeIn">
          <div className="find-input-group">
            <Search size={14} className="find-icon" />
            <input
              type="text"
              placeholder="Find in document..."
              value={findText}
              onChange={e => setFindText(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleFind()}
              className="fr-text-input"
              autoFocus
            />
            {matchCount > 0 && <span className="fr-match-count">{matchCount} matches</span>}
          </div>
          <div className="find-actions">
            <button className="fr-action-btn primary" onClick={handleFind}>Find</button>
            <button className="fr-close-btn" onClick={() => setShowFindReplace(false)}><X size={14} /></button>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          3. MAIN DOCUMENT VIEWPORT (High Fidelity Viewers for All Formats)
         ══════════════════════════════════════════════════════════════════════ */}
      <div className="gdocs-workspace-container">
        <main className="gdocs-document-viewport">

          {/* A. CACHE MISSING RECOVERY CARD */}
          {cacheMissing ? (
            <div className="doc-missing-cache-card">
              <div className="missing-icon"><FileWarning size={48} /></div>
              <h3>Document Not Cached Locally</h3>
              <p>
                The file <strong>{fileName}</strong> was uploaded on a different browser or session and is not stored in this browser's local cache.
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
            /* B. PDF VIEWER: CONTINUOUS OR SINGLE PAGE */
            pdfViewLayout === "continuous" ? (
              <div className="pdf-continuous-container" ref={continuousContainerRef}>
                {Array.from({ length: numPages || 1 }, (_, i) => {
                  const p = i + 1;
                  return (
                    <div key={p} id={`pdf-page-card-${p}`} className="pdf-page-card">
                      <div className="pdf-card-header">
                        <span>Page {p} of {numPages}</span>
                      </div>
                      <canvas
                        ref={el => continuousCanvasRefs.current[p] = el}
                        className="pdf-canvas-element"
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="pdf-single-viewport">
                <canvas ref={singleCanvasRef} className="pdf-canvas-element" />
              </div>
            )
          ) : docType === "xlsx" || docType === "xls" || docType === "csv" ? (
            /* C. SPREADSHEET VIEWER (Interactive Grid + Sheet Tabs) */
            <div className="spreadsheet-container" style={{ transform: `scale(${zoomLevel / 100})`, transformOrigin: "top left" }}>
              <div className="spreadsheet-card">
                <div className="spreadsheet-table-wrapper">
                  <table className="spreadsheet-table">
                    <thead>
                      <tr>
                        <th className="row-index-header">#</th>
                        {(sheetsData[activeSheet]?.[0] || []).map((_, colIdx) => {
                          const colLetter = String.fromCharCode(65 + (colIdx % 26));
                          return (
                            <th key={colIdx} className="col-index-header">
                              {colLetter}
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {(sheetsData[activeSheet] || [])
                        .filter(row => {
                          if (!sheetSearch) return true;
                          return row.some(cell => String(cell).toLowerCase().includes(sheetSearch.toLowerCase()));
                        })
                        .slice(0, 300) // render up to 300 rows for smooth 60fps performance
                        .map((row, rIdx) => (
                          <tr key={rIdx}>
                            <td className="row-number-cell">{rIdx + 1}</td>
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="spreadsheet-data-cell">
                                {cell !== "" ? String(cell) : <span className="empty-cell-dash">-</span>}
                              </td>
                            ))}
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : docType === "pptx" ? (
            /* D. PRESENTATION SLIDES VIEWER */
            <div className="presentation-container" style={{ transform: `scale(${zoomLevel / 100})`, transformOrigin: "top center" }}>
              {slides.length > 0 && slides[currentSlide - 1] ? (
                <div className="presentation-slide-card">
                  <div className="slide-card-header">
                    <span className="slide-card-badge">Slide {currentSlide} of {slides.length}</span>
                    <h2 className="slide-card-title">{slides[currentSlide - 1].title}</h2>
                  </div>
                  <div className="slide-card-body">
                    {slides[currentSlide - 1].body.length > 0 ? (
                      <ul className="slide-bullet-list">
                        {slides[currentSlide - 1].body.map((item, bIdx) => (
                          <li key={bIdx}>{item}</li>
                        ))}
                      </ul>
                    ) : (
                      <div className="slide-empty-hint">
                        <p>{slides[currentSlide - 1].title}</p>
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
          ) : docType === "txt" || docType === "md" || docType === "json" ? (
            /* E. PLAIN TEXT & CODE VIEWER */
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
            /* F. WORD / DOCX & BLANK DOCUMENT PAPER SHEET (Google Docs Style) */
            <div
              className="gdocs-canvas-wrapper"
              style={{ transform: `scale(${zoomLevel / 100})`, transformOrigin: "top center" }}
            >
              {/* Google Docs Horizontal Ruler (Shown only in editor mode) */}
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

              {/* The Paper Sheet (Standard Google Docs Letter Page: 816px × 1056px) */}
              <div
                ref={editorRef}
                className="gdocs-paper-sheet"
                contentEditable={!isViewerMode}
                suppressContentEditableWarning
                spellCheck={!isViewerMode}
                style={{ lineHeight: lineSpacing, cursor: !isViewerMode ? "text" : "default" }}
                onInput={() => {
                  setHasChanges(true);
                  updateStats();
                  updateActiveFormats();
                  triggerAutoSave();
                }}
                onKeyUp={updateActiveFormats}
                onMouseUp={updateActiveFormats}
                dangerouslySetInnerHTML={{ __html: content }}
              />
            </div>
          )}
        </main>

        {/* ══════════════════════════════════════════════════════════════════════
            4. RIGHT SIDE PANEL (Document Details, Stats & Shortcuts)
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
                {docType === "pptx" && (
                  <div className="stat-item">
                    <span className="stat-val">{slides.length}</span>
                    <span className="stat-lbl">Slides</span>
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
                <Download size={14} /> Download Original File
              </button>
              <button className="side-panel-action-btn" onClick={handleCopyDocumentText}>
                <Copy size={14} /> Copy All Document Text
              </button>
              <button className="side-panel-action-btn" onClick={() => navigate("/convert")}>
                <Sparkles size={14} /> Convert to Another Format
              </button>
            </div>

            <div className="side-panel-sponsor">
              <span className="sponsor-label">Sponsored</span>
              <AdBannerSidebar />
            </div>
          </aside>
        )}
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          5. BOTTOM STATUS BAR
         ══════════════════════════════════════════════════════════════════════ */}
      <footer className="gdocs-status-bar">
        <div className="status-bar-left">
          {docType === "pdf" ? (
            <span>Page {pageNum} of {numPages || 1}</span>
          ) : docType === "pptx" ? (
            <span>Slide {currentSlide} of {slides.length}</span>
          ) : docType === "xlsx" || docType === "xls" || docType === "csv" ? (
            <span>Sheet: {activeSheet} ({(sheetsData[activeSheet] || []).length} rows)</span>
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

      {/* ── Word Count Modal ──────────────────────────────────────────────── */}
      {showWordCountModal && (
        <div className="gdocs-modal-overlay" onClick={() => setShowWordCountModal(false)}>
          <div className="gdocs-modal-card" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Word count</h3>
              <button className="modal-close-btn" onClick={() => setShowWordCountModal(false)}><X size={16} /></button>
            </div>
            <div className="modal-body">
              <div className="modal-stat-row">
                <span>Words</span>
                <strong>{wordCount.toLocaleString()}</strong>
              </div>
              <div className="modal-stat-row">
                <span>Characters</span>
                <strong>{charCount.toLocaleString()}</strong>
              </div>
              <div className="modal-stat-row">
                <span>Characters excluding spaces</span>
                <strong>{charNoSpaces.toLocaleString()}</strong>
              </div>
            </div>
            <div className="modal-footer">
              <button className="gdocs-btn gdocs-btn-primary" onClick={() => setShowWordCountModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Account Modal ────────────────────────────────────────── */}
      <DeleteAccountModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
      />
    </div>
  );
}

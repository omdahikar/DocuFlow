import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { db } from "../firebase";
import {
  collection, addDoc, getDocs, deleteDoc, doc,
  query, where, serverTimestamp
} from "firebase/firestore";
import { saveFileLocally, loadFileBlob, deleteFileLocally } from "../utils/fileStorage";
import { useDropzone } from "react-dropzone";
import toast from "react-hot-toast";
import Header from "../components/Header";
import DeleteAccountModal from "../components/DeleteAccountModal";
import { AdBannerHorizontal, AdBannerSidebar } from "../components/AdBanner";
import "../components/AdBanner.css";
import { usePageSEO } from "../utils/usePageSEO";
import {
  FileText, Upload, Trash2, Eye, Download, FilePlus,
  FileType, Layers, Search, Grid, List, Clock, File,
  FileSpreadsheet, Presentation, ChevronDown
} from "lucide-react";
import "./Dashboard.css";

const FILE_ICONS = {
  pdf: { icon: <FileText size={22} />, color: "#ef4444", label: "PDF" },
  docx: { icon: <FileText size={22} />, color: "#3b82f6", label: "DOCX" },
  doc: { icon: <FileText size={22} />, color: "#3b82f6", label: "DOC" },
  xlsx: { icon: <FileSpreadsheet size={22} />, color: "#4ade80", label: "XLSX" },
  xls: { icon: <FileSpreadsheet size={22} />, color: "#4ade80", label: "XLS" },
  csv: { icon: <FileSpreadsheet size={22} />, color: "#4ade80", label: "CSV" },
  pptx: { icon: <Presentation size={22} />, color: "#fb923c", label: "PPTX" },
  ppt: { icon: <Presentation size={22} />, color: "#fb923c", label: "PPT" },
  txt: { icon: <File size={22} />, color: "#a78bfa", label: "TXT" },
  md: { icon: <File size={22} />, color: "#a78bfa", label: "MD" },
  json: { icon: <File size={22} />, color: "#a78bfa", label: "JSON" },
};

function getFileInfo(name) {
  const ext = name.split(".").pop()?.toLowerCase() || "file";
  return FILE_ICONS[ext] || { icon: <File size={22} />, color: "#9898b8", label: ext.toUpperCase() };
}

function formatSize(bytes) {
  if (!bytes) return "0 B";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

function formatDate(ts) {
  if (!ts) return "Just now";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  if (isNaN(d.getTime())) return "Recently";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function Dashboard() {
  usePageSEO({
    title: "My Documents | DocuFlow Library",
    description: "Manage, view, and organize your document library with DocuFlow.",
    canonical: "https://first-project-1f568.web.app/dashboard",
  });

  const { user } = useAuth();
  const navigate = useNavigate();
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState("grid");
  const [filterType, setFilterType] = useState("all");
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const fetchDocs = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      // Query by uid only (NO composite index required by Firestore)
      const q = query(
        collection(db, "documents"),
        where("uid", "==", user.uid)
      );
      const snap = await getDocs(q);
      const items = snap.docs.map(d => ({ id: d.id, ...d.data() }));

      // Sort client-side by createdAt descending
      items.sort((a, b) => {
        const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt ? new Date(a.createdAt).getTime() : 0);
        const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt ? new Date(b.createdAt).getTime() : 0);
        return timeB - timeA;
      });

      setDocs(items);
    } catch (e) {
      console.error("fetchDocs error:", e);
      toast.error("Could not load documents: " + (e.message || "Network error"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchDocs();
    }
  }, [user]);

  const onDrop = async (acceptedFiles) => {
    if (!acceptedFiles.length) return;
    if (!user) {
      toast.error("Please sign in to upload documents");
      return;
    }

    setUploading(true);
    for (const file of acceptedFiles) {
      // Auto-clean temporary ~$ Word prefix if uploaded while Word had file open
      const cleanName = file.name.replace(/^~\$/, "");
      try {
        // Save file bytes in IndexedDB (instant, no 1MB Firestore limit)
        const localId = await saveFileLocally(file);

        // Save metadata in Firestore
        await addDoc(collection(db, "documents"), {
          uid:       user.uid,
          name:      cleanName,
          size:      file.size,
          type:      cleanName.split(".").pop()?.toLowerCase() || "docx",
          localId,
          createdAt: serverTimestamp(),
        });
        toast.success(`${cleanName} uploaded!`);
      } catch (e) {
        console.error("Upload error:", e);
        toast.error(`Failed to upload ${cleanName}: ${e.message}`);
      }
    }
    setUploading(false);
    await fetchDocs();
  };

  const onDropRejected = (rejections) => {
    const firstErr = rejections?.[0]?.errors?.[0];
    if (firstErr?.code === "file-too-large") {
      toast.error("File exceeds the 50 MB limit.");
    } else {
      toast.error("Unsupported file format. Supported: PDF, DOCX, DOC, XLSX, XLS, CSV, PPTX, PPT, TXT, MD, JSON.");
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    onDropRejected,
    accept: {
      "application/pdf": [".pdf"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
      "application/msword": [".doc"],
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
      "application/vnd.ms-excel": [".xls"],
      "text/csv": [".csv"],
      "text/plain": [".txt", ".log"],
      "text/markdown": [".md"],
      "application/json": [".json"],
      "application/vnd.openxmlformats-officedocument.presentationml.presentation": [".pptx"],
      "application/vnd.ms-powerpoint": [".ppt"],
    },
    maxSize: 50 * 1024 * 1024, // 50MB
  });

  const handleDelete = async (e, docItem) => {
    e.stopPropagation();
    if (!confirm(`Delete "${docItem.name}"?`)) return;
    try {
      await deleteDoc(doc(db, "documents", docItem.id));
      if (docItem.localId) {
        await deleteFileLocally(docItem.localId);
      }
      setDocs(prev => prev.filter(x => x.id !== docItem.id));
      toast.success("Document deleted");
    } catch (e) {
      console.error(e);
      toast.error("Delete failed: " + e.message);
    }
  };

  const handleDownload = async (e, docItem) => {
    e.stopPropagation();
    try {
      // If document was authored in DocuFlow Editor, export real DOCX
      if (docItem.source === "editor") {
        const tmp = document.createElement("div");
        tmp.innerHTML = docItem.content || "";
        const plainText = tmp.innerText || tmp.textContent || "";
        const { createDocxBlobFromLines } = await import("../utils/clientConverter");
        const blob = await createDocxBlobFromLines(plainText.split(/\r?\n/));
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = docItem.name.endsWith(".docx") ? docItem.name : `${docItem.name}.docx`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return;
      }

      let downloadUrl = docItem.url;
      let shouldRevoke = false;
      if (docItem.localId) {
        downloadUrl = await loadFileBlob(docItem.localId);
        shouldRevoke = true;
      }
      if (!downloadUrl) {
        toast.error("File content not available locally on this browser");
        return;
      }
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = docItem.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      if (shouldRevoke) setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    } catch (err) {
      toast.error("Download failed: " + err.message);
    }
  };

  const TYPE_GROUPS = {
    pdf: ["pdf"],
    docx: ["docx", "doc"],
    xlsx: ["xlsx", "xls", "csv"],
    txt: ["txt", "md", "json", "log"],
    pptx: ["pptx", "ppt"],
  };

  const filtered = docs.filter(d => {
    const matchSearch = d.name?.toLowerCase().includes(search.toLowerCase());
    const docExt = (d.type || d.name?.split(".").pop() || "").toLowerCase();
    const matchType = filterType === "all" || (TYPE_GROUPS[filterType]?.includes(docExt) ?? docExt === filterType);
    return matchSearch && matchType;
  });

  const FILE_TYPES = ["all", "pdf", "docx", "xlsx", "txt", "pptx"];

  return (
    <div className="dashboard-layout">
      <Header />
      <div className="dashboard-wrapper">
        {/* Sidebar */}
        <aside className="dashboard-sidebar glass">
          <div className="sidebar-nav">
            <div className="sidebar-section-label">Navigation</div>
            <Link to="/dashboard" className="sidebar-link active">
              <FileText size={18} /> All Documents
            </Link>
            <Link to="/editor" className="sidebar-link">
              <FilePlus size={18} /> New Document
            </Link>
            <Link to="/convert" className="sidebar-link">
              <FileType size={18} /> Convert Files
            </Link>
            <Link to="/merge" className="sidebar-link">
              <Layers size={18} /> Merge Files
            </Link>
          </div>

          <div className="sidebar-stats">
            <div className="sidebar-section-label">Storage</div>
            <div className="storage-meter">
              <div className="storage-info">
                <span>{docs.length} Documents</span>
                <span>Unlimited</span>
              </div>
              <div className="storage-bar">
                <div
                  className="storage-fill"
                  style={{ width: `${Math.min(docs.length * 5, 100)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="sidebar-ad">
            <AdBannerSidebar />
          </div>

          <div style={{ marginTop: "auto", paddingTop: 16 }}>
            <button
              onClick={() => setShowDeleteModal(true)}
              style={{
                width: "100%",
                background: "rgba(239, 68, 68, 0.08)",
                border: "1px solid rgba(239, 68, 68, 0.2)",
                color: "#f87171",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "8px 12px",
                fontSize: 13,
                borderRadius: "var(--radius-sm, 6px)",
                fontWeight: 500,
                transition: "all 0.15s"
              }}
              onMouseEnter={(e) => e.currentTarget.style.background = "rgba(239, 68, 68, 0.16)"}
              onMouseLeave={(e) => e.currentTarget.style.background = "rgba(239, 68, 68, 0.08)"}
            >
              <Trash2 size={15} /> Delete Account
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="dashboard-main">
          {/* Top Bar */}
          <div className="dashboard-topbar">
            <div>
              <h1 className="dashboard-title">
                My Documents
              </h1>
              <p className="dashboard-subtitle">
                View, organize, convert, and create documents
              </p>
            </div>
            <div className="topbar-actions">
              <button className="btn btn-primary" onClick={() => navigate("/editor")}>
                <FilePlus size={18} /> New Document
              </button>
            </div>
          </div>

          {/* Top Ad */}
          <div style={{ marginBottom: 24 }}>
            <AdBannerHorizontal />
          </div>

          {/* Quick Actions */}
          <div className="quick-actions">
            <div className="quick-card" onClick={() => navigate("/editor")}>
              <div className="quick-icon" style={{ background: "rgba(108,99,255,0.15)", color: "#6c63ff" }}>
                <FilePlus size={24} />
              </div>
              <span>New Doc</span>
            </div>
            <div className="quick-card" onClick={() => navigate("/convert")}>
              <div className="quick-icon" style={{ background: "rgba(244,114,182,0.15)", color: "#f472b6" }}>
                <FileType size={24} />
              </div>
              <span>Convert</span>
            </div>
            <div className="quick-card" onClick={() => navigate("/merge")}>
              <div className="quick-icon" style={{ background: "rgba(34,211,238,0.15)", color: "#22d3ee" }}>
                <Layers size={24} />
              </div>
              <span>Merge</span>
            </div>
          </div>

          {/* Upload Zone */}
          <div {...getRootProps()} className={`upload-zone ${isDragActive ? "drag-active" : ""} ${uploading ? "uploading" : ""}`}>
            <input {...getInputProps()} />
            {uploading ? (
              <>
                <div className="spinner" style={{ width: 32, height: 32 }} />
                <p>Uploading and processing...</p>
              </>
            ) : (
              <>
                <Upload size={32} className="upload-icon" />
                <p className="upload-text">
                  {isDragActive ? "Drop files here..." : "Drag & drop files here"}
                </p>
                <p className="upload-hint">or click to browse — PDF, DOCX, XLSX, CSV, PPTX, TXT (max 50MB)</p>
              </>
            )}
          </div>

          {/* Filters & Search */}
          <div className="docs-toolbar">
            <div className="search-bar">
              <Search size={16} className="search-icon" />
              <input
                type="text"
                placeholder="Search documents..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="search-input"
              />
            </div>
            <div className="filter-tabs">
              {FILE_TYPES.map(t => (
                <button
                  key={t}
                  className={`filter-tab ${filterType === t ? "active" : ""}`}
                  onClick={() => setFilterType(t)}
                >
                  {t === "all" ? "All" : t.toUpperCase()}
                </button>
              ))}
            </div>
            <div className="view-toggle">
              <button className={`btn btn-icon btn-ghost ${viewMode === "grid" ? "active" : ""}`} onClick={() => setViewMode("grid")}>
                <Grid size={16} />
              </button>
              <button className={`btn btn-icon btn-ghost ${viewMode === "list" ? "active" : ""}`} onClick={() => setViewMode("list")}>
                <List size={16} />
              </button>
            </div>
          </div>

          {/* Documents */}
          {loading ? (
            <div className="docs-loading">
              <div className="spinner" style={{ width: 40, height: 40 }} />
              <p>Loading your documents...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="docs-empty">
              <FileText size={48} className="empty-icon" />
              <h3>No documents yet</h3>
              <p>{docs.length === 0 ? "Upload your first document above to see it here" : "No documents match your search"}</p>
            </div>
          ) : (
            <div className={`docs-${viewMode}`}>
              {filtered.map(docItem => {
                const info = getFileInfo(docItem.name);
                return (
                  <div
                    key={docItem.id}
                    className={`doc-${viewMode}-card`}
                    onClick={() => navigate(`/editor/${docItem.id}`)}
                    style={{ cursor: "pointer" }}
                  >
                    <div className="doc-icon" style={{ background: `${info.color}18`, color: info.color }}>
                      {info.icon}
                    </div>
                    <div className="doc-info">
                      <p className="doc-name" title={docItem.name}>{docItem.name}</p>
                      <div className="doc-meta">
                        <span className="badge badge-primary">{info.label}</span>
                        <span className="doc-size">{formatSize(docItem.size || 0)}</span>
                        <span className="doc-date"><Clock size={12} /> {formatDate(docItem.createdAt)}</span>
                      </div>
                    </div>
                    <div className="doc-actions" onClick={e => e.stopPropagation()}>
                      <button
                        className="btn btn-icon btn-ghost"
                        title={docItem.source === "editor" ? "Open & Edit" : "View Document"}
                        onClick={() => navigate(`/editor/${docItem.id}`)}
                      >
                        <Eye size={16} />
                      </button>
                      <button
                        className="btn btn-icon btn-ghost"
                        title="Download"
                        onClick={(e) => handleDownload(e, docItem)}
                      >
                        <Download size={16} />
                      </button>
                      <button
                        className="btn btn-icon btn-danger"
                        title="Delete"
                        onClick={(e) => handleDelete(e, docItem)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Bottom Ad */}
          <div style={{ marginTop: 32 }}>
            <AdBannerHorizontal />
          </div>
        </main>
      </div>

      <DeleteAccountModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
      />
    </div>
  );
}

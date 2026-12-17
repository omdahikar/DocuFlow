import { Link } from "react-router-dom";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { usePageSEO } from "../utils/usePageSEO";
import { Shield, Cpu, FileText, Globe, Layers, CheckCircle } from "lucide-react";
import "./ContentPages.css";

export default function About() {
  usePageSEO({
    title: "About DocuFlow — Privacy-First Online Document Platform",
    description:
      "Learn how DocuFlow brings fast, zero-install document reading, DOCX authoring, lossless PDF merging, and format conversion directly to your browser.",
    canonical: "https://first-project-1f568.web.app/about",
    keywords: "about docuflow, online document viewer architecture, client-side pdf converter",
  });

  return (
    <div className="content-page">
      <Header />
      <main className="content-container">
        <div className="content-hero">
          <div className="badge badge-primary"><Globe size={12} /> About DocuFlow</div>
          <h1 className="content-title">Built for Fast, Private Document Workflows</h1>
          <p className="content-subtitle">
            DocuFlow is a free web platform designed to make viewing, editing, converting, and combining everyday documents simple without installing bloated desktop suites.
          </p>
        </div>

        <div className="legal-card">
          <h2>Our Mission</h2>
          <p>
            Working with everyday files—PDF contracts, Word reports, Excel spreadsheets, CSV exports, and slide decks—often forces users to install expensive desktop software or upload confidential files to ad-heavy conversion sites with strict daily paywalls.
          </p>
          <p>
            DocuFlow solves that friction by running core document parsing, viewing, and assembly directly inside modern web standards. Anyone can inspect documents at retina clarity, author clean formatted DOCX files, convert between popular formats, or merge multi-page PDF packets right in the browser.
          </p>

          <h2>Privacy-First Hybrid Architecture</h2>
          <p>
            Privacy is built into how DocuFlow handles file bytes and user accounts:
          </p>
          <ul>
            <li>
              <strong>Local-First File Bytes:</strong> Uploaded library files are stored locally inside your browser&apos;s IndexedDB container rather than exposed in public storage buckets.
            </li>
            <li>
              <strong>Client-Side Processing Engine:</strong> Lossless PDF merging, PDF viewing, spreadsheet inspection, plain-text/CSV conversions, and DOCX assembly run directly in client memory using open web standards (PDF.js, pdf-lib, docx, Mammoth, and SheetJS).
            </li>
            <li>
              <strong>Isolated Account Metadata:</strong> Authentication via Firebase Authentication and strict per-user Cloud Firestore security rules ensure only you can access or permanently delete your account metadata.
            </li>
          </ul>

          <h2>Supported File Formats &amp; Tools</h2>
          <div className="editorial-grid-2">
            <div className="editorial-mini-box">
              <h4><FileText size={16} style={{ verticalAlign: "middle", marginRight: 6 }} /> Multi-Format Viewer &amp; Editor</h4>
              <p style={{ fontSize: 14, margin: 0 }}>
                High-DPI PDF rendering with continuous scroll and search highlights, Word .docx viewer, multi-sheet .xlsx/.csv tables, .pptx slide outlines, and clean rich-text authoring for new documents.
              </p>
            </div>
            <div className="editorial-mini-box">
              <h4><Layers size={16} style={{ verticalAlign: "middle", marginRight: 6 }} /> Converter &amp; Merger</h4>
              <p style={{ fontSize: 14, margin: 0 }}>
                Bidirectional format conversions across PDF, DOCX, TXT, XLSX, XLS, and CSV, plus drag-and-drop lossless PDF and Word document merging.
              </p>
            </div>
          </div>

          <h2>Always Free, Supported Responsibly</h2>
          <p>
            DocuFlow keeps every tool free with zero watermarks or artificial page limits. Operational hosting and development are supported responsibly through non-intrusive advertising placed alongside public tools and educational documentation—never blocking document editing or authenticated file management.
          </p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 28 }}>
            <Link to="/guides" className="btn btn-primary">
              <CheckCircle size={16} /> Explore Document Guides
            </Link>
            <Link to="/convert" className="btn btn-secondary">
              <Cpu size={16} /> Try Format Converter
            </Link>
            <Link to="/contact" className="btn btn-ghost">
              <Shield size={16} /> Contact Team
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

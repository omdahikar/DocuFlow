import { useState } from "react";
import { Link } from "react-router-dom";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { AdBannerHorizontal } from "../components/AdBanner";
import { GUIDES } from "../data/guidesData";
import { usePageSEO } from "../utils/usePageSEO";
import { BookOpen, Search, ArrowRight, Clock } from "lucide-react";
import "./ContentPages.css";

const CATEGORIES = ["All", "PDF Workflows", "Office Formats", "Privacy & Architecture"];

export default function Guides() {
  usePageSEO({
    title: "Document Guides & Format Reference | DocuFlow Knowledge Base",
    description:
      "In-depth technical guides on PDF to DOCX layout preservation, lossless PDF merging, XLSX/CSV encoding, client-side document privacy, and Office format troubleshooting.",
    canonical: "https://first-project-1f568.web.app/guides",
    keywords:
      "pdf to docx guide, lossless pdf merge, xlsx csv encoding utf8, document privacy browser storage, docx vs doc vs pdf",
  });

  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");

  const filtered = GUIDES.filter((g) => {
    const catMatch = category === "All" || g.category === category;
    const q = query.trim().toLowerCase();
    const textMatch =
      !q ||
      g.title.toLowerCase().includes(q) ||
      g.summary.toLowerCase().includes(q) ||
      g.category.toLowerCase().includes(q);
    return catMatch && textMatch;
  });

  return (
    <div className="content-page">
      <Header />
      <main className="content-container">
        <div className="content-hero">
          <div className="badge badge-primary"><BookOpen size={12} /> Knowledge Base</div>
          <h1 className="content-title">Document Format &amp; Workflow Guides</h1>
          <p className="content-subtitle">
            Practical technical documentation explaining how PDF, Word, Excel, and PowerPoint files work inside modern browsers—written to help you convert, merge, edit, and archive files cleanly.
          </p>
        </div>

        <div className="guides-controls">
          <div className="guides-categories">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                className={`guides-cat-btn ${category === cat ? "active" : ""}`}
                onClick={() => setCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="guides-search-wrap">
            <Search size={16} />
            <input
              type="search"
              className="guides-search-input"
              placeholder="Filter guides..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Filter document guides"
            />
          </div>
        </div>

        <div className="guides-grid">
          {filtered.map((guide) => (
            <Link key={guide.slug} to={`/guides/${guide.slug}`} className="guide-card">
              <div>
                <div className="guide-card-meta">
                  <span className="guide-cat-tag">{guide.category}</span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <Clock size={12} /> {guide.readTime}
                  </span>
                </div>
                <h2>{guide.title}</h2>
                <p>{guide.summary}</p>
              </div>
              <span className="guide-read-more">
                Read Guide <ArrowRight size={14} />
              </span>
            </Link>
          ))}
        </div>

        <div style={{ marginTop: 40 }}>
          <AdBannerHorizontal />
        </div>
      </main>
      <Footer />
    </div>
  );
}

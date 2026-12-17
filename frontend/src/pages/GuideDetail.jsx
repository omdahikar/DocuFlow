import { Link, useParams, Navigate } from "react-router-dom";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { AdBannerHorizontal, AdBannerSquare } from "../components/AdBanner";
import { GUIDES } from "../data/guidesData";
import { usePageSEO } from "../utils/usePageSEO";
import { ArrowLeft, ArrowRight, Clock, Calendar, BookOpen } from "lucide-react";
import "./ContentPages.css";

export default function GuideDetail() {
  const { slug } = useParams();
  const guide = GUIDES.find((g) => g.slug === slug);

  usePageSEO({
    title: guide ? `${guide.title} | DocuFlow Guides` : "Document Guides | DocuFlow",
    description: guide?.summary || "Technical document format guides from DocuFlow.",
    canonical: `https://first-project-1f568.web.app/guides/${slug || ""}`,
    keywords: guide ? `${guide.category}, ${guide.title}, docuflow guide` : "docuflow guides",
  });

  if (!guide) {
    return <Navigate to="/guides" replace />;
  }

  const related = GUIDES.filter((g) => g.slug !== guide.slug).slice(0, 4);

  return (
    <div className="content-page">
      <Header />
      <main className="content-container">
        <div className="article-layout">
          <article className="article-body">
            <nav className="article-breadcrumb" aria-label="Breadcrumb">
              <Link to="/">Home</Link>
              <span>/</span>
              <Link to="/guides">Guides</Link>
              <span>/</span>
              <span>{guide.category}</span>
            </nav>

            <header className="article-header">
              <h1>{guide.title}</h1>
              <div className="article-meta-row">
                <span className="guide-cat-tag">{guide.category}</span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                  <Clock size={14} /> {guide.readTime}
                </span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                  <Calendar size={14} /> Updated {guide.updatedAt}
                </span>
              </div>
            </header>

            <p className="article-lead">{guide.lead}</p>

            {guide.sections.map((section, idx) => (
              <section key={idx} className="article-section">
                <h2>{section.heading}</h2>
                {section.paragraphs?.map((para, pIdx) => (
                  <p key={pIdx}>{para}</p>
                ))}
                {section.bullets && (
                  <ul>
                    {section.bullets.map((item, bIdx) => (
                      <li key={bIdx}>{item}</li>
                    ))}
                  </ul>
                )}
                {section.calloutTitle && (
                  <div className="article-callout">
                    <strong>{section.calloutTitle}</strong>
                    <span>{section.calloutText}</span>
                  </div>
                )}
              </section>
            ))}

            <div style={{ margin: "28px 0" }}>
              <AdBannerHorizontal />
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                paddingTop: 22,
                borderTop: "1px solid var(--border)",
              }}
            >
              <Link to="/guides" className="btn btn-ghost">
                <ArrowLeft size={16} /> All Guides
              </Link>
              {guide.relatedTool && (
                <Link to={guide.relatedTool.path} className="btn btn-primary">
                  {guide.relatedTool.label} <ArrowRight size={16} />
                </Link>
              )}
            </div>
          </article>

          <aside className="article-sidebar">
            <div className="sidebar-box">
              <h3><BookOpen size={15} style={{ verticalAlign: "middle", marginRight: 6 }} /> Related Guides</h3>
              <div className="sidebar-link-list">
                {related.map((rel) => (
                  <Link key={rel.slug} to={`/guides/${rel.slug}`} className="sidebar-link-item">
                    {rel.title}
                  </Link>
                ))}
              </div>
            </div>

            <AdBannerSquare />

            <div className="sidebar-box">
              <h3>Free Browser Tools</h3>
              <div className="sidebar-link-list">
                <Link to="/convert" className="sidebar-link-item">Document Format Converter</Link>
                <Link to="/merge" className="sidebar-link-item">Lossless PDF &amp; DOCX Merger</Link>
                <Link to="/editor" className="sidebar-link-item">Online DOCX Editor</Link>
                <Link to="/privacy-policy" className="sidebar-link-item">Privacy &amp; Data Policy</Link>
              </div>
            </div>
          </aside>
        </div>
      </main>
      <Footer />
    </div>
  );
}

import { Link } from "react-router-dom";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { AdBannerHorizontal } from "../components/AdBanner";
import "../components/AdBanner.css";
import { GUIDES } from "../data/guidesData";
import "./Landing.css";
import "./ContentPages.css";
import { usePageSEO } from "../utils/usePageSEO";
import {
  FileText, ArrowRight, Zap, Shield, Globe, BookOpen,
  FileType, Merge, Edit3, Download, Star, Users, TrendingUp, HelpCircle, Clock
} from "lucide-react";

const FEATURES = [
  { icon: <FileText size={28} />, title: "Read Any Document", desc: "Open and read PDF, DOCX, XLSX, PPTX, TXT files instantly in your browser. No installations needed.", color: "#6c63ff" },
  { icon: <Edit3 size={28} />, title: "Powerful Editor", desc: "Edit your documents with a full-featured rich text editor. Format text, add images, and more.", color: "#a78bfa" },
  { icon: <FileType size={28} />, title: "Format Converter", desc: "Convert between PDF, DOCX, TXT, XLSX, and more. Fast, accurate, and completely free.", color: "#f472b6" },
  { icon: <Merge size={28} />, title: "Document Merger", desc: "Combine multiple PDFs or DOCX files into a single document. Reorder pages with drag & drop.", color: "#22d3ee" },
  { icon: <Shield size={28} />, title: "Secure & Private", desc: "Your documents are encrypted and stored securely. Files auto-delete after processing.", color: "#4ade80" },
  { icon: <Download size={28} />, title: "Instant Download", desc: "Download your processed documents immediately. Works on all devices and browsers.", color: "#fb923c" },
];

const STATS = [
  { icon: <Users size={24} />, value: "50,000+", label: "Active Users" },
  { icon: <FileText size={24} />, value: "2M+", label: "Documents Processed" },
  { icon: <Star size={24} />, value: "4.9/5", label: "User Rating" },
  { icon: <TrendingUp size={24} />, value: "99.9%", label: "Uptime" },
];

const HOW_IT_WORKS = [
  { step: "01", title: "Create Your Account", desc: "Sign up for free using Google, GitHub, or email. No credit card required." },
  { step: "02", title: "Upload Your Document", desc: "Drag & drop or browse to upload. Supports PDF, DOCX, XLSX, PPTX, and TXT files." },
  { step: "03", title: "Read, Edit & Convert", desc: "View, edit, convert formats, or merge documents — all in your browser." },
  { step: "04", title: "Download & Share", desc: "Download your processed documents instantly or save them to your cloud library." },
];

const FAQS = [
  {
    q: "Is DocuFlow completely free to use?",
    a: "Yes, DocuFlow is 100% free forever. There are no subscriptions, paywalls, or hidden fees. All document viewing, editing, conversion, and merging features are available without credit card requirements."
  },
  {
    q: "Can I convert PDF to Word DOCX without losing formatting?",
    a: "Absolutely! DocuFlow integrates deep layout reconstruction that preserves all embedded image streams, tables, font styles, and margins, producing an exact native Word document with editable text."
  },
  {
    q: "Are my uploaded documents private and secure?",
    a: "Yes. Your files are stored in your own browser's local encrypted storage and secure cloud containers. Only your authenticated account has access to view or download your files."
  },
  {
    q: "What document formats does DocuFlow support?",
    a: "DocuFlow supports PDF (.pdf), Microsoft Word (.docx, .doc), Microsoft Excel (.xlsx, .xls), Plain Text (.txt), and Presentations (.pptx)."
  },
  {
    q: "Do I need to install Microsoft Office or Adobe Acrobat?",
    a: "No installations are required! Everything runs directly inside your web browser on Windows, Mac, Linux, Android, and iOS."
  }
];

export default function Landing() {
  usePageSEO({
    title: "DocuFlow — Free Online Document Editor, PDF Reader & Converter",
    description: "Read, edit, convert, and merge any document online for free with DocuFlow. 100% free, private, and client-encrypted.",
    canonical: "https://first-project-1f568.web.app/",
    keywords: "document editor online, free pdf reader, edit docx online, convert pdf to docx, merge pdf online, free word editor, docuflow, view xlsx online",
  });
  return (
    <div className="landing">
      <Header />

      {/* Hero */}
      <section className="hero">
        <div className="hero-bg">
          <div className="hero-orb hero-orb-1" />
          <div className="hero-orb hero-orb-2" />
          <div className="hero-orb hero-orb-3" />
        </div>
        <div className="container">
          <div className="hero-badge badge badge-primary animate-fadeUp">
            <Zap size={12} /> Free · No Installation · All Formats
          </div>
          <h1 className="hero-title animate-fadeUp" style={{ animationDelay: '0.1s' }}>
            The Ultimate<br />
            <span className="gradient-text">Document Platform</span>
          </h1>
          <p className="hero-subtitle animate-fadeUp" style={{ animationDelay: '0.2s' }}>
            Read, edit, convert, and merge any document — right in your browser.
            Free forever. No software to install.
          </p>
          <div className="hero-actions animate-fadeUp" style={{ animationDelay: '0.3s' }}>
            <Link to="/register" className="btn btn-primary btn-lg">
              Start for Free <ArrowRight size={18} />
            </Link>
            <Link to="/login" className="btn btn-secondary btn-lg">
              Sign In
            </Link>
          </div>
          <div className="hero-trusted animate-fadeUp" style={{ animationDelay: '0.4s' }}>
            <span>Trusted by</span>
            {[...Array(5)].map((_, i) => <Star key={i} size={14} fill="#f59e0b" color="#f59e0b" />)}
            <span>50,000+ users worldwide</span>
          </div>
        </div>

        {/* Hero mockup */}
        <div className="hero-mockup animate-fadeUp" style={{ animationDelay: '0.3s' }}>
          <div className="mockup-window glass">
            <div className="mockup-titlebar">
              <span className="dot red" /><span className="dot yellow" /><span className="dot green" />
              <div className="mockup-url">docuflow.app/editor</div>
            </div>
            <div className="mockup-editor">
              <div className="mockup-sidebar">
                {['report.pdf', 'invoice.docx', 'data.xlsx', 'notes.txt'].map(f => (
                  <div key={f} className="mockup-file"><FileText size={14} />{f}</div>
                ))}
              </div>
              <div className="mockup-content">
                <div className="mockup-line wide" />
                <div className="mockup-line" />
                <div className="mockup-line wide" />
                <div className="mockup-line short" />
                <div className="mockup-line" />
                <div className="mockup-line wide" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="stats-section">
        <div className="container">
          <div className="stats-grid">
            {STATS.map(s => (
              <div key={s.label} className="stat-card card">
                <div className="stat-icon">{s.icon}</div>
                <div className="stat-value">{s.value}</div>
                <div className="stat-label">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="features-section">
        <div className="container">
          <div className="section-header">
            <div className="badge badge-primary"><Globe size={12} /> Everything You Need</div>
            <h2 className="section-title">Powerful Features,<br /><span className="gradient-text">Zero Cost</span></h2>
            <p className="section-subtitle">All the document tools you need in one place. No subscriptions, no limits.</p>
          </div>
          <div className="features-grid">
            {FEATURES.map(f => (
              <div key={f.title} className="feature-card card">
                <div className="feature-icon" style={{ '--icon-color': f.color }}>{f.icon}</div>
                <h3 className="feature-title">{f.title}</h3>
                <p className="feature-desc">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Middle Ad */}
      <div className="container" style={{ padding: '0 24px 48px' }}>
        <AdBannerHorizontal />
      </div>

      {/* How it works */}
      <section id="how-it-works" className="how-section">
        <div className="container">
          <div className="section-header">
            <h2 className="section-title">How It <span className="gradient-text">Works</span></h2>
            <p className="section-subtitle">Get started in under a minute</p>
          </div>
          <div className="how-grid">
            {HOW_IT_WORKS.map((h, i) => (
              <div key={h.step} className="how-card">
                <div className="how-step">{h.step}</div>
                <div className="how-connector" style={{ opacity: i < HOW_IT_WORKS.length - 1 ? 1 : 0 }} />
                <h3 className="how-title">{h.title}</h3>
                <p className="how-desc">{h.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Knowledge Base Guides */}
      <section className="features-section" style={{ paddingTop: 20 }}>
        <div className="container">
          <div className="section-header">
            <div className="badge badge-primary"><BookOpen size={12} /> Document Guides</div>
            <h2 className="section-title">Practical Format &amp; <span className="gradient-text">Workflow Guides</span></h2>
            <p className="section-subtitle">
              Learn how document layout conversion, client-side encryption, spreadsheet encoding, and lossless PDF merging work.
            </p>
          </div>
          <div className="guides-grid">
            {GUIDES.slice(0, 4).map((guide) => (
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
          <div style={{ textAlign: "center", marginTop: 28 }}>
            <Link to="/guides" className="btn btn-secondary">
              View All {GUIDES.length} Technical Guides <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* FAQs (Rich Snippets for Google & Search Engines) */}
      <section id="faq" className="faq-section">
        <div className="container">
          <div className="section-header">
            <div className="badge badge-primary"><HelpCircle size={12} /> Frequently Asked Questions</div>
            <h2 className="section-title">Got <span className="gradient-text">Questions?</span></h2>
            <p className="section-subtitle">Everything you need to know about DocuFlow</p>
          </div>
          <div className="faq-grid">
            {FAQS.map((faq, i) => (
              <div key={i} className="faq-item">
                <h3 className="faq-question">
                  <HelpCircle size={18} color="#6366f1" style={{ flexShrink: 0 }} />
                  {faq.q}
                </h3>
                <p className="faq-answer">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section id="pricing" className="cta-section">
        <div className="container">
          <div className="cta-card">
            <div className="cta-orb" />
            <div className="badge badge-green" style={{ marginBottom: 20 }}><Star size={12} /> Always Free</div>
            <h2 className="cta-title">Ready to Start?</h2>
            <p className="cta-subtitle">
              Join thousands of users who manage their documents with DocuFlow.
              100% free — forever.
            </p>
            <Link to="/register" className="btn btn-primary btn-lg">
              Create Free Account <ArrowRight size={18} />
            </Link>
            <p className="cta-note">No credit card · No limits · No BS</p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <Footer />
    </div>
  );
}

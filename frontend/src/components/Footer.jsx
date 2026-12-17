import { Link } from "react-router-dom";
import { FileText } from "lucide-react";

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-inner">
          <div className="footer-brand">
            <Link to="/" className="header-logo" style={{ marginBottom: 10 }}>
              <div className="logo-icon"><FileText size={18} /></div>
              <span className="logo-text">DocuFlow</span>
            </Link>
            <p className="footer-tagline">
              Free, privacy-first document viewer, DOCX editor, format converter, and PDF merger built for modern browsers.
            </p>
          </div>

          <div className="footer-links">
            <div>
              <h4>Tools</h4>
              <Link to="/convert">Document Converter</Link>
              <Link to="/merge">PDF &amp; DOCX Merger</Link>
              <Link to="/editor">Online Document Editor</Link>
              <Link to="/dashboard">Document Library</Link>
            </div>
            <div>
              <h4>Resources</h4>
              <Link to="/guides">Document Guides</Link>
              <Link to="/guides/pdf-to-docx-layout-preservation">PDF to DOCX Guide</Link>
              <Link to="/guides/client-side-document-privacy">Local File Privacy</Link>
              <Link to="/guides/excel-csv-encoding-formatting-guide">XLSX &amp; CSV Guide</Link>
            </div>
            <div>
              <h4>Company &amp; Legal</h4>
              <Link to="/about">About DocuFlow</Link>
              <Link to="/contact">Contact Support</Link>
              <Link to="/privacy-policy">Privacy Policy</Link>
              <Link to="/terms">Terms of Service</Link>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <p>&copy; 2026 DocuFlow. All rights reserved.</p>
          <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
            Support: <a href="mailto:omdahikar36@gmail.com" style={{ color: "var(--accent-light)" }}>omdahikar36@gmail.com</a>
          </p>
        </div>
      </div>
    </footer>
  );
}

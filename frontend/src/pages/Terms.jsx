import { Link } from "react-router-dom";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { usePageSEO } from "../utils/usePageSEO";
import { FileText } from "lucide-react";
import "./ContentPages.css";

export default function Terms() {
  usePageSEO({
    title: "Terms of Service | DocuFlow Document Platform",
    description:
      "Review DocuFlow's Terms of Service covering free document tools, intellectual property ownership, acceptable use, and service disclaimers.",
    canonical: "https://first-project-1f568.web.app/terms",
    keywords: "docuflow terms of service, online document editor terms",
  });

  return (
    <div className="content-page">
      <Header />
      <main className="content-container">
        <div className="content-hero">
          <div className="badge badge-primary"><FileText size={12} /> Legal Documentation</div>
          <h1 className="content-title">Terms of Service</h1>
          <p className="content-subtitle">
            Last Updated: December 17, 2026 &bull; Governing your use of DocuFlow.
          </p>
        </div>

        <article className="legal-card">
          <h2>1. Acceptance of Terms</h2>
          <p>
            By accessing or using DocuFlow (`https://first-project-1f568.web.app`), including its document viewer, rich-text DOCX editor, format converter, PDF merger, and educational guides, you agree to be bound by these Terms of Service and our{" "}
            <Link to="/privacy-policy">Privacy Policy</Link>.
          </p>

          <h2>2. License &amp; Free Access</h2>
          <p>
            DocuFlow grants you a personal, non-exclusive, revocable, worldwide license to use our web-based document utilities at no charge for personal, educational, and commercial productivity workflows.
          </p>

          <h2>3. Ownership of Your Documents</h2>
          <p>
            You retain 100% ownership, copyright, and intellectual property rights over every document you upload, view, author, convert, or merge using DocuFlow. We claim no rights over your content.
          </p>

          <h2>4. Acceptable Use</h2>
          <p>You agree not to misuse DocuFlow tools or infrastructure. Specifically, you must not:</p>
          <ul>
            <li>Upload or distribute malware, executable payloads disguised as documents, or illegal content.</li>
            <li>Attempt to bypass authentication controls, scrape service endpoints excessively, or disrupt hosting availability.</li>
            <li>Use automated scripts to generate artificial clicks or fraudulent ad interactions.</li>
          </ul>

          <h2>5. Backups &amp; Local Storage Responsibility</h2>
          <p>
            Because DocuFlow prioritizes privacy by caching uploaded file bytes in your browser&apos;s local IndexedDB storage, clearing browser site data or switching browsers removes local file bytes. Please keep local backups of irreplaceable original documents.
          </p>

          <h2>6. Disclaimers &amp; Limitation of Liability</h2>
          <p>
            DocuFlow is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis without warranties of uninterrupted availability or error-free format conversion across every proprietary layout. Always inspect converted or merged documents before signing, printing, or submitting critical records.
          </p>

          <h2>7. Changes &amp; Contact</h2>
          <p>
            We may update these Terms periodically to reflect new capabilities or regulatory updates. Questions about these terms can be sent to{" "}
            <a href="mailto:omdahikar36@gmail.com">omdahikar36@gmail.com</a> or submitted through our{" "}
            <Link to="/contact">Contact page</Link>.
          </p>
        </article>
      </main>
      <Footer />
    </div>
  );
}

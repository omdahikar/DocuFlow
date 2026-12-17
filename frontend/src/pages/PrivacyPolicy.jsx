import { Link } from "react-router-dom";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { usePageSEO } from "../utils/usePageSEO";
import { Shield } from "lucide-react";
import "./ContentPages.css";

export default function PrivacyPolicy() {
  usePageSEO({
    title: "Privacy Policy | DocuFlow Document Platform",
    description:
      "Read DocuFlow's Privacy Policy covering local browser document storage, Firebase authentication, Google AdSense cookies, and your data deletion rights.",
    canonical: "https://first-project-1f568.web.app/privacy-policy",
    keywords: "docuflow privacy policy, google adsense privacy, client-side storage privacy",
  });

  return (
    <div className="content-page">
      <Header />
      <main className="content-container">
        <div className="content-hero">
          <div className="badge badge-primary"><Shield size={12} /> Legal Documentation</div>
          <h1 className="content-title">Privacy Policy</h1>
          <p className="content-subtitle">
            Last Updated: December 17, 2026 &bull; Applies to all pages and services hosted on{" "}
            <code>first-project-1f568.web.app</code>.
          </p>
        </div>

        <article className="legal-card">
          <h2>1. Overview &amp; Local-First Philosophy</h2>
          <p>
            DocuFlow respects your privacy and is engineered around local-first browser processing. Core viewing, PDF merging, spreadsheet inspection, and text/CSV/DOCX formatting run directly inside your web browser without permanently storing your uploaded binary documents on public servers.
          </p>

          <h2>2. Information We Collect</h2>
          <ul>
            <li>
              <strong>Account Information (Optional Sign-In):</strong> If you register or sign in via Google, GitHub, or email/password through Firebase Authentication, we store your user ID, email address, display name, and profile avatar URL solely to identify your workspace session.
            </li>
            <li>
              <strong>Document Metadata &amp; Local Files:</strong> Document file bytes you add to your library are saved locally inside your browser&apos;s IndexedDB storage. Cloud Firestore stores only your private file metadata (document title, format, size, and user-created editor content you explicitly save to cloud).
            </li>
            <li>
              <strong>Transient Conversion Files:</strong> When a conversion route uses server-assisted processing (such as complex PDF-to-DOCX layout reconstruction), temporary files are processed solely for that request and deleted immediately once the download stream finishes.
            </li>
          </ul>

          <h2>3. Google AdSense &amp; Third-Party Advertising Cookies</h2>
          <p>
            To keep DocuFlow free for everyone, public informational pages and public tool pages may display advertisements served by <strong>Google AdSense</strong> (`ca-pub-7804162911169489`).
          </p>
          <ul>
            <li>
              Third-party vendors, including Google, use cookies to serve ads based on a user&apos;s prior visits to this website or other websites on the internet.
            </li>
            <li>
              Google&apos;s use of advertising cookies enables it and its partners to serve ads to users based on their visit to DocuFlow and/or other sites across the web.
            </li>
            <li>
              Users may opt out of personalized advertising anytime by visiting{" "}
              <a href="https://adssettings.google.com/" target="_blank" rel="noopener noreferrer">
                Google Ads Settings
              </a>{" "}
              or by visiting{" "}
              <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener noreferrer">
                www.aboutads.info/choices
              </a>
              . You can also review how Google uses data from partner sites at{" "}
              <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">
                Google Privacy &amp; Terms
              </a>
              .
            </li>
          </ul>

          <h2>4. Essential Cookies &amp; Browser Storage</h2>
          <p>
            DocuFlow uses local browser storage (`localStorage` and `IndexedDB`) to remember your chosen Light/Dark theme preference, keep your Firebase authentication session active, and cache your local document files inside your own browser.
          </p>

          <h2>5. Data Security, Retention &amp; Account Deletion</h2>
          <p>
            All connections to DocuFlow are encrypted over HTTPS. Cloud Firestore rules strictly isolate document metadata and user records so only your authenticated account UID can read, update, or delete your entries.
          </p>
          <p>
            You may delete individual documents from your dashboard at any time or permanently erase your entire account profile and all cloud metadata using the <strong>Delete Account</strong> button in your dashboard or profile menu.
          </p>

          <h2>6. Children&apos;s Privacy</h2>
          <p>
            DocuFlow is a general-purpose productivity utility and is not directed toward children under 13 years of age. We do not knowingly collect personal information from children.
          </p>

          <h2>7. Contact &amp; Privacy Inquiries</h2>
          <p>
            If you have questions about this Privacy Policy or wish to submit a data access or deletion request, please email{" "}
            <a href="mailto:omdahikar36@gmail.com">omdahikar36@gmail.com</a> or visit our{" "}
            <Link to="/contact">Contact page</Link>.
          </p>
        </article>
      </main>
      <Footer />
    </div>
  );
}

import { useState } from "react";
import { Link } from "react-router-dom";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { usePageSEO } from "../utils/usePageSEO";
import toast from "react-hot-toast";
import { Mail, MessageSquare, Shield, HelpCircle, Send } from "lucide-react";
import "./ContentPages.css";

export default function Contact() {
  usePageSEO({
    title: "Contact Us | DocuFlow Support & Inquiries",
    description:
      "Contact the DocuFlow team for technical support, bug reports, format compatibility questions, privacy requests, or general feedback.",
    canonical: "https://first-project-1f568.web.app/contact",
    keywords: "contact docuflow, docuflow support, pdf converter help, privacy inquiry",
  });

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("General Support");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      toast.error("Please fill in your name, email, and message.");
      return;
    }

    const subject = encodeURIComponent(`[DocuFlow ${topic}] Message from ${name.trim()}`);
    const body = encodeURIComponent(`Name: ${name.trim()}\nEmail: ${email.trim()}\nTopic: ${topic}\n\n${message.trim()}`);
    window.location.href = `mailto:omdahikar36@gmail.com?subject=${subject}&body=${body}`;
    setSubmitted(true);
    toast.success("Your email client has been prepared with your support message.");
  };

  return (
    <div className="content-page">
      <Header />
      <main className="content-container">
        <div className="content-hero">
          <div className="badge badge-primary"><MessageSquare size={12} /> Support &amp; Feedback</div>
          <h1 className="content-title">Contact DocuFlow</h1>
          <p className="content-subtitle">
            Have a question about document formatting, encountered a conversion issue, or need assistance with your account? Reach out directly below.
          </p>
        </div>

        <div className="contact-grid">
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div className="sidebar-box">
              <h3><Mail size={16} style={{ verticalAlign: "middle", marginRight: 6 }} /> Direct Support Email</h3>
              <p style={{ fontSize: 14, color: "var(--text-secondary)", lineHeight: 1.65, marginBottom: 10 }}>
                For technical questions, feature suggestions, copyright/DMCA notices, or partnership inquiries, email us directly:
              </p>
              <a
                href="mailto:omdahikar36@gmail.com"
                style={{ color: "var(--accent-light)", fontWeight: 700, fontSize: 15, textDecoration: "none" }}
              >
                omdahikar36@gmail.com
              </a>
              <p style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 8 }}>
                Typical response window: 1–2 business days.
              </p>
            </div>

            <div className="sidebar-box">
              <h3><Shield size={16} style={{ verticalAlign: "middle", marginRight: 6 }} /> Privacy &amp; Account Deletion</h3>
              <p style={{ fontSize: 14, color: "var(--text-secondary)", lineHeight: 1.65, marginBottom: 10 }}>
                You can delete your DocuFlow account and clear your Firestore metadata anytime from the <strong>Delete Account</strong> menu inside your Dashboard or navigation header.
              </p>
              <Link to="/privacy-policy" style={{ fontSize: 13.5, color: "var(--accent-light)", fontWeight: 600 }}>
                Read our Privacy Policy &rarr;
              </Link>
            </div>

            <div className="sidebar-box">
              <h3><HelpCircle size={16} style={{ verticalAlign: "middle", marginRight: 6 }} /> Helpful Guides</h3>
              <p style={{ fontSize: 14, color: "var(--text-secondary)", lineHeight: 1.65, marginBottom: 10 }}>
                Looking for answers on temporary ~$ lock files, PDF-to-DOCX formatting, or CSV encoding?
              </p>
              <Link to="/guides" style={{ fontSize: 13.5, color: "var(--accent-light)", fontWeight: 600 }}>
                Browse Knowledge Base &rarr;
              </Link>
            </div>
          </div>

          <div className="legal-card" style={{ margin: 0 }}>
            <h2 style={{ marginTop: 0 }}>Send a Message</h2>
            <p>
              Fill out this form to report an issue with a specific format or reach our team directly. Please avoid pasting sensitive passwords or private document contents.
            </p>

            {submitted && (
              <div className="article-callout" style={{ marginTop: 14, marginBottom: 18 }}>
                <strong>Draft Opened</strong>
                If your email app did not open automatically, email your message directly to{" "}
                <a href="mailto:omdahikar36@gmail.com">omdahikar36@gmail.com</a>.
              </div>
            )}

            <form className="contact-form" onSubmit={handleSubmit}>
              <div className="contact-field">
                <label htmlFor="contact-name">Your Name</label>
                <input
                  id="contact-name"
                  type="text"
                  placeholder="Enter your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="contact-field">
                <label htmlFor="contact-email">Reply Email Address</label>
                <input
                  id="contact-email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="contact-field">
                <label htmlFor="contact-topic">Topic</label>
                <select
                  id="contact-topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                >
                  <option value="General Support">General Support</option>
                  <option value="Conversion Issue">Document Conversion Issue</option>
                  <option value="PDF Viewer / Editor Bug">PDF Viewer or Editor Bug</option>
                  <option value="Privacy / Data Request">Privacy or Account Request</option>
                  <option value="Feedback / Feature Request">Feature Request</option>
                </select>
              </div>

              <div className="contact-field">
                <label htmlFor="contact-msg">Message</label>
                <textarea
                  id="contact-msg"
                  rows={5}
                  placeholder="Describe your question, browser/device, and file format (e.g., PDF to DOCX)..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  required
                />
              </div>

              <button type="submit" className="btn btn-primary btn-lg" style={{ alignSelf: "flex-start" }}>
                <Send size={16} /> Send Support Email
              </button>
            </form>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

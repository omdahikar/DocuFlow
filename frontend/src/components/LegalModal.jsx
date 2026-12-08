import { X, Shield, FileText } from "lucide-react";

export default function LegalModal({ type, onClose }) {
  if (!type) return null;
  const isPrivacy = type === "privacy";

  return (
    <div className="delete-modal-overlay" onClick={onClose}>
      <div
        className="delete-modal-card glass animate-fadeUp"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 540, borderColor: "rgba(108, 99, 255, 0.35)" }}
      >
        <div className="delete-modal-header">
          <div className="delete-modal-title-group">
            <div
              className="delete-warning-icon"
              style={{ background: "rgba(108, 99, 255, 0.15)", color: "#818cf8" }}
            >
              {isPrivacy ? <Shield size={20} /> : <FileText size={20} />}
            </div>
            <div>
              <h3>{isPrivacy ? "Privacy Policy" : "Terms of Service"}</h3>
              <p className="delete-modal-subtitle" style={{ color: "#818cf8" }}>
                DocuFlow Document Platform
              </p>
            </div>
          </div>
          <button className="btn-close-modal" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="delete-modal-body" style={{ fontSize: 13.5, lineHeight: 1.65, color: "var(--text-secondary)" }}>
          {isPrivacy ? (
            <>
              <p>
                <strong>Local-First File Privacy:</strong> Uploaded documents are stored locally inside your browser&apos;s IndexedDB storage or processed transiently for conversion and merging. Temporary conversion files are deleted immediately after download.
              </p>
              <p>
                <strong>Account Data:</strong> Authentication and document metadata are managed securely via Firebase Authentication and Firestore. You can permanently delete your account and all associated data anytime from your profile menu.
              </p>
              <p>
                <strong>Cookies & Analytics:</strong> Essential cookies are used to keep you signed in. Google AdSense may display standard advertisements to keep DocuFlow free.
              </p>
            </>
          ) : (
            <>
              <p>
                <strong>Free Usage:</strong> DocuFlow provides free online document viewing, editing, format conversion, and file merging for personal and professional use.
              </p>
              <p>
                <strong>User Content:</strong> You retain 100% ownership and copyright of all documents you upload, create, or convert using DocuFlow.
              </p>
              <p>
                <strong>Acceptable Use:</strong> Do not upload illegal or malicious files. Because client-side files live in your browser cache, please retain backups of important files.
              </p>
            </>
          )}
        </div>

        <div className="delete-modal-footer">
          <button className="btn btn-primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

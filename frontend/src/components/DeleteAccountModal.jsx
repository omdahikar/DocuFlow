import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import toast from "react-hot-toast";
import { AlertTriangle, Trash2, X, RefreshCw } from "lucide-react";
import "./DeleteAccountModal.css";

export default function DeleteAccountModal({ isOpen, onClose }) {
  const { deleteAccount, user } = useAuth();
  const navigate = useNavigate();
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);

  if (!isOpen) return null;

  const handleDelete = async () => {
    if (confirmText !== "DELETE") {
      toast.error("Please type DELETE to confirm");
      return;
    }

    setDeleting(true);
    try {
      await deleteAccount();
      toast.success("Your account and all associated documents have been permanently deleted.");
      onClose();
      navigate("/");
    } catch (err) {
      console.error("Account deletion error:", err);
      if (err.code === "auth/requires-recent-login") {
        toast.error(
          "For security, deleting your account requires a recent sign-in. Please log out, sign back in, and try again.",
          { duration: 7000 }
        );
      } else {
        toast.error(err.message || "Failed to delete account. Please try again.");
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="delete-modal-overlay" onClick={onClose}>
      <div className="delete-modal-card glass animate-fadeUp" onClick={(e) => e.stopPropagation()}>
        <div className="delete-modal-header">
          <div className="delete-modal-title-group">
            <div className="delete-warning-icon">
              <AlertTriangle size={22} />
            </div>
            <div>
              <h3>Delete Account</h3>
              <p className="delete-modal-subtitle">Permanent action</p>
            </div>
          </div>
          <button className="btn-close-modal" onClick={onClose} disabled={deleting}>
            <X size={18} />
          </button>
        </div>

        <div className="delete-modal-body">
          <div className="delete-alert-box">
            <p>
              Warning: This will <strong>permanently delete</strong> your DocuFlow account (
              <code>{user?.email}</code>), along with all your uploaded documents, converted files, and settings.
            </p>
            <p style={{ marginTop: 8, color: "#fca5a5", fontSize: 13 }}>
              This operation cannot be reversed.
            </p>
          </div>

          <div className="delete-confirm-input-group">
            <label>
              To confirm, type <strong>DELETE</strong> below:
            </label>
            <input
              type="text"
              className="delete-input"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
              disabled={deleting}
              autoFocus
            />
          </div>
        </div>

        <div className="delete-modal-footer">
          <button className="btn btn-ghost" onClick={onClose} disabled={deleting}>
            Cancel
          </button>
          <button
            className="btn btn-danger-delete"
            onClick={handleDelete}
            disabled={confirmText !== "DELETE" || deleting}
          >
            {deleting ? (
              <>
                <RefreshCw size={15} className="spin-icon" /> Deleting Account...
              </>
            ) : (
              <>
                <Trash2 size={15} /> Yes, Delete My Account
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

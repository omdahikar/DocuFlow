import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import toast from "react-hot-toast";
import { usePageSEO } from "../utils/usePageSEO";
import { FileText, Mail, Lock, Eye, EyeOff, Globe, Code2, X, AlertCircle } from "lucide-react";
import "./Auth.css";

export default function Login() {
  usePageSEO({
    title: "Sign In to DocuFlow — Document Platform",
    description: "Sign in to access your cloud documents, PDF reader, format converter, and rich text editor.",
    canonical: "https://first-project-1f568.web.app/login",
    robots: "noindex, nofollow",
  });

  const { loginWithGoogle, loginWithGithub, loginWithEmail } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState("");

  const [showGithubModal, setShowGithubModal] = useState(false);

  const handleGoogle = async () => {
    setLoading("google");
    try {
      await loginWithGoogle();
      toast.success("Welcome back!");
      navigate("/dashboard");
    } catch (e) {
      toast.error(e.message || "Google sign-in failed");
    }
    setLoading("");
  };

  const handleGithub = async () => {
    setLoading("github");
    try {
      await loginWithGithub();
      toast.success("Welcome back!");
      navigate("/dashboard");
    } catch (e) {
      console.error("GitHub auth error:", e);
      if (e.code === "auth/operation-not-allowed") {
        setShowGithubModal(true);
        toast.error("GitHub sign-in is not enabled in Firebase Console. Please use Google Sign-in or Email.", { duration: 6000 });
      } else {
        toast.error(e.message || "GitHub sign-in failed");
      }
    }
    setLoading("");
  };

  const handleEmail = async (e) => {
    e.preventDefault();
    if (!email || !password) { toast.error("Fill in all fields"); return; }
    setLoading("email");
    try {
      await loginWithEmail(email, password);
      toast.success("Welcome back!");
      navigate("/dashboard");
    } catch (e) {
      if (e.code === "auth/too-many-requests") {
        toast.error("Too many failed attempts. Please try again later.");
      } else if (e.code === "auth/network-request-failed") {
        toast.error("Network error. Check your internet connection.");
      } else {
        toast.error("Invalid email or password");
      }
    }
    setLoading("");
  };

  return (
    <div className="auth-page">
      <div className="auth-bg">
        <div className="auth-orb auth-orb-1" />
        <div className="auth-orb auth-orb-2" />
      </div>

      <div className="auth-card glass animate-fadeUp">
        <div className="auth-logo">
          <div className="logo-icon"><FileText size={22} /></div>
          <span className="logo-text">DocuFlow</span>
        </div>

        <h1 className="auth-title">Welcome back</h1>
        <p className="auth-subtitle">Sign in to your account to continue</p>

        {/* Social Buttons */}
        <div className="social-buttons">
          <button
            className="btn btn-secondary social-btn"
            onClick={handleGoogle}
            disabled={!!loading}
          >
            {loading === "google" ? <span className="spinner" /> : <Globe size={18} />}
            Continue with Google
          </button>
          <button
            className="btn btn-secondary social-btn"
            onClick={handleGithub}
            disabled={!!loading}
          >
            {loading === "github" ? <span className="spinner" /> : <Code2 size={18} />}
            Continue with GitHub
          </button>
        </div>

        <div className="divider">or continue with email</div>

        {/* Email Form */}
        <form onSubmit={handleEmail} className="auth-form">
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <div className="input-wrapper">
              <Mail size={16} className="input-icon" />
              <input
                type="email"
                className="input input-with-icon"
                placeholder="you@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                autoComplete="email"
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Password</label>
            <div className="input-wrapper">
              <Lock size={16} className="input-icon" />
              <input
                type={showPass ? "text" : "password"}
                className="input input-with-icon input-with-action"
                placeholder="Your password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoComplete="current-password"
              />
              <button
                type="button"
                className="input-action"
                onClick={() => setShowPass(s => !s)}
              >
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', justifyContent: 'center' }}
            disabled={!!loading}
          >
            {loading === "email" ? <><span className="spinner" /> Signing in...</> : "Sign In"}
          </button>
        </form>

        <p className="auth-switch">
          Don't have an account? <Link to="/register">Create one free</Link>
        </p>
      </div>

      {/* GitHub Setup Info Modal */}
      {showGithubModal && (
        <div className="delete-modal-overlay" onClick={() => setShowGithubModal(false)}>
          <div className="delete-modal-card glass animate-fadeUp" onClick={e => e.stopPropagation()} style={{ maxWidth: 500, borderColor: "rgba(99,102,241,0.3)" }}>
            <div className="delete-modal-header">
              <div className="delete-modal-title-group">
                <div className="delete-warning-icon" style={{ background: "rgba(99,102,241,0.15)", color: "#818cf8" }}>
                  <Code2 size={22} />
                </div>
                <div>
                  <h3>GitHub Sign-In Setup</h3>
                  <p className="delete-modal-subtitle" style={{ color: "#818cf8" }}>Action required in Firebase</p>
                </div>
              </div>
              <button className="btn-close-modal" onClick={() => setShowGithubModal(false)}><X size={18} /></button>
            </div>
            <div className="delete-modal-body" style={{ fontSize: 13.5, lineHeight: 1.6 }}>
              <div style={{ background: "rgba(99,102,241,0.08)", border: "1px solid rgba(99,102,241,0.2)", borderRadius: 8, padding: 14, color: "#c7d2fe" }}>
                <strong>Why did this error happen?</strong>
                <p style={{ marginTop: 4 }}>
                  Firebase disables GitHub OAuth by default until you add a GitHub OAuth Client ID and Secret in the Firebase Console.
                </p>
              </div>
              <div>
                <strong>Recommended immediate options:</strong>
                <ul style={{ marginTop: 6, paddingLeft: 20, color: "var(--text-secondary)" }}>
                  <li style={{ marginBottom: 6 }}>
                    Use <strong>Continue with Google</strong> (already enabled & working immediately).
                  </li>
                  <li>
                    Use <strong>Email & Password</strong> below to log in or create an account.
                  </li>
                </ul>
              </div>
              <div style={{ background: "rgba(0,0,0,0.2)", borderRadius: 8, padding: 12, border: "1px solid var(--border)" }}>
                <strong style={{ fontSize: 12.5, color: "var(--text-muted)" }}>To enable GitHub in Firebase Console:</strong>
                <ol style={{ marginTop: 6, paddingLeft: 20, fontSize: 12, color: "var(--text-secondary)" }}>
                  <li>Go to <code>Firebase Console → Authentication → Sign-in method</code></li>
                  <li>Click <code>GitHub</code> → Enable</li>
                  <li>Register an OAuth app on GitHub and paste Client ID & Secret</li>
                </ol>
              </div>
            </div>
            <div className="delete-modal-footer">
              <button className="btn btn-primary" onClick={() => setShowGithubModal(false)}>
                Got it, use Google / Email
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

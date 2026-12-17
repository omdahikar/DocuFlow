import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import toast from "react-hot-toast";
import { usePageSEO } from "../utils/usePageSEO";
import LegalModal from "../components/LegalModal";
import { FileText, Mail, Lock, Eye, EyeOff, Globe, Code2, User, X } from "lucide-react";
import "./Auth.css";

export default function Register() {
  usePageSEO({
    title: "Create Free Account — DocuFlow",
    description: "Create a free DocuFlow account. Read, edit, convert, and merge any document in your browser with zero limits.",
    canonical: "https://first-project-1f568.web.app/register",
    robots: "noindex, nofollow",
  });

  const { loginWithGoogle, loginWithGithub, registerWithEmail } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState("");
  const [showGithubModal, setShowGithubModal] = useState(false);
  const [legalType, setLegalType] = useState(null);

  const handleGoogle = async () => {
    setLoading("google");
    try { await loginWithGoogle(); toast.success("Account created!"); navigate("/dashboard"); }
    catch (e) { toast.error(e.message || "Google sign-in failed"); }
    setLoading("");
  };

  const handleGithub = async () => {
    setLoading("github");
    try {
      await loginWithGithub();
      toast.success("Account created!");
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
    if (!name || !email || !password) { toast.error("Fill in all fields"); return; }
    if (password.length < 6) { toast.error("Password must be at least 6 characters"); return; }
    setLoading("email");
    try {
      await registerWithEmail(email, password, name);
      toast.success("Account created! Welcome to DocuFlow 🎉");
      navigate("/dashboard");
    } catch (e) {
      if (e.code === "auth/email-already-in-use") toast.error("Email already registered");
      else toast.error(e.message || "Registration failed");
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

        <h1 className="auth-title">Create your account</h1>
        <p className="auth-subtitle">Free forever. No credit card required.</p>

        <div className="social-buttons">
          <button className="btn btn-secondary social-btn" onClick={handleGoogle} disabled={!!loading}>
            {loading === "google" ? <span className="spinner" /> : <Globe size={18} />}
            Sign up with Google
          </button>
          <button className="btn btn-secondary social-btn" onClick={handleGithub} disabled={!!loading}>
            {loading === "github" ? <span className="spinner" /> : <Code2 size={18} />}
            Sign up with GitHub
          </button>
        </div>

        <div className="divider">or register with email</div>

        <form onSubmit={handleEmail} className="auth-form">
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <div className="input-wrapper">
              <User size={16} className="input-icon" />
              <input type="text" className="input input-with-icon" placeholder="John Doe" value={name} onChange={e => setName(e.target.value)} autoComplete="name" />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <div className="input-wrapper">
              <Mail size={16} className="input-icon" />
              <input type="email" className="input input-with-icon" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <div className="input-wrapper">
              <Lock size={16} className="input-icon" />
              <input type={showPass ? "text" : "password"} className="input input-with-icon input-with-action" placeholder="Min. 6 characters" value={password} onChange={e => setPassword(e.target.value)} autoComplete="new-password" />
              <button type="button" className="input-action" onClick={() => setShowPass(s => !s)}>
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="password-strength">
            <div className="strength-bar">
              <div className="strength-fill" style={{ width: password.length === 0 ? '0%' : password.length < 6 ? '33%' : password.length < 10 ? '66%' : '100%', background: password.length < 6 ? '#ef4444' : password.length < 10 ? '#f59e0b' : '#4ade80' }} />
            </div>
            <span className="strength-label">
              {password.length === 0 ? '' : password.length < 6 ? 'Weak' : password.length < 10 ? 'Medium' : 'Strong'}
            </span>
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={!!loading}>
            {loading === "email" ? <><span className="spinner" /> Creating account...</> : "Create Free Account"}
          </button>
        </form>

        <p className="auth-terms">
          By registering you agree to our{" "}
          <button type="button" onClick={() => setLegalType("terms")} style={{ background: "none", border: "none", color: "var(--accent-secondary)", cursor: "pointer", padding: 0, font: "inherit", textDecoration: "underline" }}>Terms</button>
          {" "}and{" "}
          <button type="button" onClick={() => setLegalType("privacy")} style={{ background: "none", border: "none", color: "var(--accent-secondary)", cursor: "pointer", padding: 0, font: "inherit", textDecoration: "underline" }}>Privacy Policy</button>.
        </p>
        <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
      </div>

      <LegalModal type={legalType} onClose={() => setLegalType(null)} />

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
                    Use <strong>Email & Password</strong> below to create your account directly.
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

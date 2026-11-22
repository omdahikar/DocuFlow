import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import toast from "react-hot-toast";
import { FileText, Mail, Lock, Eye, EyeOff, Globe, Code2, User } from "lucide-react";
import "./Auth.css";

export default function Register() {
  const { loginWithGoogle, loginWithGithub, registerWithEmail } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState("");

  const handleGoogle = async () => {
    setLoading("google");
    try { await loginWithGoogle(); toast.success("Account created!"); navigate("/dashboard"); }
    catch (e) { toast.error(e.message || "Google sign-in failed"); }
    setLoading("");
  };

  const handleGithub = async () => {
    setLoading("github");
    try { await loginWithGithub(); toast.success("Account created!"); navigate("/dashboard"); }
    catch (e) { toast.error(e.message || "GitHub sign-in failed"); }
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

        <p className="auth-terms">By registering you agree to our <a href="#">Terms</a> and <a href="#">Privacy Policy</a>.</p>
        <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
      </div>
    </div>
  );
}

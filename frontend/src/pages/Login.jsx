import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import toast from "react-hot-toast";
import { FileText, Mail, Lock, Eye, EyeOff, Globe, Code2 } from "lucide-react";
import "./Auth.css";

export default function Login() {
  const { loginWithGoogle, loginWithGithub, loginWithEmail } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState("");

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
      toast.error(e.message || "GitHub sign-in failed");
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
      toast.error("Invalid email or password");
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
    </div>
  );
}

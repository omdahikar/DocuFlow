import { Link, useNavigate, useLocation } from "react-router-dom";
import { useTheme } from "../contexts/ThemeContext";
import { useAuth } from "../contexts/AuthContext";
import { Sun, Moon, Menu, X, FileText, LogOut, User, Trash2 } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import DeleteAccountModal from "./DeleteAccountModal";
import "./Header.css";

export default function Header() {
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const userMenuRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setMenuOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname]);

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const isActive = (path) => (location.pathname === path ? "active" : "");

  return (
    <header className="header glass">
      <div className="header-inner">
        <Link to={user ? "/dashboard" : "/"} className="header-logo">
          <div className="logo-icon">
            <FileText size={20} />
          </div>
          <span className="logo-text">DocuFlow</span>
        </Link>

        {user ? (
          <nav className="header-nav">
            <Link to="/dashboard" className={`nav-link ${isActive("/dashboard")}`}>Dashboard</Link>
            <Link to="/convert" className={`nav-link ${isActive("/convert")}`}>Convert</Link>
            <Link to="/merge" className={`nav-link ${isActive("/merge")}`}>Merge</Link>
            <Link to="/guides" className={`nav-link ${location.pathname.startsWith("/guides") ? "active" : ""}`}>Guides</Link>
          </nav>
        ) : (
          <nav className="header-nav">
            {location.pathname === "/" ? (
              <>
                <a href="#features" className="nav-link">Features</a>
                <a href="#how-it-works" className="nav-link">How it Works</a>
              </>
            ) : (
              <Link to="/" className="nav-link">Home</Link>
            )}
            <Link to="/convert" className={`nav-link ${isActive("/convert")}`}>Convert</Link>
            <Link to="/merge" className={`nav-link ${isActive("/merge")}`}>Merge</Link>
            <Link to="/guides" className={`nav-link ${location.pathname.startsWith("/guides") ? "active" : ""}`}>Guides</Link>
          </nav>
        )}

        <div className="header-actions">
          <button
            className="btn btn-icon btn-ghost"
            onClick={toggleTheme}
            title="Toggle theme"
            aria-label="Toggle theme"
          >
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {user ? (
            <div className="user-menu-wrapper" ref={userMenuRef}>
              <button className="user-avatar-btn" onClick={() => setUserMenuOpen(o => !o)}>
                {user.photoURL
                  ? <img src={user.photoURL} alt="avatar" className="user-avatar" />
                  : <div className="user-avatar-fallback">{user.displayName?.[0] || user.email?.[0]}</div>
                }
              </button>
              {userMenuOpen && (
                <div className="user-dropdown glass animate-fadeIn">
                  <div className="user-info">
                    <p className="user-name">{user.displayName || "User"}</p>
                    <p className="user-email">{user.email}</p>
                  </div>
                  <div className="user-dropdown-divider" />
                  <Link to="/dashboard" className="user-dropdown-item" onClick={() => setUserMenuOpen(false)}>
                    <User size={15} /> My Documents
                  </Link>
                  <button className="user-dropdown-item" onClick={handleLogout}>
                    <LogOut size={15} /> Sign Out
                  </button>
                  <button className="user-dropdown-item danger" onClick={() => { setUserMenuOpen(false); setShowDeleteModal(true); }}>
                    <Trash2 size={15} /> Delete Account
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="auth-buttons">
              <Link to="/login" className="btn btn-ghost btn-sm">Sign In</Link>
              <Link to="/register" className="btn btn-primary btn-sm">Get Started</Link>
            </div>
          )}

          <button
            className="mobile-menu-btn btn btn-icon btn-ghost"
            onClick={() => setMenuOpen(o => !o)}
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="mobile-nav glass animate-fadeIn">
          {user ? (
            <>
              <Link to="/dashboard" className="mobile-nav-link" onClick={() => setMenuOpen(false)}>Dashboard</Link>
              <Link to="/convert" className="mobile-nav-link" onClick={() => setMenuOpen(false)}>Convert</Link>
              <Link to="/merge" className="mobile-nav-link" onClick={() => setMenuOpen(false)}>Merge</Link>
              <Link to="/guides" className="mobile-nav-link" onClick={() => setMenuOpen(false)}>Guides</Link>
              <button className="mobile-nav-link" onClick={handleLogout}>Sign Out</button>
              <button className="mobile-nav-link danger" onClick={() => { setMenuOpen(false); setShowDeleteModal(true); }}>
                Delete Account
              </button>
            </>
          ) : (
            <>
              <Link to="/" className="mobile-nav-link" onClick={() => setMenuOpen(false)}>Home</Link>
              <Link to="/convert" className="mobile-nav-link" onClick={() => setMenuOpen(false)}>Convert</Link>
              <Link to="/merge" className="mobile-nav-link" onClick={() => setMenuOpen(false)}>Merge</Link>
              <Link to="/guides" className="mobile-nav-link" onClick={() => setMenuOpen(false)}>Guides</Link>
              <Link to="/login" className="mobile-nav-link" onClick={() => setMenuOpen(false)}>Sign In</Link>
              <Link to="/register" className="mobile-nav-link" onClick={() => setMenuOpen(false)}>Get Started</Link>
            </>
          )}
        </div>
      )}

      <DeleteAccountModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
      />
    </header>
  );
}

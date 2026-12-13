import { useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useItems } from "../context/ItemContext";

export default function Navbar() {
  const navigate = useNavigate();
  const { user, isVerifiedStudent, isAdmin, logout } = useAuth();
  const { showToast } = useItems();
  const [menuOpen, setMenuOpen] = useState(false);

  const menuButton = useRef(null);
  const handleToggle = () => setMenuOpen((prev) => !prev);
  const closeMenu = () => setMenuOpen(false);

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      showToast("Logout failed. Please retry.", "error");
      return;
    }
    closeMenu();
    showToast("You have logged out successfully.");
    navigate("/");
  };

  return (
    <header>
      <a href="#content" className="skip-link">Skip to content</a>
      <nav className="navbar" aria-label="Main" onKeyDown={event => {
        if (menuOpen && event.key === "Escape") {
          closeMenu();
          menuButton.current.focus();
        }
      }}>
        <Link to="/" className="logo" onClick={closeMenu}>
          Lost<span>Found</span>
        </Link>

        <button
          type="button"
          className={`hamburger ${menuOpen ? "open" : ""}`}
          ref={menuButton}
          aria-controls="main-links account-links"
          aria-label="Toggle navigation"
          aria-expanded={menuOpen}
          onClick={handleToggle}
        >
          <span></span>
          <span></span>
          <span></span>
        </button>

        <ul id="main-links" className={`nav-links ${menuOpen ? "open" : ""}`}>
          <li>
            <NavLink to="/" end onClick={closeMenu}>
              Home
            </NavLink>
          </li>
          <li>
            <NavLink to="/lost-items" onClick={closeMenu}>
              Lost Items
            </NavLink>
          </li>
          <li>
            <NavLink to="/found-items" onClick={closeMenu}>
              Found Items
            </NavLink>
          </li>
          {isAdmin && (
            <li>
              <NavLink to="/admin" onClick={closeMenu}>
                Admin
              </NavLink>
            </li>
          )}
          <li>
            <NavLink to="/about" onClick={closeMenu}>
              About
            </NavLink>
          </li>
          <li>
            <NavLink to="/contact" onClick={closeMenu}>
              Contact
            </NavLink>
          </li>
        </ul>

        <div id="account-links" className={`buttons ${menuOpen ? "mobile-open" : "mobile-hidden"}`}>
          {isVerifiedStudent && user ? (
            <>
              <Link
                to="/profile"
                className="user-greeting-link"
                onClick={closeMenu}
                title="View student profile and report history"
              >
                <span className="user-greeting">
                  👤 <span>{user.name ? user.name.split(" ")[0] : "Student"}</span>
                </span>
                <span
                  className={`college-verified-badge ${
                    isAdmin ? "admin-role-badge" : ""
                  }`}
                >
                  {isAdmin ? "🛡️ Campus Admin" : "✓ Email confirmed"}
                </span>
              </Link>
              <button
                type="button"
                className="logout-btn"
                onClick={handleLogout}
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="login-btn" onClick={closeMenu}>
                Login
              </Link>
              <Link to="/signup" className="signup-btn" onClick={closeMenu}>
                Sign Up
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}

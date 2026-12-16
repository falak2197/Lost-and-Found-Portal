import { useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Icon from "./Icon";
import Updates from "./Updates";
import { EXTRAS_ENABLED } from "../utils/campus";
import { useItems } from "../context/ItemContext";

export default function Navbar({ workspace }) {
  const [compact, setCompact] = useState(false);
  const navigate = useNavigate();
  const { user, isSignedIn, isAdmin, logout } = useAuth();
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
    <header className={workspace && compact ? "compact" : undefined}>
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

        {workspace && <button className="rail-toggle" aria-controls="main-links"
          aria-expanded={!compact} aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => setCompact(!compact)}><Icon name="panel" /></button>}
        <ul onClick={event => { if (event.target.closest("a")) closeMenu(); }} id="main-links" className={`nav-links ${menuOpen ? "open" : ""}`}>
          {workspace || <>
          <li>
            <NavLink to="/" end>
              Home
            </NavLink>
          </li>
          <li>
            <NavLink to="/lost-items">
              Lost Items
            </NavLink>
          </li>
          <li>
            <NavLink to="/found-items">
              Found Items
            </NavLink>
          </li>
          {isAdmin && (
            <li>
              <NavLink to="/admin">
                Admin
              </NavLink>
            </li>
          )}
          <li>
            <NavLink to="/about">
              About
            </NavLink>
          </li>
          <li>
            <NavLink to="/contact">
              Contact
            </NavLink>
          </li>
          </>}
        </ul>

        <div id="account-links" className={`buttons ${menuOpen ? "mobile-open" : "mobile-hidden"}`}>
          {isSignedIn && user ? (
            <>
              {EXTRAS_ENABLED && <Updates key={user.id} />}
              <Link
                aria-label="View profile"
                to="/profile"
                className="user-greeting-link"
                onClick={closeMenu}
                title="View student profile and report history"
              >
                <span className="user-greeting">
                  👤 <span>{user.name ? user.name.split(" ")[0] : "Student"}</span>
                </span>
                <span
                  className={`account-role ${
                    isAdmin ? "admin-role-badge" : ""
                  }`}
                >
                  {isAdmin ? "🛡️ Admin" : "Student"}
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

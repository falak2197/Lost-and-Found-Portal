import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useItems } from "../context/ItemContext";

export default function Navbar() {
  const navigate = useNavigate();
  const { user, firebaseUser, isVerifiedStudent, isAdmin, logout } = useAuth();
  const { incomingClaims, showToast } = useItems();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleToggle = () => setMenuOpen((prev) => !prev);
  const closeMenu = () => setMenuOpen(false);

  const pendingReviewCount = incomingClaims.filter(
    (c) => c.status === "Pending"
  ).length;

  const handleLogout = async () => {
    await logout();
    closeMenu();
    showToast("You have logged out successfully.");
    navigate("/");
  };

  return (
    <header>
      <nav className="navbar">
        <Link to="/" className="logo" onClick={closeMenu}>
          Lost<span>Found</span>
        </Link>

        <button
          type="button"
          className={`hamburger ${menuOpen ? "open" : ""}`}
          aria-label="Toggle navigation"
          aria-expanded={menuOpen}
          onClick={handleToggle}
        >
          <span></span>
          <span></span>
          <span></span>
        </button>

        <ul className={`nav-links ${menuOpen ? "open" : ""}`}>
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
          {isVerifiedStudent && (
            <>
              <li>
                <NavLink to="/my-claims" onClick={closeMenu}>
                  My Claims
                </NavLink>
              </li>
              <li>
                <NavLink to="/review-claims" onClick={closeMenu}>
                  Review Claims
                  {pendingReviewCount > 0 && (
                    <span className="nav-count-badge">{pendingReviewCount}</span>
                  )}
                </NavLink>
              </li>
            </>
          )}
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

        <div className={`buttons ${menuOpen ? "mobile-open" : "mobile-hidden"}`}>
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
                  {isAdmin ? "🛡️ Staff Admin" : "✓ Verified"}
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
          ) : firebaseUser ? (
            <>
              <Link
                to="/login"
                className="unverified-badge-link"
                onClick={closeMenu}
              >
                ⚠️ Verify College Email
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

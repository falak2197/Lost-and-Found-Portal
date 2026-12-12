import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { useAuth } from "../context/AuthContext";
import { COLLEGE_NAME } from "../utils/storage";
import heroImg from "../../hero.jpg";
import "../styles/home.css";

export default function Home() {
  const { isVerifiedStudent, user } = useAuth();

  return (
    <div className="home-page">
      <Navbar />

      <section className="hero">
        <div className="hero-text">
          <span className="campus-pill">🎓 {COLLEGE_NAME} — Verified Campus Only</span>
          <h1>Lost Something Important on Campus?</h1>
          <p>
            A secure, college-exclusive Lost &amp; Found Portal. Report lost or
            found belongings privately, verify ownership safely, and recover what
            matters most.
          </p>
          <div className="hero-buttons">
            <Link to="/report-lost" className="primary-btn">
              Report Lost Item
            </Link>
            <Link to="/report-found" className="secondary-btn">
              Report Found Item
            </Link>
          </div>
        </div>
        <div className="hero-image">
          <img src={heroImg} alt="Lost and Found illustration" />
        </div>
      </section>

      <section className="actions">
        <Link to="/report-lost" className="card card-link">
          <h3>📌 Report Lost</h3>
          <p>
            Lost your belonging on campus? Create a report with safe public info
            and private verification marks.
          </p>
        </Link>
        <Link to="/report-found" className="card card-link">
          <h3>✅ Report Found</h3>
          <p>
            Found an item? Log it securely without exposing identifying details
            or personal phone numbers.
          </p>
        </Link>
        <Link to="/lost-items" className="card card-link">
          <h3>🔍 Browse &amp; Match</h3>
          <p>
            Verified students can browse active listings and use the Similar
            Item Finder to spot potential matches.
          </p>
        </Link>
      </section>

      <section className="how-it-works">
        <h2>How Campus Recovery Works</h2>
        <div className="steps">
          <div className="step">
            <h3>1</h3>
            <p>Sign up with your official college email ID.</p>
          </div>
          <div className="step">
            <h3>2</h3>
            <p>
              Public listings show only safe basics; serials, scratches &amp;
              contacts stay private.
            </p>
          </div>
          <div className="step">
            <h3>3</h3>
            <p>
              Use the Similar Item Finder to match lost and found reports and
              mark items resolved once recovered.
            </p>
          </div>
        </div>
      </section>

      <section className="actions">
        <div className="card">
          <h3>🔒 College-Exclusive</h3>
          <p>
            Protected by campus email validation and role-based access controls for
            verified campus students only.
          </p>
        </div>
        <div className="card">
          <h3>🛡️ Zero Public Leaks</h3>
          <p>
            Exact brands, serial numbers, photos, and contact info are hidden
            from public listings.
          </p>
        </div>
        <div className="card">
          <h3>🤝 Smart Matching</h3>
          <p>
            Automatically compares item names, categories, locations, and dates
            to surface similar items.
          </p>
        </div>
      </section>

      <section className="cta">
        {isVerifiedStudent && user ? (
          <>
            <h2>Welcome, {user.name}!</h2>
            <p>
              Your college email is verified. Manage your reports, browse active
              listings, or find similar items.
            </p>
            <div className="hero-buttons" style={{ justifyContent: "center" }}>
              <Link to="/lost-items" className="primary-btn">
                Browse Lost Items
              </Link>
              <Link to="/found-items" className="primary-btn">
                Browse Found Items
              </Link>
            </div>
          </>
        ) : (
          <>
            <h2>Verify Your College Email to Access the Portal</h2>
            <p>
              Sign up with your official student email ID to browse campus
              listings, report items, and find matches.
            </p>
            <Link to="/signup" className="primary-btn">
              Get Started
            </Link>
          </>
        )}
      </section>

      <Footer />
    </div>
  );
}

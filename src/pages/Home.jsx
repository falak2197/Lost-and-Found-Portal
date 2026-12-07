import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { useAuth } from "../context/AuthContext";
import { COLLEGE_NAME } from "../firebase/config";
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
          <h3>🔍 Browse Items</h3>
          <p>
            Verified students can browse active listings and submit ownership
            claims for review.
          </p>
        </Link>
      </section>

      <section className="how-it-works">
        <h2>How Ownership Verification Works</h2>
        <div className="steps">
          <div className="step">
            <h3>1</h3>
            <p>Sign up and verify your official college email ID.</p>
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
              Submit an ownership claim with identifying proof; contacts unlock
              only after approval.
            </p>
          </div>
        </div>
      </section>

      <section className="actions">
        <div className="card">
          <h3>🔒 College-Exclusive</h3>
          <p>
            Protected by Firebase Authentication and Firestore database rules for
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
          <h3>🤝 Direct Handover</h3>
          <p>
            Once a claim is approved, verified phone &amp; email details are
            shared for direct campus pickup.
          </p>
        </div>
      </section>

      <section className="cta">
        {isVerifiedStudent && user ? (
          <>
            <h2>Welcome, {user.name}!</h2>
            <p>
              Your college email is verified. Manage your reports, track claims,
              or review incoming ownership requests.
            </p>
            <div className="hero-buttons" style={{ justifyContent: "center" }}>
              <Link to="/my-claims" className="primary-btn">
                View My Claims
              </Link>
              <Link to="/review-claims" className="primary-btn">
                Review Incoming Claims
              </Link>
            </div>
          </>
        ) : (
          <>
            <h2>Verify Your College Email to Access the Portal</h2>
            <p>
              Sign up with your official student email ID to browse campus
              listings, report items, and submit verified claims.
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

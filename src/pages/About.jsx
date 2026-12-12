import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import "../styles/about.css";

export default function About() {
  return (
    <div className="about-page">
      <Navbar />

      <section className="about-hero">
        <div className="about-hero-content">
          <h1>About Campus LostFound</h1>
          <p>
            A verified, college-exclusive platform built to protect item
            privacy while helping students reunite with lost belongings.
          </p>
        </div>
      </section>

      <section className="about-section">
        <div className="about-content">
          <div className="about-text">
            <h2>Why Campus-Exclusive &amp; Privacy-First?</h2>
            <p>
              Traditional lost &amp; found boards publicly reveal exact brands,
              serial numbers, photos, and phone numbers — making misuse and spam
              easy.
            </p>
            <p>
              LostFound restricts access strictly to verified college students
              using their official college email ID and separates every item
              into public safe details and private verification details.
            </p>
            <p>
              Our Similar Item Finder compares lost and found reports locally
              by name, category, location, and date so students can spot matches
              quickly.
            </p>
          </div>
          <div className="about-card">
            <div className="about-icon">🛡️</div>
            <h3>Protected Verification Details</h3>
            <p>
              Private serial numbers, scratches, and photos are stored
              separately from public listings and visible only to the reporter
              and campus admins.
            </p>
          </div>
        </div>
      </section>

      <section className="how-section">
        <h2>How LostFound Works</h2>
        <p className="section-subtitle">
          Four secure steps from reporting an item to safe campus return.
        </p>
        <div className="how-cards">
          <div className="how-card">
            <div className="step-number">1</div>
            <h3>Verify College Email</h3>
            <p>
              Sign up with your official college email ID and confirm the
              verification link sent to your inbox.
            </p>
          </div>
          <div className="how-card">
            <div className="step-number">2</div>
            <h3>Report Safely</h3>
            <p>
              Submit generic public info alongside private identifying marks,
              photos, and contact details.
            </p>
          </div>
          <div className="how-card">
            <div className="step-number">3</div>
            <h3>Find Similar Matches</h3>
            <p>
              Compare item names, categories, locations, and dates using the
              built-in Similar Item Finder.
            </p>
          </div>
          <div className="how-card">
            <div className="step-number">4</div>
            <h3>Recover &amp; Resolve</h3>
            <p>
              Review matched details and mark items as Resolved once returned to
              archive them in your profile history.
            </p>
          </div>
        </div>
      </section>

      <section className="why-section">
        <h2>Security Built In</h2>
        <div className="why-cards">
          <div className="why-card">
            <h3>🎓 College Email Gate</h3>
            <p>
              Only verified accounts matching the configured college email domain
              can read or submit campus listings.
            </p>
          </div>
          <div className="why-card">
            <h3>🔐 Privacy Isolation</h3>
            <p>
              Public listings are strictly separated from private verification
              details and contact records.
            </p>
          </div>
          <div className="why-card">
            <h3>🏛️ Admin Moderation</h3>
            <p>
              College staff can review suspicious listings, verify disputes, and
              manage resolved reports.
            </p>
          </div>
        </div>
      </section>

      <section className="cta">
        <h2>Ready to Get Started?</h2>
        <p>
          Report a lost item, report something you found, or browse verified
          campus listings.
        </p>
        <div className="cta-buttons">
          <Link to="/report-lost" className="primary-btn">
            Report Lost Item
          </Link>
          <Link to="/report-found" className="secondary-btn">
            Report Found Item
          </Link>
        </div>
      </section>

      <Footer />
    </div>
  );
}

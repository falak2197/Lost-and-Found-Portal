import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import "../styles/about.css";

export default function About() {
  return (
    <div className="about-page">
      <Navbar />
      <main id="content" tabIndex={-1}>

      <section className="about-hero">
        <div className="about-hero-content">
          <h1>About LostFound</h1>
          <p>
            LostFound helps students report missing belongings and return found items.
          </p>
        </div>
      </section>

      <section className="about-section">
        <div className="about-content">
          <div className="about-text">
            <h2>Privacy and saved data</h2>
            <p>
              Accounts, reports, photos, claims and messages stay in this browser profile. They do not sync across devices.
            </p>
            <p>
              Clearing site data removes your records. Anyone with access to browser storage can read or change them. Avoid sensitive information.
            </p>
            <p>
              Our Similar Item Finder compares lost and found reports
              by name, category, location, and date so students can spot matches
              quickly.
            </p>
          </div>
          <div className="about-card">
            <div className="about-icon">🛡️</div>
            <h3>Separate Proof Details</h3>
            <p>
              The report owner and administrators can view identifying details and photos in the report.
            </p>
          </div>
        </div>
      </section>

      <section className="how-section">
        <h2>How LostFound Works</h2>
        <p className="section-subtitle">
          Four steps from reporting an item to safe campus return.
        </p>
        <div className="how-cards">
          <div className="how-card">
            <div className="step-number">1</div>
            <h3>Create an Account</h3>
            <p>
              Use your personal or campus email address.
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
        <h2>Managing Your Reports</h2>
        <div className="why-cards">
          <div className="why-card">
            <h3>🎓 Your Account</h3>
            <p>
              Use the same browser profile and site address to see your reports.
            </p>
          </div>
          <div className="why-card">
            <h3>🔐 Listing Privacy</h3>
            <p>
              Listing cards omit photos, identifying marks and contact details.
            </p>
          </div>
          <div className="why-card">
            <h3>🏛️ Admin Moderation</h3>
            <p>
              Administrators can review flagged listings and
              manage resolved reports.
            </p>
          </div>
        </div>
      </section>

      <section className="cta">
        <h2>Ready to Get Started?</h2>
        <p>
          Report a lost item, report something you found, or browse active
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

      </main>
      <Footer />
    </div>
  );
}

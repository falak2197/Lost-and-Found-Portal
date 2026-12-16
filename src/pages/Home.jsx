import { Link } from "react-router-dom";
import Updates from "../components/Updates";
import LoadError from "../components/LoadError";
import { EXTRAS_ENABLED } from "../utils/campus";
import { useItems } from "../context/ItemContext";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { useAuth } from "../context/AuthContext";
import { PORTAL_NAME } from "../utils/storage";
import heroImg from "../../hero.jpg";
import "../styles/home.css";

export default function Home() {
  const { isSignedIn, user } = useAuth();

  const { lostItems, foundItems, myItems, loadingItems, itemsError } = useItems();
  const active = items => items.filter(item => item.status !== "Resolved").length;

  return (
    <div className="home-page">
      <Navbar />
      <main id="content" tabIndex={-1}>

      {EXTRAS_ENABLED && isSignedIn && <Updates key={user.id} notices />}
      <section className="hero">
        <div className="hero-text">
          <span className="campus-pill">🎓 {PORTAL_NAME} — Campus Accounts</span>
          <h1>Lost Something Important on Campus?</h1>
          <p>
            Report a missing item, browse found belongings or help someone get theirs back.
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
            Describe the item and where you last saw it. Save identifying marks for ownership checks.
          </p>
        </Link>
        <Link to="/report-found" className="card card-link">
          <h3>✅ Report Found</h3>
          <p>
            Found an item? Log it without exposing identifying details
            or personal phone numbers.
          </p>
        </Link>
        <Link to="/lost-items" className="card card-link">
          <h3>🔍 Browse Lost Items</h3>
          <p>
            Search active reports by keyword, category, location or date.
          </p>
        </Link>
      </section>

      <section className="how-it-works">
        <h2>How LostFound Works</h2>
        <div className="steps">
          <div className="step">
            <h3>1</h3>
            <p>Create an account with your email address.</p>
          </div>
          <div className="step">
            <h3>2</h3>
            <p>
              Add the item type, location and date. Keep identifying details out of the public description.
            </p>
          </div>
          <div className="step">
            <h3>3</h3>
            <p>
              Mark your report as resolved once the item is returned.
            </p>
          </div>
        </div>
      </section>

      <section className="actions">
        <div className="card">
          <h3>🔒 My Reports</h3>
          <p>
            Track open reports and review claims from your profile.
          </p>
        </div>
        <div className="card">
          <h3>🛡️ Listing Privacy</h3>
          <p>
            Listing cards leave out proof photos and contact fields.
          </p>
        </div>
        <div className="card">
          <h3>🤝 Ownership Claims</h3>
          <p>
            Recognize a found item? Describe a detail that helps the finder verify it belongs to you.
          </p>
        </div>
      </section>

      <section className="cta">
        {isSignedIn && user ? (
          <>
            <h2>Welcome, {user.name}!</h2>
            {itemsError ? <LoadError /> : (
              <p role="status">
                {loadingItems ? "Loading reports..." :
                  !active(lostItems) && !active(foundItems) ? "No active reports yet." :
                  "Manage your reports or browse active listings."}
              </p>
            )}
            <div className="hero-buttons" style={{ justifyContent: "center" }}>
              <Link to="/lost-items" className="primary-btn">
                {loadingItems || itemsError ? "Browse Lost Items" : "Lost Items " + active(lostItems)}
              </Link>
              <Link to="/found-items" className="primary-btn">
                {loadingItems || itemsError ? "Browse Found Items" : "Found Items " + active(foundItems)}
              </Link>
              <Link to="/profile" className="primary-btn">
                {loadingItems || itemsError ? "My Reports" : "My Reports " + active(myItems)}
              </Link>
            </div>
          </>
        ) : (
          <>
            <h2>Get Started with LostFound</h2>
            <p>
              Sign up with your email to browse campus
              listings and report items.
            </p>
            <Link to="/signup" className="primary-btn">
              Get Started
            </Link>
          </>
        )}
      </section>

      </main>
      <Footer />
    </div>
  );
}

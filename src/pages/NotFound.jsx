import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

export default function NotFound() {
  return (
    <div className="portal-page">
      <Navbar />
      <main id="content" tabIndex={-1} className="portal-section">
        <div className="portal-card empty-state-box">
          <h1>404 · Page not found</h1>
          <p>Check the address or return to the campus portal.</p>
          <Link className="report-action-pill" to="/">Return home</Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}

import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import ReportItemForm from "../components/ReportItemForm";
import "../styles/report.css";

export default function ReportLost() {
  return (
    <div className="report-page">
      <Navbar />

      <section className="page-header">
        <div className="page-header-content">
          <h1>Report Lost Item</h1>
          <p>
            Provide the details below to create a lost-item report and help
            others identify your belongings.
          </p>
        </div>
      </section>

      <ReportItemForm type="lost" />

      <section className="info-section">
        <div className="info-card">
          <div className="info-icon">🔒</div>
          <div>
            <h3>Your Information is Safe</h3>
            <p>
              Your contact information should only be used to help reunite you
              with your lost belongings.
            </p>
          </div>
        </div>

        <div className="info-card">
          <div className="info-icon">📋</div>
          <div>
            <h3>Provide Accurate Details</h3>
            <p>
              Detailed descriptions and accurate locations make it easier to
              identify potential matches.
            </p>
          </div>
        </div>

        <div className="info-card">
          <div className="info-icon">🤝</div>
          <div>
            <h3>Help the Community</h3>
            <p>
              Your report can help someone recognize and return your belongings
              if they are found.
            </p>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

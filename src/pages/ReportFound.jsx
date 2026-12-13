import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import ReportItemForm from "../components/ReportItemForm";
import "../styles/report.css";

export default function ReportFound() {
  return (
    <div className="report-page">
      <Navbar />
      <main id="content" tabIndex={-1}>

      <section className="page-header">
        <div className="page-header-content">
          <h1>Report Found Item</h1>
          <p>
            Found something that may belong to someone else? Submit the details
            below and help return it to its rightful owner.
          </p>
        </div>
      </section>

      <ReportItemForm type="found" />

      <section className="info-section">
        <div className="info-card">
          <div className="info-icon">🔒</div>
          <div>
            <h3>Handle Items Responsibly</h3>
            <p>
              Keep the found item safe and avoid sharing unnecessary personal
              information publicly.
            </p>
          </div>
        </div>

        <div className="info-card">
          <div className="info-icon">📋</div>
          <div>
            <h3>Provide Accurate Details</h3>
            <p>
              A clear description and accurate location can help the rightful
              owner recognize their belongings.
            </p>
          </div>
        </div>

        <div className="info-card">
          <div className="info-icon">🤝</div>
          <div>
            <h3>Help Reunite Owners</h3>
            <p>
              Your report may help connect a lost item with the person who is
              looking for it.
            </p>
          </div>
        </div>
      </section>

      </main>
      <Footer />
    </div>
  );
}

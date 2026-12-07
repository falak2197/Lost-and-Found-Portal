import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer>
      <div className="footer-content">
        <div>
          <h3>LostFound</h3>
          <p>
            A secure, college-exclusive portal for verified students to report,
            claim, and recover campus belongings.
          </p>
        </div>
        <div>
          <h3>Quick Links</h3>
          <ul>
            <li>
              <Link to="/">Home</Link>
            </li>
            <li>
              <Link to="/lost-items">Lost Items</Link>
            </li>
            <li>
              <Link to="/found-items">Found Items</Link>
            </li>
            <li>
              <Link to="/my-claims">My Claims</Link>
            </li>
            <li>
              <Link to="/profile">My Profile</Link>
            </li>
          </ul>
        </div>
        <div>
          <h3>Campus Helpdesk</h3>
          <p>Email : lostfound-support@campus</p>
          <p>Office : Student Welfare &amp; Admin Block</p>
        </div>
      </div>
      <hr />
      <p className="copyright">© 2026 Campus LostFound Portal. All Rights Reserved.</p>
    </footer>
  );
}

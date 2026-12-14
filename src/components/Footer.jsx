import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer>
      <div className="footer-content">
        <div>
          <h3>LostFound</h3>
          <p>
            Report lost items and help others recover their belongings.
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
              <Link to="/profile">My Profile</Link>
            </li>
          </ul>
        </div>
        <div>
          <h3>Help</h3>
          <ul>
            <li><Link to="/about">How LostFound Works</Link></li>
            <li><Link to="/contact">Contact Us</Link></li>
          </ul>
        </div>
      </div>
      <hr />
      <p className="copyright">© 2026 Campus LostFound Portal. All Rights Reserved.</p>
    </footer>
  );
}

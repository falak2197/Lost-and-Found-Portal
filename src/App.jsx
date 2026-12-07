import { useEffect } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Link,
  useLocation,
} from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ItemProvider } from "./context/ItemContext";
import ToastNotification from "./components/ToastNotification";
import LoadingSpinner from "./components/LoadingSpinner";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";

import Home from "./pages/Home";
import About from "./pages/About";
import LostItems from "./pages/LostItems";
import FoundItems from "./pages/FoundItems";
import ReportLost from "./pages/ReportLost";
import ReportFound from "./pages/ReportFound";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Contact from "./pages/Contact";
import Loading from "./pages/Loading";
import Profile from "./pages/Profile";
import MyClaims from "./pages/MyClaims";
import ReviewClaims from "./pages/ReviewClaims";
import AdminDashboard from "./pages/AdminDashboard";

function ScrollToTopAndTitle() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);

    const titles = {
      "/": "Campus Lost & Found Portal",
      "/about": "About | Campus Lost & Found Portal",
      "/lost-items": "Lost Items | Campus Lost & Found Portal",
      "/found-items": "Found Items | Campus Lost & Found Portal",
      "/report-lost": "Report Lost Item | Campus Lost & Found Portal",
      "/report-found": "Report Found Item | Campus Lost & Found Portal",
      "/login": "College Login | Campus Lost & Found Portal",
      "/signup": "Student Sign Up | Campus Lost & Found Portal",
      "/contact": "Contact | Campus Lost & Found Portal",
      "/profile": "My Profile | Campus Lost & Found Portal",
      "/my-claims": "My Claims | Campus Lost & Found Portal",
      "/review-claims": "Review Claims | Campus Lost & Found Portal",
      "/admin": "Admin Dashboard | Campus Lost & Found Portal",
      "/loading": "Loading | Campus Lost & Found Portal",
    };

    document.title = titles[pathname] || "Campus Lost & Found Portal";
  }, [pathname]);

  return null;
}

function VerifiedStudentRoute({ children }) {
  const { authLoading, isVerifiedStudent } = useAuth();
  const location = useLocation();

  if (authLoading) {
    return <LoadingSpinner fullScreen />;
  }

  if (!isVerifiedStudent) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return children;
}

function AdminRoute({ children }) {
  const { authLoading, isVerifiedStudent, isAdmin } = useAuth();
  const location = useLocation();

  if (authLoading) {
    return <LoadingSpinner fullScreen />;
  }

  if (!isVerifiedStudent) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!isAdmin) {
    return (
      <div className="portal-page">
        <Navbar />
        <section className="portal-section">
          <div className="portal-card empty-state-box">
            <h2>Access Restricted</h2>
            <p>
              This section is restricted to authorized college staff
              administrators only.
            </p>
            <Link to="/" className="report-action-pill">
              Return to Home
            </Link>
          </div>
        </section>
        <Footer />
      </div>
    );
  }

  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <ItemProvider>
        <BrowserRouter>
          <ScrollToTopAndTitle />
          <ToastNotification />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/loading" element={<Loading />} />

            <Route
              path="/lost-items"
              element={
                <VerifiedStudentRoute>
                  <LostItems />
                </VerifiedStudentRoute>
              }
            />
            <Route
              path="/found-items"
              element={
                <VerifiedStudentRoute>
                  <FoundItems />
                </VerifiedStudentRoute>
              }
            />
            <Route
              path="/report-lost"
              element={
                <VerifiedStudentRoute>
                  <ReportLost />
                </VerifiedStudentRoute>
              }
            />
            <Route
              path="/report-found"
              element={
                <VerifiedStudentRoute>
                  <ReportFound />
                </VerifiedStudentRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <VerifiedStudentRoute>
                  <Profile />
                </VerifiedStudentRoute>
              }
            />
            <Route
              path="/my-claims"
              element={
                <VerifiedStudentRoute>
                  <MyClaims />
                </VerifiedStudentRoute>
              }
            />
            <Route
              path="/review-claims"
              element={
                <VerifiedStudentRoute>
                  <ReviewClaims />
                </VerifiedStudentRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <AdminRoute>
                  <AdminDashboard />
                </AdminRoute>
              }
            />

            {/* Legacy .html path fallbacks */}
            <Route path="/index.html" element={<Home />} />
            <Route path="/about.html" element={<About />} />
            <Route path="/login.html" element={<Login />} />
            <Route path="/signup.html" element={<Signup />} />
            <Route path="/contact.html" element={<Contact />} />
            <Route path="*" element={<Home />} />
          </Routes>
        </BrowserRouter>
      </ItemProvider>
    </AuthProvider>
  );
}

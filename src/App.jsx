import { lazy, Suspense, useEffect } from "react";
import {
  BrowserRouter,
  Routes,
  Outlet,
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

const ReportRoute = lazy(() => import("./pages/ReportRoute"));
const NotFound = lazy(() => import("./pages/NotFound"));
const About = lazy(() => import("./pages/About"));
const LostItems = lazy(() => import("./pages/LostItems"));
const FoundItems = lazy(() => import("./pages/FoundItems"));
const ReportLost = lazy(() => import("./pages/ReportLost"));
const ReportFound = lazy(() => import("./pages/ReportFound"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Login = lazy(() => import("./pages/Login"));
const Signup = lazy(() => import("./pages/Signup"));
const Contact = lazy(() => import("./pages/Contact"));
const Loading = lazy(() => import("./pages/Loading"));
const Profile = lazy(() => import("./pages/Profile"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));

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
      "/reset-password": "Reset Password | Campus Lost & Found Portal",
      "/login": "College Login | Campus Lost & Found Portal",
      "/signup": "Student Sign Up | Campus Lost & Found Portal",
      "/contact": "Contact | Campus Lost & Found Portal",
      "/profile": "My Profile | Campus Lost & Found Portal",
      "/admin": "Admin Dashboard | Campus Lost & Found Portal",
      "/loading": "Loading | Campus Lost & Found Portal",
    };

    const page = pathname.replace(/\.html$/, "").replace(/^\/index$/, "/");
    const detail = /^\/(lost|found)-items\/[^/]+(\/edit)?$/.test(page);
    document.title = titles[page] || (detail
      ? (page.endsWith("/edit") ? "Edit report" : "Report details") + " | Campus Lost & Found"
      : "Page not found | Campus Lost & Found");
  }, [pathname]);

  return null;
}

function VerifiedStudentRoute() {
  const { authLoading, isVerifiedStudent } = useAuth();
  const location = useLocation();

  if (authLoading) {
    return <LoadingSpinner fullScreen />;
  }

  if (!isVerifiedStudent) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <Outlet />;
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
        <main id="content" tabIndex={-1} className="portal-section">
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
        </main>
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
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <ScrollToTopAndTitle />
          <ToastNotification />
          <Suspense fallback={<LoadingSpinner message="Loading page..." />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/about" element={<About />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/loading" element={<Loading />} />

              <Route element={<VerifiedStudentRoute />}>
                <Route path="/lost-items" element={<LostItems />}>
                  <Route path=":itemId" element={<ReportRoute type="lost" />} />
                  <Route path=":itemId/edit" element={<ReportRoute type="lost" editing />} />
                </Route>
                <Route path="/found-items" element={<FoundItems />}>
                  <Route path=":itemId" element={<ReportRoute type="found" />} />
                  <Route path=":itemId/edit" element={<ReportRoute type="found" editing />} />
                </Route>
                <Route path="/report-lost" element={<ReportLost />} />
                <Route path="/report-found" element={<ReportFound />} />
                <Route path="/profile" element={<Profile />} />
              </Route>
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
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </ItemProvider>
    </AuthProvider>
  );
}

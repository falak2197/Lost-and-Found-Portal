import { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import FormInput from "../components/FormInput";
import SuccessMessage from "../components/SuccessMessage";
import ErrorMessage from "../components/ErrorMessage";
import { useAuth } from "../context/AuthContext";
import {
  getAllowedCollegeDomains,
  isFirebaseConfigured,
} from "../firebase/config";
import { validateLoginForm } from "../utils/validation";
import "../styles/auth.css";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    firebaseUser,
    isVerifiedStudent,
    login,
    logout,
    resendVerificationEmail,
    refreshVerificationStatus,
    resetPassword,
  } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);

  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const redirectTimerRef = useRef(null);

  const allowedDomains = getAllowedCollegeDomains();
  const domainText =
    allowedDomains.length > 0
      ? allowedDomains.map((d) => `@${d}`).join(" / ")
      : "Set VITE_COLLEGE_EMAIL_DOMAIN in .env";

  const redirectTo = location.state?.from || "/";

  useEffect(() => {
    if (isVerifiedStudent) {
      navigate(redirectTo, { replace: true });
    }
  }, [isVerifiedStudent, navigate, redirectTo]);

  useEffect(() => {
    if (firebaseUser && !firebaseUser.emailVerified) {
      setNeedsVerification(true);
      setEmail((prev) => prev || firebaseUser.email || "");
    }
  }, [firebaseUser]);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setSuccessMsg("");
    setErrorMsg("");
    if (!email.trim()) {
      setErrorMsg("Enter your college email address above first, then click Forgot Password.");
      emailRef.current?.focus();
      return;
    }
    try {
      await resetPassword(email);
      setSuccessMsg(
        `✅ Password reset email sent to ${email.trim()}. Check your college inbox.`
      );
    } catch (err) {
      setErrorMsg(err.message || "Could not send password reset email.");
    }
  };

  const handleResendVerification = async () => {
    setErrorMsg("");
    setSuccessMsg("");
    try {
      await resendVerificationEmail();
      setSuccessMsg(
        "✅ Verification email re-sent! Please check your college inbox and spam folder."
      );
    } catch (err) {
      setErrorMsg(err.message || "Unable to resend verification email.");
    }
  };

  const handleRefreshVerification = async () => {
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const verified = await refreshVerificationStatus();
      if (verified) {
        setSuccessMsg("✅ College email verified! Entering portal...");
        setNeedsVerification(false);
        redirectTimerRef.current = setTimeout(() => {
          navigate(redirectTo, { replace: true });
        }, 800);
      } else {
        setErrorMsg(
          "Your email still shows as unverified. Please click the verification link in your college inbox first."
        );
      }
    } catch (err) {
      setErrorMsg(err.message || "Unable to check verification status.");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSuccessMsg("");
    setErrorMsg("");

    const validation = validateLoginForm({ email, password });
    if (!validation.valid) {
      setErrorMsg(validation.error);
      if (validation.field === "email") emailRef.current?.focus();
      if (validation.field === "password") passwordRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const loggedProfile = await login(email.trim(), password);
      setSuccessMsg(
        `✅ Verified college login successful! Welcome, ${loggedProfile?.name || "Student"}.`
      );
      redirectTimerRef.current = setTimeout(() => {
        navigate(redirectTo, { replace: true });
      }, 900);
    } catch (err) {
      const msg = err?.message || "Invalid credentials.";
      if (msg.startsWith("EMAIL_NOT_VERIFIED:")) {
        setNeedsVerification(true);
        setErrorMsg(msg.replace("EMAIL_NOT_VERIFIED:", "").trim());
      } else {
        setErrorMsg(msg);
      }
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="container">
        <div className="login-card">
          <Link to="/" className="card-logo">
            Lost<span>Found</span>
          </Link>
          <h2>College Portal Login</h2>
          <p className="subtitle">
            Restricted to verified students &amp; staff ({domainText}).
          </p>

          {!isFirebaseConfigured && (
            <div className="error-message">
              Firebase is not configured yet. Copy <code>.env.example</code> to{" "}
              <code>.env</code> and add your Firebase Web App credentials.
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <SuccessMessage message={successMsg} />
            <ErrorMessage message={errorMsg} />

            {needsVerification && firebaseUser && (
              <div className="verification-action-box">
                <p>
                  <strong>Verification Required:</strong> Signed in as{" "}
                  <code>{firebaseUser.email}</code>, but email is not verified yet.
                </p>
                <div className="verification-btn-group">
                  <button
                    type="button"
                    className="demo-fill-btn"
                    onClick={handleResendVerification}
                  >
                    ✉️ Resend Verification Email
                  </button>
                  <button
                    type="button"
                    className="demo-fill-btn"
                    onClick={handleRefreshVerification}
                  >
                    🔄 I've Verified — Refresh Status
                  </button>
                  <button
                    type="button"
                    className="logout-btn"
                    style={{ width: "100%" }}
                    onClick={logout}
                  >
                    Sign Out / Switch Account
                  </button>
                </div>
              </div>
            )}

            <FormInput
              ref={emailRef}
              id="email"
              label="College Email Address"
              type="email"
              required
              wrapperClassName="input-box"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={`Enter your college email (${domainText})`}
            />

            <FormInput
              ref={passwordRef}
              id="password"
              label="Password"
              type="password"
              required
              wrapperClassName="input-box"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
            />

            <div className="options">
              <span className="college-domain-pill">🎓 Campus Verified Only</span>
              <a
                href="#forgot-password"
                className="forgot-password"
                onClick={handleForgotPassword}
              >
                Forgot Password?
              </a>
            </div>

            <button
              type="submit"
              className="login-submit-btn"
              disabled={submitting || !isFirebaseConfigured}
            >
              {submitting ? "Verifying & Signing in..." : "Login"}
            </button>
          </form>

          <p className="signup-link">
            New to campus portal? <Link to="/signup">Register with College Email</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

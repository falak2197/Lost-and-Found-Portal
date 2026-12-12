import { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import FormInput from "../components/FormInput";
import SuccessMessage from "../components/SuccessMessage";
import ErrorMessage from "../components/ErrorMessage";
import { useAuth } from "../context/AuthContext";
import { getAllowedCollegeDomains } from "../utils/storage";
import { validateLoginForm } from "../utils/validation";
import "../styles/auth.css";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    isVerifiedStudent,
    login,
    resetPassword,
  } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const redirectTimerRef = useRef(null);

  const allowedDomains = getAllowedCollegeDomains();
  const domainText =
    allowedDomains.length > 0
      ? allowedDomains.map((d) => `@${d}`).join(" / ")
      : "@college.edu";

  const redirectTo = location.state?.from || "/";

  useEffect(() => {
    if (isVerifiedStudent) {
      navigate(redirectTo, { replace: true });
    }
  }, [isVerifiedStudent, navigate, redirectTo]);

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
        `ℹ️ Local Demo Mode: Account found for ${email.trim()}. Password reset emails are unavailable offline; use your registered password or demo credentials (student@${allowedDomains[0] || "college.edu"} / student123).`
      );
    } catch (err) {
      setErrorMsg(err.message || "Could not verify account email.");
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
      }, 600);
    } catch (err) {
      setErrorMsg(err?.message || "Invalid credentials.");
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

          <form onSubmit={handleSubmit} noValidate>
            <SuccessMessage message={successMsg} />
            <ErrorMessage message={errorMsg} />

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
              disabled={submitting}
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

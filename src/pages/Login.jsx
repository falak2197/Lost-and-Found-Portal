import { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import FormInput from "../components/FormInput";
import ErrorMessage from "../components/ErrorMessage";
import { useAuth } from "../context/AuthContext";
import { validateLoginForm } from "../utils/validation";
import "../styles/auth.css";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    user,
    isSignedIn,
    authError,
    login,
  } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  const redirectTo = user?.role === "admin" ? "/admin" : location.state?.from || "/";

  useEffect(() => {
    if (isSignedIn) {
      navigate(redirectTo, { replace: true });
    }
  }, [isSignedIn, navigate, redirectTo]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    const validation = validateLoginForm({ email, password }, "admin@lostfound");
    if (!validation.valid) {
      setErrorMsg(validation.error);
      if (validation.field === "email") emailRef.current?.focus();
      if (validation.field === "password") passwordRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setErrorMsg(err?.message || "Invalid credentials.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <div className="container">
        <div className="login-card">
          <Link to="/" className="card-logo">
            Lost<span>Found</span>
          </Link>
          <h2>Welcome Back</h2>
          <p className="subtitle">
            Sign in to manage your reports and claims.
          </p>

          <form onSubmit={handleSubmit} noValidate>
            <ErrorMessage message={errorMsg || authError} />

            <FormInput
              ref={emailRef}
              id="email"
              autoComplete="username"
              label="Email Address"
              type="email"
              required
              wrapperClassName="input-box"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
            />

            <FormInput
              ref={passwordRef}
              id="password"
              autoComplete="current-password"
              label="Password"
              type="password"
              required
              wrapperClassName="input-box"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
            />


            <button
              type="submit"
              className="login-submit-btn"
              disabled={submitting}
            >
              {submitting ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <p className="signup-link">
            New to LostFound? <Link to="/signup">Create Account</Link>
          </p>
        </div>
      </div>
    </main>
  );
}

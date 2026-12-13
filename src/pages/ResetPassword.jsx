import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import ErrorMessage from "../components/ErrorMessage";
import LoadingSpinner from "../components/LoadingSpinner";
import "../styles/auth.css";

export default function ResetPassword() {
  const { user, authLoading, authError, changePassword } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (password !== confirm) return setError("Passwords do not match.");
    setBusy(true);
    try {
      await changePassword(password);
      navigate("/login", { replace: true, state: { passwordChanged: true } });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (authLoading) return <LoadingSpinner fullScreen />;
  return (
    <main className="auth-page">
      <div className="container">
        <div className="login-card">
          <h2>Reset Password</h2>
          {user ? (
            <form onSubmit={submit}>
              <p className="subtitle">Choose a new password for {user.email}.</p>
              <ErrorMessage message={error} />
              <div className="input-box">
                <label htmlFor="new-password">New password</label>
                <input id="new-password" type="password" autoComplete="new-password"
                  required minLength={8} value={password} onChange={e => setPassword(e.target.value)} />
              </div>
              <div className="input-box">
                <label htmlFor="confirm">Confirm password</label>
                <input id="confirm" type="password" autoComplete="new-password"
                  required minLength={8} value={confirm} onChange={e => setConfirm(e.target.value)} />
              </div>
              <button className="login-submit-btn" disabled={busy}>Update password</button>
            </form>
          ) : (
            <ErrorMessage message={authError || "Invalid or expired link. Request another reset from Login."} />
          )}
          <Link to="/login">Back to login</Link>
        </div>
      </div>
    </main>
  );
}

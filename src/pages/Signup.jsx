import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import FormInput from "../components/FormInput";
import SuccessMessage from "../components/SuccessMessage";
import ErrorMessage from "../components/ErrorMessage";
import { useAuth } from "../context/AuthContext";
import {
  getAllowedCollegeDomains,
  isFirebaseConfigured,
} from "../firebase/config";
import { validateSignupForm } from "../utils/validation";
import "../styles/auth.css";

const YEAR_OPTIONS = [
  { value: "1st Year", label: "1st Year" },
  { value: "2nd Year", label: "2nd Year" },
  { value: "3rd Year", label: "3rd Year" },
  { value: "4th Year", label: "4th Year" },
  { value: "Postgraduate", label: "Postgraduate / Masters" },
  { value: "Faculty / Staff", label: "Faculty / College Staff" },
];

export default function Signup() {
  const navigate = useNavigate();
  const { register, isVerifiedStudent } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [studentId, setStudentId] = useState("");
  const [department, setDepartment] = useState("");
  const [year, setYear] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [terms, setTerms] = useState(false);

  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fieldRefs = {
    name: useRef(null),
    email: useRef(null),
    studentId: useRef(null),
    department: useRef(null),
    year: useRef(null),
    phone: useRef(null),
    password: useRef(null),
    confirmPassword: useRef(null),
  };
  const redirectTimerRef = useRef(null);

  const allowedDomains = getAllowedCollegeDomains();
  const domainText =
    allowedDomains.length > 0
      ? allowedDomains.map((d) => `@${d}`).join(" / ")
      : "Set VITE_COLLEGE_EMAIL_DOMAIN in .env";

  useEffect(() => {
    if (isVerifiedStudent) {
      navigate("/", { replace: true });
    }
  }, [isVerifiedStudent, navigate]);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSuccessMsg("");
    setErrorMsg("");

    const validation = validateSignupForm({
      name,
      email,
      studentId,
      department,
      year,
      phone,
      password,
      confirmPassword,
      terms,
    });

    if (!validation.valid) {
      setErrorMsg(validation.error);
      fieldRefs[validation.field]?.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const result = await register({
        name,
        email,
        studentId,
        department,
        year,
        phone,
        password,
      });

      setSuccessMsg(
        `✅ Account created for ${result.email}!\n` +
          `A verification link has been sent to your college email inbox. Please verify your email before logging in.`
      );

      setName("");
      setEmail("");
      setStudentId("");
      setDepartment("");
      setYear("");
      setPhone("");
      setPassword("");
      setConfirmPassword("");
      setTerms(false);

      redirectTimerRef.current = setTimeout(() => {
        navigate("/login");
      }, 2800);
    } catch (err) {
      setErrorMsg(err.message || "Failed to register account.");
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="container">
        <div className="signup-card">
          <Link to="/" className="card-logo">
            Lost<span>Found</span>
          </Link>
          <h2>Student Registration</h2>
          <p className="subtitle">
            Register using your official college email ({domainText}).
          </p>

          {!isFirebaseConfigured && (
            <div className="error-message">
              Firebase is not configured yet. Copy <code>.env.example</code> to{" "}
              <code>.env</code> and add your Firebase credentials.
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <SuccessMessage message={successMsg} />
            <ErrorMessage message={errorMsg} />

            <FormInput
              ref={fieldRefs.name}
              id="name"
              label="Full Name"
              required
              wrapperClassName="input-box"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your full name"
            />

            <FormInput
              ref={fieldRefs.email}
              id="email"
              label="College Email ID"
              type="email"
              required
              wrapperClassName="input-box"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={`e.g., student@${allowedDomains[0] || "college.edu"}`}
            />

            <FormInput
              ref={fieldRefs.studentId}
              id="student-id"
              label="Student ID / Roll Number"
              required
              wrapperClassName="input-box"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              placeholder="e.g., 2024CS105"
            />

            <FormInput
              ref={fieldRefs.department}
              id="department"
              label="Department / Course"
              required
              wrapperClassName="input-box"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="e.g., Computer Science / BBA"
            />

            <FormInput
              ref={fieldRefs.year}
              id="year"
              label="Academic Year / Role"
              required
              type="select"
              wrapperClassName="input-box"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              options={YEAR_OPTIONS}
              defaultOptionLabel="Select Academic Year"
            />

            <FormInput
              ref={fieldRefs.phone}
              id="phone"
              label="Phone Number (Private)"
              type="tel"
              required
              wrapperClassName="input-box"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Shared only after claim approval"
            />

            <FormInput
              ref={fieldRefs.password}
              id="password"
              label="Password"
              type="password"
              required
              wrapperClassName="input-box"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a password (min. 6 characters)"
            />

            <FormInput
              ref={fieldRefs.confirmPassword}
              id="confirm-password"
              label="Confirm Password"
              type="password"
              required
              wrapperClassName="input-box"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm your password"
            />

            <div className="checkbox">
              <input
                type="checkbox"
                id="terms"
                checked={terms}
                onChange={(e) => setTerms(e.target.checked)}
                required
              />
              <label htmlFor="terms">
                I confirm that I am a student/staff member of this college and
                agree to report items truthfully.
              </label>
            </div>

            <button
              type="submit"
              className="signup-submit-btn"
              disabled={submitting || !isFirebaseConfigured}
            >
              {submitting ? "Creating & Sending Verification..." : "Create College Account"}
            </button>
          </form>

          <p className="login-link">
            Already registered? <Link to="/login">Sign In</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

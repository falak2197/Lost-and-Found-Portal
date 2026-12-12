import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import FormInput from "../components/FormInput";
import SuccessMessage from "../components/SuccessMessage";
import ErrorMessage from "../components/ErrorMessage";
import { useAuth } from "../context/AuthContext";
import { useItems } from "../context/ItemContext";
import { generateId } from "../utils/storage";
import { validateContactForm } from "../utils/validation";
import "../styles/contact.css";

export default function Contact() {
  const { user } = useAuth();
  const { saveContactMessage } = useItems();

  const [name, setName] = useState(() => (user ? user.name || "" : ""));
  const [email, setEmail] = useState(() => (user ? user.email || "" : ""));
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fieldRefs = {
    name: useRef(null),
    email: useRef(null),
    subject: useRef(null),
    message: useRef(null),
  };

  useEffect(() => {
    if (user) {
      setName((prev) => prev || user.name || "");
      setEmail((prev) => prev || user.email || "");
    }
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSuccessMsg("");
    setErrorMsg("");

    const validation = validateContactForm({ name, email, subject, message });
    if (!validation.valid) {
      setErrorMsg(validation.error);
      fieldRefs[validation.field]?.current?.focus();
      return;
    }

    const contactMessage = {
      id: generateId("msg"),
      name: name.trim(),
      email: email.trim(),
      subject: subject.trim(),
      message: message.trim(),
      userId: user?.uid || "",
      sentAt: new Date().toISOString(),
    };

    setSubmitting(true);
    try {
      const saved = await saveContactMessage(contactMessage);
      setSuccessMsg(
        `✅ Thank you, ${saved.name}! Your message has been received by the Campus Lost & Found office.`
      );
      setSubject("");
      setMessage("");
      if (!user) {
        setName("");
        setEmail("");
      }
    } catch (err) {
      setErrorMsg(
        "Failed to send message: " + (err.message || "Please try again.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="contact-page">
      <Navbar />

      <section className="contact-hero">
        <div className="contact-hero-content">
          <h1>Campus Helpdesk &amp; Contact</h1>
          <p>
            Have a question, account verification issue, or need help recovering a
            belonging on campus? Reach out to the college Lost &amp; Found staff.
          </p>
        </div>
      </section>

      <section className="contact-section">
        <div className="contact-container">
          <div className="contact-info">
            <h2>Get In Touch</h2>
            <p className="info-intro">
              If you have questions about college email verification, suspicious
              listings, or item recovery, contact the campus Lost &amp; Found desk.
            </p>
            <div className="info-card">
              <div className="info-icon">📧</div>
              <div>
                <h3>Campus Helpdesk</h3>
                <p>lostfound-support@campus</p>
              </div>
            </div>
            <div className="info-card">
              <div className="info-icon">🏛️</div>
              <div>
                <h3>Campus Office</h3>
                <p>Student Welfare &amp; Admin Block</p>
              </div>
            </div>
            <div className="info-card">
              <div className="info-icon">🔒</div>
              <div>
                <h3>Privacy First</h3>
                <p>Verified college students only</p>
              </div>
            </div>
          </div>

          <div className="contact-form-card">
            <h2>Send Us a Message</h2>
            <p className="form-subtitle">
              Fill out the form below and campus staff will review your inquiry.
            </p>

            <form onSubmit={handleSubmit} noValidate>
              <SuccessMessage message={successMsg} />
              <ErrorMessage message={errorMsg} />

              <FormInput
                ref={fieldRefs.name}
                id="name"
                label="Name"
                required
                wrapperClassName="input-box"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your name"
              />

              <FormInput
                ref={fieldRefs.email}
                id="email"
                label="Email Address"
                type="email"
                required
                wrapperClassName="input-box"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
              />

              <FormInput
                ref={fieldRefs.subject}
                id="subject"
                label="Subject"
                required
                wrapperClassName="input-box"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Enter the subject"
              />

              <FormInput
                ref={fieldRefs.message}
                id="message"
                label="Message"
                type="textarea"
                rows={6}
                required
                wrapperClassName="input-box"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write your message here..."
              />

              <button type="submit" className="send-btn" disabled={submitting}>
                {submitting ? "Sending Message..." : "Send Message"}
              </button>
            </form>
          </div>
        </div>
      </section>

      <section className="cta">
        <h2>Need to Report an Item?</h2>
        <p>
          Sign in with your verified college email to report a lost or found
          belonging securely.
        </p>
        <div className="cta-buttons">
          <Link to="/report-lost" className="primary-btn">
            Report Lost Item
          </Link>
          <Link to="/report-found" className="secondary-btn">
            Report Found Item
          </Link>
        </div>
      </section>

      <Footer />
    </div>
  );
}

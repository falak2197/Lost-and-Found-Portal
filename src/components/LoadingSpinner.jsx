import "../styles/loading.css";

export default function LoadingSpinner({
  fullScreen = false,
  message = "Loading...",
}) {
  if (fullScreen) {
    return (
      <div className="loading-page">
        <div className="main">
          <h1>Welcome</h1>
          <div className="circle" aria-label="Loading progress"></div>
          <p>Please wait while the website loads.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="inline-spinner-wrapper" role="status" aria-live="polite">
      <div className="inline-spinner"></div>
      <p>{message}</p>
    </div>
  );
}

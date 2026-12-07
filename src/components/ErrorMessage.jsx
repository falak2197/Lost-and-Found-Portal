import { forwardRef } from "react";

const ErrorMessage = forwardRef(function ErrorMessage({ message }, ref) {
  if (!message) return null;
  return (
    <div ref={ref} className="error-message" role="alert">
      {message}
    </div>
  );
});

export default ErrorMessage;

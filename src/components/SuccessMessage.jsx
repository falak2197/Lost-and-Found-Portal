import { forwardRef } from "react";

const SuccessMessage = forwardRef(function SuccessMessage({ message }, ref) {
  if (!message) return null;
  return (
    <div ref={ref} className="success-message" role="status">
      {message}
    </div>
  );
});

export default SuccessMessage;

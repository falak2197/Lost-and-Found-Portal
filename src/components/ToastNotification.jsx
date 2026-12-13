import { useToast } from "../context/ItemContext";

export default function ToastNotification() {
  const toast = useToast();

  return (
    <div
      className={`app-toast ${toast.type || "success"} ${
        toast.visible ? "show" : ""
      }`}
      role="status"
      aria-live="polite"
    >
      {toast.message}
    </div>
  );
}

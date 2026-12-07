import { useItems } from "../context/ItemContext";

export default function ToastNotification() {
  const { toast } = useItems();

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

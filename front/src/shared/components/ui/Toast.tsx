import { useEffect } from "react";
import "./Toast.css";

type Variant = "success" | "error" | "info";

type Props = {
  variant?: Variant;
  message: string;
  open?: boolean;
  onClose?: () => void;
  durationMs?: number;
};

function formatMultilineMessage(message: string) {
  const parts = message.split(". ");
  if (parts.length === 1) return message;

  return parts.flatMap((part, index) => {
    if (index === parts.length - 1) {
      return [part];
    }
    return [
      part,
      ".",
      <br key={`break-${index}`} />,
    ];
  });
}

export default function Toast({
  variant = "info",
  message,
  open = false,
  onClose,
  durationMs = 2200,
}: Props) {
  useEffect(() => {
    if (!open || !onClose) return;
    if (durationMs <= 0) return;

    const timer = window.setTimeout(() => {
      onClose();
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [open, onClose, durationMs]);

  if (!open) return null;

  return (
    <div className={`app-toast app-toast--${variant}`} role="status">
      <p className="app-toast__message">{formatMultilineMessage(message)}</p>
    </div>
  );
}

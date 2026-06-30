import Button from "./Button";
import "./ConfirmDialog.css";

export type ConfirmDialogProps = {
  open: boolean;
  title: string;
  message: string;
  subline?: string;
  offsetY?: number;
  showCancel?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: "primary" | "secondary" | "danger" | "ghost";
};

export default function ConfirmDialog({
  open,
  title,
  message,
  subline,
  offsetY = 0,
  showCancel = true,
  onCancel,
  onConfirm,
  confirmLabel = "확인",
  cancelLabel = "취소",
  confirmVariant = "secondary",
}: ConfirmDialogProps) {
  if (!open) return null;

  const formatMultilineMessage = (value: string) => {
    const parts = value.split(". ");
    if (parts.length === 1) return value;
    return parts.flatMap((part, index) => {
      if (index === parts.length - 1) {
        return [part];
      }
      return [part, ".", <br key={`cd-break-${index}`} />];
    });
  };

  return (
    <div
      className="app-confirm-dialog__backdrop"
      onClick={onCancel}
      role="presentation"
    >
      <div
        className="app-confirm-dialog__box"
        role="dialog"
        aria-modal="true"
        style={offsetY ? { transform: `translateY(${offsetY}px)` } : undefined}
        onClick={(event) => event.stopPropagation()}
      >
        <p className="app-confirm-dialog__title">{title}</p>
        <p className="app-confirm-dialog__message">{formatMultilineMessage(message)}</p>
        {subline ? <p className="app-confirm-dialog__subline">{formatMultilineMessage(subline)}</p> : null}
        <div className="app-confirm-dialog__actions">
          {showCancel ? (
            <Button size="sm" variant="ghost" onClick={onCancel}>
              {cancelLabel}
            </Button>
          ) : null}
          <Button size="sm" variant={confirmVariant} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

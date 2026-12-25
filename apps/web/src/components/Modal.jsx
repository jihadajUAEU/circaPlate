"use client";
import {Button} from "./ui/button";
import {useEffect, useId, useRef, useState} from "react";
import {X} from "lucide-react";

/**
 * Native top-layer modal <dialog> following Modern Web Guidance:
 * - Opened via showModal() (no role="dialog" or aria-modal needed)
 * - closedby="any" with pointerdown/pointerup fallback when closedBy is unsupported
 * - Resets dialog.returnValue on close
 */
export function Modal({open, onClose, title, children, maxWidth = 520}) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const handleClose = () => {
      dialog.returnValue = "";
      onClose?.();
    };
    dialog.addEventListener("close", handleClose);

    // Fallback light-dismiss when <dialog closedby> is unsupported (e.g. Safari)
    let cleanupFallback = null;
    if (typeof HTMLDialogElement !== "undefined" && !("closedBy" in HTMLDialogElement.prototype)) {
      const outside = (e) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      const onDown = (e) => { pressedOutside = outside(e); };
      const onUp = (e) => { if (pressedOutside && outside(e)) dialog.close(); };
      dialog.addEventListener("pointerdown", onDown);
      dialog.addEventListener("pointerup", onUp);
      cleanupFallback = () => {
        dialog.removeEventListener("pointerdown", onDown);
        dialog.removeEventListener("pointerup", onUp);
      };
    }

    return () => {
      dialog.removeEventListener("close", handleClose);
      cleanupFallback?.();
    };
  }, [onClose]);

  return (
    <dialog
      ref={ref}
      className="modal-dialog"
      style={{maxWidth}}
      aria-labelledby={titleId}
      {...{closedby: "any"}}
    >
      <div className="modal-head">
        <h2 id={titleId} className="modal-title">{title}</h2>
        <Button type="button" className="icon-btn" aria-label="Close" onClick={() => ref.current?.close()}>
          <X size={18}/>
        </Button>
      </div>
      <div className="modal-body">{children}</div>
    </dialog>
  );
}

export function PromptDialog({
  open,
  onClose,
  onSubmit,
  title,
  description,
  label,
  reasons, reasonLabel, reasonPlaceholder,
  placeholder = "",
  defaultValue = "",
  type = "text",
  step,
  min,
  submitLabel = "Confirm",
  cancelLabel = "Cancel",
  required = true,
}) {
  const [val, setVal] = useState(defaultValue);
  const inputId = useId();
  useEffect(() => {
    if (open) setVal(defaultValue ?? "");
  }, [open, defaultValue]);

  function handleSubmit(e) {
    e.preventDefault();
    const cleaned = typeof val === "string" ? val.trim() : val;
    if (required && (cleaned === "" || cleaned === null || cleaned === undefined)) return;
    onSubmit(cleaned, e.currentTarget.elements.reason?.value);
    onClose();
  }

  return (
    <Modal open={open} onClose={onClose} title={title}>
      <form onSubmit={handleSubmit}>
        {description && <div className="modal-desc">{description}</div>}
        {reasons && <label>{reasonLabel}
          <select name="reason" required defaultValue="">
            <option value="" disabled>{reasonPlaceholder}</option>
            {reasons.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
          </select>
        </label>}
        <label htmlFor={inputId}>{label}</label>
        <input
          id={inputId}
          type={type}
          step={step}
          min={min}
          required={required}
          placeholder={placeholder}
          value={val}
          autoFocus
          onChange={(e) => setVal(e.target.value)}
        />
        <div className="modal-actions">
          <Button type="button" onClick={onClose}>{cancelLabel}</Button>
          <Button type="submit" className="button">{submitLabel}</Button>
        </div>
      </form>
    </Modal>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  danger = false,
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="modal-desc">{message}</p>
      <div className="modal-actions">
        <Button type="button" autoFocus onClick={onClose}>{cancelLabel}</Button>
        <Button
          type="button"
          className={danger ? "button danger" : "button"}
          onClick={() => { onConfirm(); onClose(); }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

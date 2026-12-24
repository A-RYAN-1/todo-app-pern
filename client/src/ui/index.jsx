import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import Icon from "../components/Icon";

// Shared primitives: every screen builds from these, so colour, size and focus rules live in one place.
const BUTTON_BASE =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50";
const BUTTON_TONES = {
  primary: "bg-accent text-accent-ink hover:opacity-90",
  quiet: "text-ink hover:bg-sunken",
  outline: "border border-line text-ink hover:bg-sunken",
  danger: "text-danger hover:bg-sunken",
};

export const Button = ({ tone = "primary", className = "", type = "button", ...props }) => (
  <button type={type} className={`${BUTTON_BASE} ${BUTTON_TONES[tone]} ${className}`} {...props} />
);

export const IconButton = ({ icon, label, tone = "quiet", className = "", ...props }) => (
  <Button
    tone={tone}
    aria-label={label}
    title={label}
    className={`w-11 px-0 ${className}`}
    {...props}
  >
    <Icon name={icon} className="h-5 w-5" />
  </Button>
);

const CHIP_TONES = {
  neutral: "bg-sunken text-muted",
  danger: "bg-danger/10 text-danger",
  warn: "bg-warn/10 text-warn",
  ok: "bg-ok/10 text-ok",
  info: "bg-info/10 text-info",
};

export const Chip = ({ tone = "neutral", children, ...props }) => (
  <span
    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${CHIP_TONES[tone]}`}
    {...props}
  >
    {children}
  </span>
);

export const inputClass =
  "min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink placeholder:text-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent";

export const Skeleton = ({ className = "" }) => (
  <div aria-hidden="true" className={`anim-shimmer rounded-xl bg-sunken ${className}`} />
);

export const EmptyState = ({ icon, title, children }) => (
  <div className="rounded-2xl border border-dashed border-line px-6 py-12 text-center">
    <Icon name={icon} className="mx-auto mb-3 h-8 w-8 text-muted" />
    <p className="font-semibold">{title}</p>
    {children && <p className="mt-1 text-sm text-muted">{children}</p>}
  </div>
);

export const ErrorState = ({ message, onRetry }) => (
  <div
    role="alert"
    className="rounded-2xl border border-danger/40 bg-danger/10 px-6 py-8 text-center"
  >
    <p className="font-semibold text-danger">{message}</p>
    {onRetry && (
      <Button tone="outline" className="mt-4" onClick={onRetry}>
        Try again
      </Button>
    )}
  </div>
);

// A panel that slides up from the bottom on a phone and in from the right on a wide screen.
export const Sheet = ({ title, onClose, children }) => {
  const panel = useRef(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  // Once per opening: running again on a re-render would take the focus out of the field being typed in.
  useEffect(() => {
    const previous = document.activeElement;
    panel.current?.focus();
    const onKey = (e) => e.key === "Escape" && close.current();
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, []);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center md:items-stretch md:justify-end">
      <div className="absolute inset-0 bg-ink/40" onClick={onClose} aria-hidden="true" />
      <section
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="anim-sheet relative max-h-[88vh] w-full overflow-y-auto rounded-t-2xl bg-surface p-5 shadow-xl md:max-h-none md:w-[26rem] md:rounded-l-2xl md:rounded-tr-none"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <IconButton icon="close" label={`Close ${title}`} onClick={onClose} />
        </div>
        {children}
      </section>
    </div>
  );
};

const ToastContext = createContext(() => {});
export const useToast = () => useContext(ToastContext);

// Short messages that fade after a few seconds, for results that need no decision (a failed save).
export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((message) => {
    const id = Math.random();
    setToasts((list) => [...list, { id, message }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 5000);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div
        aria-live="polite"
        className="fixed inset-x-4 bottom-20 z-50 flex flex-col items-center gap-2 md:bottom-6"
      >
        {toasts.map((t) => (
          <p
            key={t.id}
            className="rounded-xl bg-ink px-4 py-3 text-sm font-medium text-bg shadow-lg"
          >
            {t.message}
          </p>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

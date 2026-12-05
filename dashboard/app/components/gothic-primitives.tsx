"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useId } from "react";
import { useGothicEffects } from "./gothic-motion-shell.tsx";
import { GothicCrest, OrchidDivider } from "./gothic-ornaments.tsx";

export const GOTHIC_EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Staggered text entrance driven by pure CSS keyframes in globals.css so SSR
 * never emits inline style="" attributes that violate strict nonce CSP.
 */
export function RevealText({
  text,
  as = "span",
  className = "",
}: {
  text: string;
  as?: "h1" | "h2" | "h3" | "p" | "span";
  className?: string;
}) {
  const seen = new Map<string, number>();
  const words = text.split(" ").map((word) => {
    const count = (seen.get(word) ?? 0) + 1;
    seen.set(word, count);
    return { word, key: `${word}#${count}` };
  });
  const Tag = as;
  return (
    <Tag className={`reveal-text ${className}`.trim()}>
      {words.map((item, position) => (
        <span key={item.key} className="reveal-word-mask">
          <span className={`reveal-word reveal-step-${Math.min(position, 7)}`}>
            {item.word}
            {position < words.length - 1 ? "\u00A0" : ""}
          </span>
        </span>
      ))}
    </Tag>
  );
}

export function AnimatedNotice({
  idKey,
  role,
  className,
  children,
}: {
  idKey: string;
  role: "alert" | "status";
  className: string;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.p
        key={idKey}
        role={role}
        className={`gothic-enter ${className}`.trim()}
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={{ duration: 0.2, ease: GOTHIC_EASE }}
      >
        {children}
      </motion.p>
    </AnimatePresence>
  );
}

export function AnimatedDisclosure({
  open,
  children,
  className = "",
}: {
  open: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          className={className}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22, ease: GOTHIC_EASE }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function AnimatedWindow({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          className="gothic-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="gothic-modal panel"
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.24, ease: GOTHIC_EASE }}
          >
            <div className="gothic-modal-header">
              <h2 id={titleId}>{title}</h2>
              <button
                type="button"
                className="refresh gothic-close-btn"
                onClick={onClose}
                aria-label={`Close ${title}`}
              >
                Esc
              </button>
            </div>
            <OrchidDivider className="orchid-divider modal-divider" />
            <div className="gothic-modal-body">{children}</div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function GothicDiagnosticsModal({
  currentView,
  tenantName,
}: {
  currentView: string;
  tenantName: string;
}) {
  const {
    consoleOpen,
    setConsoleOpen,
    cursorEnabled,
    setCursorEnabled,
    smoothScrollEnabled,
    setSmoothScrollEnabled,
    reducedMotion,
  } = useGothicEffects();

  return (
    <AnimatedWindow
      open={consoleOpen}
      onClose={() => setConsoleOpen(false)}
      title="Console & motion settings"
    >
      <div className="console-crest-row">
        <GothicCrest className="gothic-crest compact" />
      </div>
      <dl className="console-grid">
        <div>
          <dt>Current view</dt>
          <dd>{currentView}</dd>
        </div>
        <div>
          <dt>Tenant scope</dt>
          <dd>{tenantName || "Not signed in"}</dd>
        </div>
        <div>
          <dt>Response headers</dt>
          <dd>Nonce CSP, X-Frame DENY, no-store</dd>
        </div>
        <div>
          <dt>Session boundary</dt>
          <dd>HttpOnly cookies, same-origin CSRF</dd>
        </div>
      </dl>
      <div className="console-controls">
        <label className="console-toggle">
          <input
            type="checkbox"
            checked={smoothScrollEnabled}
            disabled={reducedMotion}
            onChange={(event) => setSmoothScrollEnabled(event.target.checked)}
          />
          <span>
            <strong>Lenis smooth scroll</strong>
            <small>Wheel inertia smoothing</small>
          </span>
        </label>
        <label className="console-toggle">
          <input
            type="checkbox"
            checked={cursorEnabled}
            disabled={reducedMotion}
            onChange={(event) => setCursorEnabled(event.target.checked)}
          />
          <span>
            <strong>Gothic cursor trail</strong>
            <small>Canvas reticle for desktop pointers</small>
          </span>
        </label>
      </div>
      {reducedMotion && (
        <p className="notice" role="status">
          Reduced motion is active in system settings; Lenis scroll and cursor
          trail stay paused.
        </p>
      )}
    </AnimatedWindow>
  );
}

export function GothicButton({
  className = "refresh",
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className={`gothic-btn ${className}`.trim()} {...props}>
      {children}
    </button>
  );
}

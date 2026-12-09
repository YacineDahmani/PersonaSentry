import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { XMarkIcon } from '@heroicons/react/24/outline';

const ToastContext = createContext(null);

function ToastCard({ toast, onDismiss, onPause, onResume }) {
  const isError = toast.type === 'ERROR';
  const borderClass = isError
    ? 'border-l-4 border-l-tertiary border-tertiary/40'
    : toast.type === 'SUCCESS'
      ? 'border-l-4 border-l-secondary border-secondary/40'
      : 'border-l-4 border-l-primary border-primary/40';

  const typeLabelClass = isError
    ? 'text-tertiary'
    : toast.type === 'SUCCESS'
      ? 'text-secondary'
      : 'text-primary';

  return (
    <div
      className={`retro-toast-panel ${borderClass} ${toast.exiting ? 'retro-toast-panel-exit' : 'retro-toast-panel-enter'}`}
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      onMouseEnter={() => onPause(toast.id)}
      onMouseLeave={() => onResume(toast.id)}
      onFocus={() => onPause(toast.id)}
      onBlur={() => onResume(toast.id)}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className={`text-xs font-bold tracking-wider ${typeLabelClass}`}>{toast.type}</div>
          <div className="text-sm text-foreground font-semibold mt-0.5">{toast.title}</div>
          {toast.description && (
            <div className="text-xs text-muted mt-1 leading-relaxed normal-case font-body">
              {toast.description}
            </div>
          )}
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                toast.action.onClick();
                onDismiss(toast.id);
              }}
              className="mt-2 inline-flex items-center px-2.5 py-1 text-xs font-mono uppercase tracking-wider border border-primary/60 text-primary hover:bg-primary hover:text-on-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {toast.action.label}
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => onDismiss(toast.id)}
          className="text-muted hover:text-foreground transition-colors p-1 -m-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label="Dismiss notification"
        >
          <XMarkIcon className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  const clearTimer = useCallback((id) => {
    const entry = timersRef.current.get(id);
    if (entry?.timeoutId) {
      clearTimeout(entry.timeoutId);
    }
    timersRef.current.delete(id);
  }, []);

  const dismiss = useCallback(
    (id) => {
      clearTimer(id);
      setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, exiting: true } : t)));
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 200);
    },
    [clearTimer]
  );

  const scheduleDismiss = useCallback(
    (id, remaining) => {
      clearTimer(id);
      const startedAt = Date.now();
      const timeoutId = setTimeout(() => dismiss(id), remaining);
      timersRef.current.set(id, { timeoutId, remaining, startedAt });
    },
    [clearTimer, dismiss]
  );

  const pauseToast = useCallback((id) => {
    const entry = timersRef.current.get(id);
    if (!entry) return;
    clearTimeout(entry.timeoutId);
    const elapsed = Date.now() - entry.startedAt;
    const remaining = Math.max(1000, entry.remaining - elapsed);
    timersRef.current.set(id, { timeoutId: null, remaining, startedAt: entry.startedAt });
  }, []);

  const resumeToast = useCallback(
    (id) => {
      const entry = timersRef.current.get(id);
      if (!entry || entry.timeoutId) return;
      scheduleDismiss(id, entry.remaining);
    },
    [scheduleDismiss]
  );

  const push = useCallback(
    (type, title, description = '', options = {}) => {
      const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      const defaultDuration = type === 'ERROR' || options.action ? 6500 : 4000;
      const duration = typeof options === 'number' ? options : options.duration ?? defaultDuration;
      const action = typeof options === 'object' ? options.action : undefined;

      const nextToast = { id, type, title, description, action, exiting: false };
      setToasts((prev) => [nextToast, ...prev].slice(0, 4));
      scheduleDismiss(id, duration);
    },
    [scheduleDismiss]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((entry) => {
        if (entry?.timeoutId) clearTimeout(entry.timeoutId);
      });
      timers.clear();
    };
  }, []);

  const value = useMemo(
    () => ({
      success: (title, description, options) => push('SUCCESS', title, description, options),
      error: (title, description, options) => push('ERROR', title, description, options),
      info: (title, description, options) => push('INFO', title, description, options),
      dismiss,
    }),
    [push, dismiss]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed top-20 right-4 z-[70] flex justify-end sm:right-6">
        <div className="w-[min(92vw,26rem)] space-y-2.5 pointer-events-auto">
          {toasts.map((toast) => (
            <ToastCard
              key={toast.id}
              toast={toast}
              onDismiss={dismiss}
              onPause={pauseToast}
              onResume={resumeToast}
            />
          ))}
        </div>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return context;
}

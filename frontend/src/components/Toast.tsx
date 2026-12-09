/* eslint-disable react-refresh/only-export-components */
import { useEffect, useState } from 'react';

export type ToastKind = 'error' | 'success' | 'info';

export type Toast = {
  id: number;
  kind: ToastKind;
  message: string;
};

type Listener = (t: Toast) => void;

const listeners = new Set<Listener>();
let nextId = 1;

export const toast = {
  error: (message: string) => emit('error', message),
  success: (message: string) => emit('success', message),
  info: (message: string) => emit('info', message),
};

function emit(kind: ToastKind, message: string) {
  const t: Toast = { id: nextId++, kind, message };
  listeners.forEach((l) => l(t));
}

const KIND_STYLES: Record<ToastKind, string> = {
  error: 'bg-red-600 text-white',
  success: 'bg-green-600 text-white',
  info: 'bg-fg text-canvas',
};

const AUTO_DISMISS_MS = 5000;

export function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    const listener: Listener = (t) => {
      setToasts((prev) => [...prev, t]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((x) => x.id !== t.id));
      }, AUTO_DISMISS_MS);
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-9999 flex flex-col gap-2 max-w-sm pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="alert"
          className={`pointer-events-auto rounded-lg shadow-lg px-4 py-3 text-sm flex items-start gap-3 ${KIND_STYLES[t.kind]}`}
        >
          <span className="flex-1">{t.message}</span>
          <button
            onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
            className="opacity-70 hover:opacity-100 font-bold"
            aria-label="Chiudi"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}

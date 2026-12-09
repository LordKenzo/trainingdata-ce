import { useState, useRef, useEffect } from 'react';
import { HelpCircle } from 'lucide-react';

interface Props {
  text: string;
}

export default function InfoTooltip({ text }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  return (
    <div ref={ref} className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="text-fg-muted hover:text-fg-muted transition-colors"
        aria-label="Informazioni"
      >
        <HelpCircle size={14} />
      </button>
      {open && (
        <div className="absolute z-50 left-5 top-0 w-64 bg-fg text-canvas text-xs rounded-lg px-3 py-2 shadow-lg leading-relaxed">
          {text}
          <div className="absolute -left-1.5 top-2 w-2.5 h-2.5 bg-fg rotate-45" />
        </div>
      )}
    </div>
  );
}

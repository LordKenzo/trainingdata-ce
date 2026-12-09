/**
 * Primitive UI condivise del sistema visivo TrainingData (restyling).
 * Colori solo dai token (src/index.css, blocco @theme): niente gray/slate/indigo
 * scritti a mano, così il tema scuro funziona da solo. Le pagine migrate usano queste.
 */
import { useEffect, useRef, type ButtonHTMLAttributes, type CSSProperties, type HTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

// ── Button ──────────────────────────────────────────────────────────────────

type ButtonVariant = 'primary' | 'secondary' | 'accent' | 'ghost' | 'danger' | 'link';
type ButtonSize = 'sm' | 'md';

const BUTTON_VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary hover:bg-primary-strong',
  secondary: 'bg-surface text-fg ring-1 ring-inset ring-line hover:bg-surface-2',
  accent: 'bg-accent text-on-accent hover:brightness-95',
  ghost: 'text-fg-muted hover:bg-surface-2 hover:text-fg',
  danger: 'text-bad ring-1 ring-inset ring-line hover:bg-bad-bg',
  link: 'text-link hover:underline px-0! min-h-0!',
};
const BUTTON_SIZE: Record<ButtonSize, string> = {
  sm: 'min-h-8 rounded-[10px]! px-3 py-1 text-xs gap-1',
  md: 'min-h-10 px-4 py-2 text-sm gap-1.5',
};

export function Button({ variant = 'primary', size = 'md', className, type = 'button', ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex items-center justify-center rounded-xl font-semibold transition-colors',
        'focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
        'disabled:cursor-not-allowed disabled:opacity-50',
        BUTTON_SIZE[size], BUTTON_VARIANT[variant], className,
      )}
      {...props}
    />
  );
}

// ── Card ────────────────────────────────────────────────────────────────────

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('rounded-[20px] bg-surface ring-1 ring-line', className)} {...props} />;
}

// ── Campi ───────────────────────────────────────────────────────────────────

const CONTROL = 'w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-muted/60 '
  + 'focus:border-focus focus:outline-hidden focus:ring-1 focus:ring-focus disabled:cursor-not-allowed disabled:opacity-60';

export function Field({ label, hint, error, children, className }: { label: ReactNode; hint?: ReactNode; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1.5 block text-sm font-semibold text-fg">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-fg-muted">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-bad">{error}</span>}
    </label>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cx(CONTROL, className)} {...props} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cx(CONTROL, className)} {...props} />;
}

export function TextArea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cx(CONTROL, 'resize-none', className)} {...props} />;
}

// ── Badge ───────────────────────────────────────────────────────────────────

type Tone = 'neutral' | 'good' | 'warn' | 'bad' | 'accent';
const BADGE_TONE: Record<Tone, string> = {
  neutral: 'bg-surface-2 text-fg-muted',
  good: 'bg-good-bg text-good',
  warn: 'bg-warn-bg text-warn',
  bad: 'bg-bad-bg text-bad',
  accent: 'bg-accent text-on-accent',
};

export function Badge({ tone = 'neutral', className, children, title }: { tone?: Tone; className?: string; children: ReactNode; title?: string }) {
  return (
    <span title={title} className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold tracking-wide whitespace-nowrap', BADGE_TONE[tone], className)}>
      {children}
    </span>
  );
}

/** Chip colorata per fase/mesociclo: sfondo e testo derivati dal colore (vedi .phase-tint). */
export function PhaseChip({ color, className, children, title }: { color: string; className?: string; children: ReactNode; title?: string }) {
  return (
    <span title={title} className={cx('phase-tint inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold', className)}
      style={{ '--ph': color } as CSSProperties}>
      {children}
    </span>
  );
}

// ── Segmented (scelta tra poche opzioni) ───────────────────────────────────

export function Segmented<T extends string>({ value, options, onChange, label }: {
  value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; label: string;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-full bg-surface-2 p-0.5 text-xs">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={cx('rounded-full px-3 py-1 font-semibold transition-colors',
            value === o.value ? 'bg-ink text-on-ink dark:bg-accent dark:text-on-accent' : 'text-fg-muted hover:text-fg')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ── Stat (riquadro numerico) ────────────────────────────────────────────────

export function Stat({ label, value, sub, children }: { label: ReactNode; value: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="min-w-0 rounded-2xl bg-surface-2 px-4 py-3.5">
      <div className="eyebrow text-fg-muted">{label}</div>
      <div className="font-display truncate text-2xl leading-tight text-fg">{value}</div>
      {sub && <div className="truncate text-xs text-fg-muted">{sub}</div>}
      {children}
    </div>
  );
}

// ── Dialog ──────────────────────────────────────────────────────────────────

/**
 * Finestra modale (in basso su mobile, al centro su desktop). Esc o clic sul fondo
 * chiudono; il focus entra nella finestra all'apertura.
 */
export function Dialog({ title, description, onClose, footer, size = 'md', children }: {
  title: ReactNode; description?: ReactNode; onClose: () => void; footer?: ReactNode; size?: 'md' | 'lg' | 'xl'; children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    panel.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const width = { md: 'max-w-lg', lg: 'max-w-3xl', xl: 'max-w-5xl' }[size];
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true"
        className={cx('flex max-h-[94vh] w-full flex-col rounded-t-[20px] bg-surface text-fg shadow-panel ring-1 ring-line outline-hidden sm:rounded-[20px]', width)}>
        <div className="flex items-start justify-between gap-3 border-b border-line p-5">
          <div className="min-w-0">
            <h2 className="font-display text-2xl leading-tight">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-fg-muted">{description}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Chiudi"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-fg hover:bg-line">
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line p-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

// ── Banner di stato ─────────────────────────────────────────────────────────

export function Notice({ tone = 'neutral', children, className }: { tone?: Exclude<Tone, 'accent'>; children: ReactNode; className?: string }) {
  return <div className={cx('rounded-xl px-3.5 py-2.5 text-sm', BADGE_TONE[tone], tone === 'neutral' && 'text-fg', className)}>{children}</div>;
}

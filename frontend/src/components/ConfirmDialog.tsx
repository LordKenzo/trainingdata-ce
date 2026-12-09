import { useTranslation } from 'react-i18next';
import type { ConfirmOptions } from '../hooks/useConfirm';

interface Props extends ConfirmOptions {
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({
  title,
  message,
  confirmLabel,
  cancelLabel,
  danger = false,
  onConfirm,
  onCancel,
}: Props) {
  const { t } = useTranslation();
  const resolvedConfirm = confirmLabel ?? t('common.confirm');
  const resolvedCancel = cancelLabel ?? t('common.cancel');
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      role="dialog"
      aria-modal="true"
      onClick={(e) => { if (e.target === e.currentTarget) onCancel(); }}
    >
      <div className="bg-surface rounded-xl shadow-xl max-w-sm w-full p-5">
        <h2 className="text-base font-semibold mb-1">{title}</h2>
        {message && (
          <p className="text-sm text-fg-muted mb-4">{message}</p>
        )}
        <div className="flex justify-end gap-2 mt-4">
          <button type="button" onClick={onCancel} className="btn-ghost">
            {resolvedCancel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={danger ? 'btn-danger' : 'btn-primary'}
          >
            {resolvedConfirm}
          </button>
        </div>
      </div>
    </div>
  );
}

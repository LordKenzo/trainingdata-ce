import { useTranslation } from 'react-i18next';
import { Timer } from 'lucide-react';
import { BLOCK_DEFAULTS, BLOCK_FORMATS, blockSummary, type BlockFormat, type BlockParams } from '../lib/blockFormat';

/** Campi del formato nel gruppo dei form seduta. */
export interface BlockFields {
  format: BlockFormat;
  rounds: number;
  intervalSec: number | null;
  durationSec: number | null;
  workSec: number | null;
  restSec: number | null;
}

export const STANDARD_BLOCK: Omit<BlockFields, 'rounds'> = { format: 'standard', intervalSec: null, durationSec: null, workSec: null, restSec: null };

/** Campi del formato da un gruppo salvato. */
export const blockFieldsFrom = (g: Partial<BlockFields>): Omit<BlockFields, 'rounds'> => ({
  format: g.format ?? 'standard',
  intervalSec: g.intervalSec ?? null,
  durationSec: g.durationSec ?? null,
  workSec: g.workSec ?? null,
  restSec: g.restSec ?? null,
});

/** Parte del payload API del gruppo. */
export const blockPayload = (g: BlockFields) => ({
  format: g.format,
  interval_sec: g.intervalSec,
  duration_sec: g.durationSec,
  work_sec: g.workSec,
  rest_sec: g.restSec,
});

const num = (v: string) => (v.trim() === '' ? null : Number(v.replace(',', '.')));

/** Scelta del formato del blocco (EMOM, AMRAP…) e dei suoi parametri. */
export default function BlockFormatEditor({ value, onChange }: {
  value: BlockFields;
  onChange: (patch: Partial<BlockFields>) => void;
}) {
  const { t } = useTranslation();
  const f = value.format;
  const pick = (format: BlockFormat) => onChange({ ...STANDARD_BLOCK, ...BLOCK_DEFAULTS[format], format, rounds: BLOCK_DEFAULTS[format].rounds ?? (format === 'standard' ? value.rounds : 1) });
  const input = 'input w-20 py-1 text-sm';
  const minutes = (sec: number | null) => (sec == null ? '' : String(Math.round((sec / 60) * 10) / 10));
  const fromMinutes = (v: string) => { const n = num(v); return n == null || Number.isNaN(n) ? null : Math.round(n * 60); };
  const secs = (v: string) => { const n = num(v); return n == null || Number.isNaN(n) ? null : Math.round(n); };

  return (
    <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line pb-3 text-xs text-fg-muted">
      <label className="flex items-center gap-1.5">
        <Timer size={14} />
        <span>{t('block.format')}</span>
        <select className="input py-1 text-sm" value={f} onChange={(e) => pick(e.target.value as BlockFormat)} aria-label={t('block.format')}>
          {BLOCK_FORMATS.map((x) => <option key={x} value={x}>{t(`block.format_${x}`)}</option>)}
        </select>
      </label>

      {f === 'emom' && (
        <>
          <label className="flex items-center gap-1">{t('block.every_sec')}
            <input type="number" min={10} step={5} className={input} value={value.intervalSec ?? ''} onChange={(e) => onChange({ intervalSec: secs(e.target.value) })} />
          </label>
          <label className="flex items-center gap-1">{t('block.total_min')}
            <input type="number" min={1} step={1} className={input} value={minutes(value.durationSec)} onChange={(e) => onChange({ durationSec: fromMinutes(e.target.value) })} />
          </label>
        </>
      )}
      {f === 'amrap' && (
        <label className="flex items-center gap-1">{t('block.total_min')}
          <input type="number" min={1} step={1} className={input} value={minutes(value.durationSec)} onChange={(e) => onChange({ durationSec: fromMinutes(e.target.value) })} />
        </label>
      )}
      {(f === 'tabata' || f === 'intervals') && (
        <>
          <label className="flex items-center gap-1">{t('block.work_sec')}
            <input type="number" min={5} className={input} value={value.workSec ?? ''} onChange={(e) => onChange({ workSec: secs(e.target.value) })} />
          </label>
          <label className="flex items-center gap-1">{t('block.rest_sec')}
            <input type="number" min={0} className={input} value={value.restSec ?? ''} onChange={(e) => onChange({ restSec: secs(e.target.value) })} />
          </label>
          <label className="flex items-center gap-1">{t('block.rounds')}
            <input type="number" min={1} className={input} value={value.rounds} onChange={(e) => onChange({ rounds: Math.max(1, secs(e.target.value) ?? 1) })} />
          </label>
        </>
      )}
      {f === 'for_time' && (
        <>
          <label className="flex items-center gap-1">{t('block.rounds')}
            <input type="number" min={1} className={input} value={value.rounds} onChange={(e) => onChange({ rounds: Math.max(1, secs(e.target.value) ?? 1) })} />
          </label>
          <label className="flex items-center gap-1">{t('block.cap_min')}
            <input type="number" min={1} className={input} value={minutes(value.durationSec)} onChange={(e) => onChange({ durationSec: fromMinutes(e.target.value) })} />
          </label>
        </>
      )}

      {f !== 'standard' && (
        <span className="ml-auto rounded-full bg-accent/15 px-2.5 py-1 font-semibold text-link">
          {blockSummary(value as BlockParams, t)}
        </span>
      )}
      {f !== 'standard' && <p className="w-full text-[11px]">{t(`block.hint_${f}`)}</p>}
    </div>
  );
}

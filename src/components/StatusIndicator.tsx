import type { ConnectionState } from '../constants/lui';

interface StatusIndicatorProps {
  state: ConnectionState;
  compact?: boolean;
}

const STATUS_META: Record<
  ConnectionState,
  { label: string; dotClass: string; textClass: string }
> = {
  connected: {
    label: 'KI verbunden',
    dotClass: 'bg-emerald-500',
    textClass: 'text-emerald-700 dark:text-emerald-400',
  },
  connecting: {
    label: 'Verbindung wird hergestellt',
    dotClass: 'bg-amber-500',
    textClass: 'text-amber-700 dark:text-amber-400',
  },
  disconnected: {
    label: 'Server aktuell offline',
    dotClass: 'bg-red-500',
    textClass: 'text-red-700 dark:text-red-400',
  },
};

export function StatusIndicator({ state, compact = false }: StatusIndicatorProps) {
  const meta = STATUS_META[state];

  return (
    <span
      className="inline-flex items-center gap-2 text-xs font-medium whitespace-nowrap shrink-0"
      role="status"
      aria-live="polite"
    >
      <span
        className={`h-2 w-2 rounded-full shrink-0 ${meta.dotClass}`}
        aria-hidden="true"
      />
      <span className={compact ? 'text-slate-700 dark:text-slate-200' : meta.textClass}>
        {meta.label}
      </span>
    </span>
  );
}

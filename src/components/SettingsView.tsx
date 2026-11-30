import { useState } from 'react';
import {
  Check,
  Moon,
  RefreshCw,
  RotateCcw,
  Sun,
} from 'lucide-react';
import {
  DEFAULT_SYSTEM_PROMPT,
  type ConnectionStatusInfo,
  type ThemeMode,
} from '../constants/lui';
import { StatusIndicator } from './StatusIndicator';

interface SettingsViewProps {
  connection: ConnectionStatusInfo;
  systemPrompt: string;
  onSaveSystemPrompt: (prompt: string) => void;
  theme: ThemeMode;
  onSetTheme: (theme: ThemeMode) => void;
  isCheckingStatus: boolean;
  onRefreshStatus: () => void;
  onBackToChat: () => void;
}

export function SettingsView({
  connection,
  systemPrompt,
  onSaveSystemPrompt,
  theme,
  onSetTheme,
  isCheckingStatus,
  onRefreshStatus,
  onBackToChat,
}: SettingsViewProps) {
  const [draftPrompt, setDraftPrompt] = useState(systemPrompt);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSavePrompt = () => {
    const cleaned = draftPrompt.trim() || DEFAULT_SYSTEM_PROMPT;
    setDraftPrompt(cleaned);
    onSaveSystemPrompt(cleaned);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleResetPrompt = () => {
    setDraftPrompt(DEFAULT_SYSTEM_PROMPT);
    onSaveSystemPrompt(DEFAULT_SYSTEM_PROMPT);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-8">
      <div className="mx-auto max-w-3xl space-y-10 pb-12">
        {/* Page header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 dark:border-white/[0.08] pb-6">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
              Einstellungen
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Verwalte Persönlichkeit, Darstellung und den aktuellen Status von Lui-1.
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToChat}
            className="rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#14171D] px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
          >
            Zurück zum Chat
          </button>
        </div>

        {/* Section 1: Server- & Verbindungsstatus */}
        <section className="space-y-4 border-b border-slate-200/80 dark:border-white/[0.08] pb-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-950 dark:text-white">
                Verbindungsstatus
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Zeigt an, ob die Lui-1 Server aktuell erreichbar sind.
              </p>
            </div>
            <button
              type="button"
              onClick={onRefreshStatus}
              disabled={isCheckingStatus}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#14171D] px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.06] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isCheckingStatus ? 'animate-spin' : ''}`} />
              <span>Status aktualisieren</span>
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14171D] p-5 space-y-2.5">
            <StatusIndicator state={connection.status} />
            <p className="text-sm text-slate-700 dark:text-slate-300">
              {connection.status === 'disconnected'
                ? 'Die Server sind aktuell offline. Bitte versuche es später erneut.'
                : connection.message}
            </p>
          </div>
        </section>

        {/* Section 2: System-Prompt */}
        <section className="space-y-4 border-b border-slate-200/80 dark:border-white/[0.08] pb-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-950 dark:text-white">
                System-Prompt (Persönlichkeit)
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Steuert Tonfall, Höflichkeit und Regeln von Lui-1. Standardmäßig ist die offizielle Persönlichkeit aktiv.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetPrompt}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#14171D] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Standard wiederherstellen</span>
            </button>
          </div>

          <textarea
            rows={11}
            value={draftPrompt}
            onChange={(e) => setDraftPrompt(e.target.value)}
            aria-label="System-Prompt bearbeiten"
            className="w-full rounded-2xl border border-slate-200/90 dark:border-white/[0.1] bg-white dark:bg-[#14171D] p-4 font-mono text-[13px] leading-relaxed text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {draftPrompt.length} / 8000 Zeichen · Änderungen gelten nur für die aktuelle Sitzung
            </span>
            <div className="flex items-center gap-3">
              {savedNotice && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  <Check className="h-3.5 w-3.5" />
                  <span>Übernommen</span>
                </span>
              )}
              <button
                type="button"
                onClick={handleSavePrompt}
                className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
              >
                System-Prompt übernehmen
              </button>
            </div>
          </div>
        </section>

        {/* Section 3: Erscheinungsbild */}
        <section className="space-y-4 border-b border-slate-200/80 dark:border-white/[0.08] pb-8">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-950 dark:text-white">
              Erscheinungsbild
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Dunkles Design ist als Standard aktiv. Du kannst jederzeit zum hellen Modus wechseln.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-100 dark:bg-[#14171D] p-1">
            <button
              type="button"
              onClick={() => onSetTheme('dark')}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                theme === 'dark'
                  ? 'bg-white dark:bg-white/[0.1] text-slate-950 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>Dunkles Design</span>
            </button>
            <button
              type="button"
              onClick={() => onSetTheme('light')}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                theme === 'light'
                  ? 'bg-white dark:bg-white/[0.1] text-slate-950 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>Helles Design</span>
            </button>
          </div>
        </section>

        {/* Section 4: Entwicklerinformationen */}
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-950 dark:text-white">
              Entwicklerinformationen & Datenschutz
            </h2>
          </div>

          <dl className="divide-y divide-slate-200/70 dark:divide-white/[0.06] rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14171D]">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 px-5 py-3.5 text-sm">
              <dt className="text-slate-500 dark:text-slate-400">Name der KI</dt>
              <dd className="font-medium text-slate-900 dark:text-white">Lui-1</dd>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 px-5 py-3.5 text-sm">
              <dt className="text-slate-500 dark:text-slate-400">Entwickler</dt>
              <dd className="font-medium text-slate-900 dark:text-white">Lukas</dd>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 px-5 py-3.5 text-sm">
              <dt className="text-slate-500 dark:text-slate-400">Datenschutz</dt>
              <dd className="text-slate-800 dark:text-slate-200">
                Keine Datenbank · Keine Accounts · Keine Chat-Logs · Nur im Arbeitsspeicher
              </dd>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 px-5 py-3.5 text-sm">
              <dt className="text-slate-500 dark:text-slate-400">Plattform</dt>
              <dd className="text-slate-800 dark:text-slate-200">
                Geschützte Lui-1 Webanwendung mit automatischer Zugriffsbremse
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}

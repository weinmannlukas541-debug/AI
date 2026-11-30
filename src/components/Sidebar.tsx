import {
  MessageSquare,
  Moon,
  Plus,
  RefreshCw,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import type { AppView, ConnectionStatusInfo, ThemeMode } from '../constants/lui';
import { LuiLogo } from './LuiLogo';
import { StatusIndicator } from './StatusIndicator';

interface SidebarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onNewChat: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  connection: ConnectionStatusInfo;
  isCheckingStatus: boolean;
  onRefreshStatus: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeView,
  onSelectView,
  onNewChat,
  theme,
  onToggleTheme,
  connection,
  isCheckingStatus,
  onRefreshStatus,
  isMobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleNav = (view: AppView) => {
    onSelectView(view);
    onCloseMobile();
  };

  const handleNewChatClick = () => {
    onNewChat();
    onSelectView('chat');
    onCloseMobile();
  };

  const sidebarBody = (
    <div className="flex h-full w-64 flex-col justify-between border-r border-slate-200/80 dark:border-white/[0.08] bg-[#F3F4F6]/80 dark:bg-[#111419] px-3.5 py-4 select-none">
      {/* Top section */}
      <div className="space-y-5">
        {/* Brand header */}
        <div className="flex items-center justify-between px-1.5">
          <button
            type="button"
            onClick={() => handleNav('chat')}
            className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg"
          >
            <LuiLogo size={32} />
            <span className="font-display text-[17px] font-semibold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
              Lui-1
            </span>
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-white/10 transition-colors"
            aria-label="Seitenleiste schließen"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Primary CTA: Neue Unterhaltung */}
        <button
          type="button"
          onClick={handleNewChatClick}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-[0.99] px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#111419]"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>Neue Unterhaltung</span>
        </button>

        {/* Navigation links */}
        <nav className="space-y-1" aria-label="Hauptnavigation">
          <button
            type="button"
            onClick={() => handleNav('chat')}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              activeView === 'chat'
                ? 'bg-white dark:bg-white/[0.08] text-slate-950 dark:text-white shadow-xs border border-slate-200/70 dark:border-white/[0.06]'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-white/[0.04] hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <MessageSquare className="h-4 w-4 shrink-0" />
            <span>Unterhaltung</span>
          </button>

          <button
            type="button"
            onClick={() => handleNav('settings')}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              activeView === 'settings'
                ? 'bg-white dark:bg-white/[0.08] text-slate-950 dark:text-white shadow-xs border border-slate-200/70 dark:border-white/[0.06]'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-white/[0.04] hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Settings className="h-4 w-4 shrink-0" />
            <span>Einstellungen</span>
          </button>
        </nav>
      </div>

      {/* Bottom section: Status, Theme, Credit */}
      <div className="space-y-3 border-t border-slate-200/70 dark:border-white/[0.07] pt-3.5 px-1">
        <div className="flex items-center justify-between gap-2 px-1">
          <StatusIndicator state={connection.status} />
          <button
            type="button"
            onClick={onRefreshStatus}
            disabled={isCheckingStatus}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-white/10 transition-colors disabled:opacity-50"
            title="Verbindungsstatus aktualisieren"
            aria-label="Verbindungsstatus aktualisieren"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isCheckingStatus ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <span className="inline-flex items-center gap-2">
            {theme === 'dark' ? (
              <Sun className="h-3.5 w-3.5 text-amber-400" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-slate-600" />
            )}
            <span>{theme === 'dark' ? 'Helles Design' : 'Dunkles Design'}</span>
          </span>
        </button>

        <div className="px-2.5 pt-1 text-[11px] text-slate-500 dark:text-slate-500">
          Lui-1 · Entwickelt von Lukas
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:block h-full shrink-0">{sidebarBody}</aside>

      {/* Mobile / Tablet drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full">{sidebarBody}</aside>
        </div>
      )}
    </>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { Menu, Plus } from 'lucide-react';
import {
  DEFAULT_SYSTEM_PROMPT,
  type AppView,
  type ChatMessage,
  type ConnectionStatusInfo,
  type ThemeMode,
} from './constants/lui';
import { ChatView } from './components/ChatView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { StatusIndicator } from './components/StatusIndicator';

const INITIAL_CONNECTION: ConnectionStatusInfo = {
  status: 'connecting',
  ready: false,
  message: 'Verbindung wird hergestellt…',
};

function createMessageId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [activeView, setActiveView] = useState<AppView>('chat');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const [connection, setConnection] = useState<ConnectionStatusInfo>(INITIAL_CONNECTION);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [systemPrompt, setSystemPrompt] = useState<string>(DEFAULT_SYSTEM_PROMPT);

  // Ephemeral in-memory chat history only (resets on page reload)
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const streamAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const fetchStatus = useCallback(async (forceRefresh = false) => {
    setIsCheckingStatus(true);
    try {
      const query = forceRefresh ? '?refresh=1' : '';
      const statusRes = await fetch(`/api/status${query}`, { cache: 'no-store' });
      if (!statusRes.ok) {
        throw new Error('Statusabfrage fehlgeschlagen');
      }
      const statusData = (await statusRes.json()) as ConnectionStatusInfo;
      setConnection(statusData);
    } catch {
      setConnection({
        status: 'disconnected',
        ready: false,
        message: 'Die Server sind aktuell offline. Bitte versuche es später erneut.',
      });
    } finally {
      setIsCheckingStatus(false);
    }
  }, []);

  useEffect(() => {
    void fetchStatus(true);
    const interval = setInterval(() => {
      void fetchStatus(false);
    }, 15000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  const handleStopStreaming = useCallback(() => {
    if (streamAbortRef.current) {
      streamAbortRef.current.abort();
      streamAbortRef.current = null;
    }
    setIsStreaming(false);
  }, []);

  const handleNewChat = useCallback(() => {
    handleStopStreaming();
    setMessages([]);
    setErrorBanner(null);
  }, [handleStopStreaming]);

  const handleSendMessage = useCallback(
    async (rawContent: string) => {
      const content = rawContent.trim();
      if (!content || isStreaming) return;

      if (!connection.ready) {
        setErrorBanner('Die Server sind aktuell offline. Bitte versuche es später erneut.');
        return;
      }

      setErrorBanner(null);

      const userMsg: ChatMessage = {
        id: createMessageId(),
        role: 'user',
        content,
        timestamp: Date.now(),
      };

      const assistantId = createMessageId();
      const assistantPlaceholder: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        timestamp: Date.now(),
      };

      const historyForApi = [...messages, userMsg]
        .filter((m) => !m.isError && m.content.trim().length > 0)
        .map((m) => ({ role: m.role, content: m.content }));

      setMessages((prev) => [...prev, userMsg, assistantPlaceholder]);
      setIsStreaming(true);

      const controller = new AbortController();
      streamAbortRef.current = controller;

      try {
        const response = await fetch('/api/chat', {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: historyForApi,
            systemPrompt,
          }),
        });

        if (!response.ok) {
          let errMsg = 'Die Server sind aktuell offline. Bitte versuche es später erneut.';
          try {
            const errJson = (await response.json()) as { error?: string };
            if (errJson?.error) {
              errMsg = errJson.error;
            }
          } catch {
            // Keep generic message
          }
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, content: errMsg, isError: true } : m
            )
          );
          setErrorBanner(errMsg);
          return;
        }

        if (!response.body) {
          throw new Error('Keine Antwort vom Server erhalten.');
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split('\n\n');
          buffer = events.pop() || '';

          for (const evt of events) {
            const dataLine = evt
              .split('\n')
              .find((line) => line.startsWith('data:'));
            if (!dataLine) continue;

            const jsonStr = dataLine.slice(5).trim();
            if (!jsonStr) continue;

            try {
              const payload = JSON.parse(jsonStr) as {
                token?: string;
                done?: boolean;
                error?: string;
              };

              if (payload.error) {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantId
                      ? { ...m, content: payload.error || 'Unbekannter Fehler.', isError: true }
                      : m
                  )
                );
                setErrorBanner(payload.error);
                return;
              }

              if (payload.token) {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantId
                      ? { ...m, content: m.content + payload.token }
                      : m
                  )
                );
              }
            } catch {
              // Ignore malformed partial SSE frame
            }
          }
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
        const fallbackErr =
          'Die Verbindung zum Server wurde unterbrochen. Bitte versuche es später erneut.';
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: m.content || fallbackErr,
                  isError: m.content.length === 0,
                }
              : m
          )
        );
        setErrorBanner(fallbackErr);
      } finally {
        if (streamAbortRef.current === controller) {
          streamAbortRef.current = null;
        }
        setIsStreaming(false);
      }
    },
    [connection.ready, isStreaming, messages, systemPrompt]
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#F9FAFB] dark:bg-[#0B0D10] text-slate-900 dark:text-[#F3F4F6]">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        onNewChat={handleNewChat}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        connection={connection}
        isCheckingStatus={isCheckingStatus}
        onRefreshStatus={() => void fetchStatus(true)}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200/80 dark:border-white/[0.08] bg-white/80 dark:bg-[#0E1116]/90 backdrop-blur-md px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors"
              aria-label="Menü öffnen"
            >
              <Menu className="h-5 w-5" />
            </button>

            <span className="font-display text-sm sm:text-base font-semibold text-slate-950 dark:text-white whitespace-nowrap shrink-0">
              {activeView === 'chat' ? 'Lui-1' : 'Einstellungen'}
            </span>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <StatusIndicator state={connection.status} compact />

            {activeView === 'chat' ? (
              <button
                type="button"
                onClick={handleNewChat}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#14171D] px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Neue Unterhaltung</span>
                <span className="sm:hidden">Neu</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveView('chat')}
                className="rounded-xl bg-blue-600 hover:bg-blue-500 px-3.5 py-1.5 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
              >
                Zum Chat
              </button>
            )}
          </div>
        </header>

        {activeView === 'chat' ? (
          <ChatView
            messages={messages}
            isStreaming={isStreaming}
            errorBanner={errorBanner}
            connection={connection}
            onSendMessage={(text) => void handleSendMessage(text)}
            onStopStreaming={handleStopStreaming}
            onRefreshStatus={() => void fetchStatus(true)}
            onDismissError={() => setErrorBanner(null)}
          />
        ) : (
          <SettingsView
            connection={connection}
            systemPrompt={systemPrompt}
            onSaveSystemPrompt={setSystemPrompt}
            theme={theme}
            onSetTheme={setTheme}
            isCheckingStatus={isCheckingStatus}
            onRefreshStatus={() => void fetchStatus(true)}
            onBackToChat={() => setActiveView('chat')}
          />
        )}
      </div>
    </div>
  );
}

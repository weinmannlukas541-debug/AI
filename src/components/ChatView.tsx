import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  Check,
  Copy,
  RefreshCw,
  ShieldCheck,
  Square,
} from 'lucide-react';
import {
  STARTER_SUGGESTIONS,
  type ChatMessage,
  type ConnectionStatusInfo,
} from '../constants/lui';
import { LuiLogo } from './LuiLogo';
import { MarkdownMessage } from './MarkdownMessage';

interface ChatViewProps {
  messages: ChatMessage[];
  isStreaming: boolean;
  errorBanner: string | null;
  connection: ConnectionStatusInfo;
  onSendMessage: (content: string) => void;
  onStopStreaming: () => void;
  onRefreshStatus: () => void;
  onDismissError: () => void;
}

function CopyMessageButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-white/[0.08] transition-colors whitespace-nowrap shrink-0"
      aria-label="Nachricht kopieren"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-emerald-500" />
          <span className="text-emerald-600 dark:text-emerald-400">Kopiert</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" />
          <span>Kopieren</span>
        </>
      )}
    </button>
  );
}

export function ChatView({
  messages,
  isStreaming,
  errorBanner,
  connection,
  onSendMessage,
  onStopStreaming,
  onRefreshStatus,
  onDismissError,
}: ChatViewProps) {
  const [input, setInput] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  const submitCurrentInput = () => {
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;
    onSendMessage(trimmed);
    setInput('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitCurrentInput();
    }
  };

  const canSend = input.trim().length > 0 && !isStreaming;

  return (
    <div className="flex flex-1 flex-col min-h-0">
      {/* Visible privacy reminder strip */}
      <div className="border-b border-slate-200/70 dark:border-white/[0.06] bg-white/60 dark:bg-[#0E1116]/80 px-4 py-2 text-center">
        <p className="inline-flex items-center justify-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
          <span>Deine Unterhaltungen werden nicht dauerhaft gespeichert.</span>
        </p>
      </div>

      {/* Scrollable conversation viewport */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6">
        {messages.length === 0 ? (
          <div className="mx-auto flex min-h-full max-w-2xl flex-col items-center justify-center py-10 text-center">
            <LuiLogo size={54} className="mb-5 shadow-sm rounded-[15px]" />

            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-950 dark:text-white text-balance">
              Hallo! Ich bin Lui-1 😊
            </h1>
            <p className="mt-2 text-base sm:text-lg text-slate-600 dark:text-slate-300">
              Wie kann ich dir heute helfen?
            </p>

            {/* Offline banner without exposing backend details */}
            {connection.status === 'disconnected' && (
              <div className="mt-7 w-full max-w-lg rounded-2xl border border-red-200 dark:border-red-500/25 bg-red-50/80 dark:bg-red-950/25 px-5 py-4 text-left">
                <div className="flex items-start gap-3">
                  <AlertCircle className="mt-0.5 h-5 w-5 text-red-600 dark:text-red-400 shrink-0" />
                  <div className="space-y-2 text-sm">
                    <p className="font-medium text-red-900 dark:text-red-200">
                      Die Server sind aktuell offline.
                    </p>
                    <p className="text-xs leading-relaxed text-red-800/80 dark:text-red-300/80">
                      Lui-1 ist momentan nicht erreichbar. Bitte versuche es in einem kurzen Moment noch einmal.
                    </p>
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={onRefreshStatus}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-500 px-3 py-1.5 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Erneut prüfen</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Starter suggestions */}
            <div className="mt-8 grid w-full grid-cols-1 sm:grid-cols-2 gap-3 text-left">
              {STARTER_SUGGESTIONS.map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => onSendMessage(item.prompt)}
                  disabled={isStreaming}
                  className="group rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#14171D] p-4 text-left hover:border-blue-400/60 dark:hover:border-blue-500/40 hover:bg-slate-50 dark:hover:bg-[#191D25] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {item.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400 line-clamp-2">
                    {item.prompt}
                  </p>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-6 py-6 sm:py-8">
            {messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              const isLastAssistantStreaming =
                isStreaming && !isUser && idx === messages.length - 1;
              const isEmptyStreaming = isLastAssistantStreaming && msg.content.length === 0;

              if (isUser) {
                return (
                  <div key={msg.id} className="group flex flex-col items-end">
                    <div className="max-w-[85%] sm:max-w-[75%] rounded-2xl rounded-tr-md bg-blue-600 px-4 py-3 text-[15px] leading-relaxed text-white shadow-xs">
                      <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                    </div>
                    <div className="mt-1.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                      <CopyMessageButton text={msg.content} />
                    </div>
                  </div>
                );
              }

              return (
                <div key={msg.id} className="group flex items-start gap-3.5">
                  <div className="mt-0.5 shrink-0">
                    <LuiLogo size={30} />
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-center text-xs">
                      <span className="font-medium text-slate-900 dark:text-slate-200">
                        Lui-1
                      </span>
                    </div>

                    {msg.isError ? (
                      <div className="rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-800 dark:text-red-200">
                        {msg.content}
                      </div>
                    ) : isEmptyStreaming ? (
                      <div
                        className="inline-flex items-center gap-1.5 py-2"
                        aria-label="Lui-1 schreibt eine Antwort"
                      >
                        <span className="lui-typing-dot h-2 w-2 rounded-full bg-slate-400 dark:bg-slate-500" />
                        <span className="lui-typing-dot h-2 w-2 rounded-full bg-slate-400 dark:bg-slate-500" />
                        <span className="lui-typing-dot h-2 w-2 rounded-full bg-slate-400 dark:bg-slate-500" />
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-slate-200/80 dark:border-white/[0.07] bg-white dark:bg-[#14171D] px-4 py-3.5 sm:px-5 sm:py-4">
                        <MarkdownMessage content={msg.content} />
                      </div>
                    )}

                    {!isEmptyStreaming && msg.content.length > 0 && !msg.isError && (
                      <div className="flex items-center gap-2 pt-0.5">
                        <CopyMessageButton text={msg.content} />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Inline error banner */}
      {errorBanner && (
        <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 pb-2">
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs sm:text-sm text-red-800 dark:text-red-200"
          >
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
              <span className="truncate sm:whitespace-normal">{errorBanner}</span>
            </div>
            <button
              type="button"
              onClick={onDismissError}
              className="text-xs font-medium underline underline-offset-2 hover:opacity-80 shrink-0"
            >
              Schließen
            </button>
          </div>
        </div>
      )}

      {/* Bottom Composer */}
      <div className="px-4 sm:px-6 pb-4 pt-2">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-end gap-2 rounded-2xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#14171D] p-2 shadow-sm focus-within:border-blue-500 dark:focus-within:border-blue-500/70 transition-colors">
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Schreibe Lui-1 eine Nachricht..."
              aria-label="Nachricht an Lui-1"
              className="max-h-44 min-h-[42px] flex-1 resize-none bg-transparent px-3 py-2.5 text-[15px] leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
            />

            {isStreaming ? (
              <button
                type="button"
                onClick={onStopStreaming}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                title="Antwort stoppen"
                aria-label="Antwort stoppen"
              >
                <Square className="h-4 w-4 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={submitCurrentInput}
                disabled={!canSend}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 hover:bg-blue-500 disabled:bg-slate-200 dark:disabled:bg-white/[0.08] text-white disabled:text-slate-400 dark:disabled:text-slate-600 transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                title="Nachricht senden"
                aria-label="Nachricht senden"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] text-slate-500 dark:text-slate-500">
            <span>Enter zum Senden</span>
            <span aria-hidden="true">·</span>
            <span>Shift + Enter für Zeilenumbruch</span>
            <span aria-hidden="true">·</span>
            <span>Keine dauerhafte Speicherung</span>
          </div>
        </div>
      </div>
    </div>
  );
}

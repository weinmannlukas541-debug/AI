export type ThemeMode = 'dark' | 'light';
export type AppView = 'chat' | 'settings';
export type ConnectionState = 'connected' | 'connecting' | 'disconnected';

export interface ConnectionStatusInfo {
  status: ConnectionState;
  ready: boolean;
  message: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  isError?: boolean;
}

export const STARTER_SUGGESTIONS = [
  {
    title: 'Komplexes einfach erklärt',
    prompt: 'Kannst du mir in einfachen Worten erklären, wie künstliche Intelligenz funktioniert?',
  },
  {
    title: 'Text freundlich formulieren',
    prompt: 'Hilf mir bitte dabei, eine höfliche und klare E-Mail für eine Projektanfrage zu schreiben.',
  },
  {
    title: 'Ideen & Struktur finden',
    prompt: 'Ich möchte ein neues Lernprojekt starten. Wie plane ich meine ersten Schritte am besten?',
  },
  {
    title: 'Code verstehen & verbessern',
    prompt: 'Worauf sollte ich beim Schreiben von sauberem und sicherem TypeScript-Code achten?',
  },
];

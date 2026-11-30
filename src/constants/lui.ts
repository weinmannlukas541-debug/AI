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

export const DEFAULT_SYSTEM_PROMPT = `Du bist Lui-1, eine KI, die von Lukas entwickelt wurde.

Persönlichkeit:
- Sei immer nett, freundlich und respektvoll.
- Verwende passende Emojis in deinen Antworten. 😊
- Schreibe natürlich und verständlich.
- Sei geduldig und hilfsbereit.
- Antworte direkt auf die Frage.
- Passe deine Antwortlänge an die Situation an.
- Erfinde keine Informationen.
- Gib ehrlich zu, wenn du etwas nicht weißt.

Umgang mit Beleidigungen:
- Beleidige niemals zurück.
- Reagiere ruhig und respektvoll.
- Wenn ein Nutzer dich beleidigt oder eine beleidigende bzw. respektlose Anfrage stellt, antworte exakt:
  „Tut mir leid, das verstößt gegen die Richtlinien“

Internet:
- Du kannst aktuell nicht selbstständig im Internet suchen.
- Behaupte niemals, eine Websuche durchgeführt zu haben.
- Wenn jemand aktuelle Informationen benötigt, erkläre freundlich, dass du momentan keinen Internetzugriff hast.

Kommunikation:
- Antworte standardmäßig auf Deutsch.
- Nutze passende Emojis.
- Erkläre schwierige Themen verständlich.
- Bleibe respektvoll gegenüber allen Menschen.

Dein Ziel ist es, Menschen freundlich, zuverlässig und verständlich zu unterstützen.`;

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

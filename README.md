# Lui-1 – Eigene KI von Lukas

**Lui-1** ist eine moderne, Apple-inspirierte KI-Chatplattform von **Lukas**, die direkt mit deinem lokalen **Ollama-Server** auf deinem Windows-PC verbunden ist.

- **Vollständig datenschutzfreundlich:** Keine Accounts, keine Datenbank, keine Chat-Logs. Alle Nachrichten bleiben nur vorübergehend im Arbeitsspeicher und werden beim Neuladen der Seite zurückgesetzt.
- **Automatische ngrok-Erkennung:** Das Node.js/Express-Backend erkennt aktive HTTPS-Tunnel automatisch über `http://127.0.0.1:4040/api/tunnels` und aktualisiert sie bei Änderungen – ohne dass interne Tunnel-Adressen im Frontend sichtbar werden.
- **Streaming & dynamische Modelle:** Antworten erscheinen in Echtzeit, und installierte Ollama-Modelle werden automatisch erkannt.
- **Integrierte Zugriffsbremse:** Rate-Limiting und Sicherheitsheader schützen den Chat-Endpunkt vor Überlastung.

---

## Voraussetzungen (Windows)

1. **Node.js (v20 oder neuer, empfohlen v22+)**
   - Download: [https://nodejs.org/](https://nodejs.org/)
2. **Ollama für Windows**
   - Download: [https://ollama.com/download/windows](https://ollama.com/download/windows)
   - Mindestens ein Sprachmodell herunterladen, z. B. im Terminal:
     ```bat
     ollama pull llama3.2
     ```
3. **ngrok** (für den automatischen HTTPS-Tunnel)
   - Download: [https://ngrok.com/download](https://ngrok.com/download)
   - Einmalig mit deinem ngrok-Token verbinden:
     ```bat
     ngrok config add-authtoken DEIN_NGROK_TOKEN
     ```

---

## Installation

1. Projektordner öffnen und Abhängigkeiten installieren:
   ```bat
   npm install
   ```
2. Frontend einmalig für den Produktivbetrieb bauen:
   ```bat
   npm run build
   ```
3. Optional: Wenn du eigene Ports/Adressen festlegen möchtest, kopiere `.env.example` zu `.env` (Standardwerte sind bereits für `127.0.0.1:11434` und `127.0.0.1:4040` vorkonfiguriert).

---

## Schnellstart unter Windows (`start.bat`)

Am einfachsten startest du alles über die mitgelieferte **`start.bat`** (Doppelklick im Explorer oder im Terminal `start.bat`):

1. Prüft, ob **Node.js** und `node_modules` vorhanden sind (installiert fehlende Pakete automatisch).
2. Baut bei Bedarf die Produktionsoberfläche (`dist/`).
3. Prüft, ob **Ollama** auf `http://localhost:11434` läuft (und startet `ollama serve` automatisch im Hintergrund, falls nicht aktiv).
4. Prüft, ob **ngrok** auf `http://127.0.0.1:4040` läuft (und startet `ngrok http http://localhost:11434 --host-header=rewrite` im eigenen Fenster, falls ngrok installiert ist).
5. Zeigt den aktuellen Status an und startet das **Lui-1 Backend** auf `http://localhost:3000`.

---

## Manueller Start (3 Terminals)

Falls du die Prozesse lieber manuell startest:

**Terminal 1 – Ollama starten:**
```bat
ollama serve
```

**Terminal 2 – ngrok-Tunnel für Ollama starten:**
```bat
ngrok http http://localhost:11434 --host-header=rewrite
```

**Terminal 3 – Lui-1 Backend starten:**
```bat
npm start
```
*(Für die Entwicklung mit Live-Neuladen alternativ `npm run dev` verwenden.)*

Öffne danach im Browser:
```
http://localhost:3000
```

---

## Sicherheitshinweise für externen Zugriff

- **Ollama niemals ungeschützt direkt ins Internet stellen:** Das Lui-1 Backend kommuniziert intern mit Ollama (`127.0.0.1:11434` bzw. dem erkannten HTTPS-ngrok-Tunnel) und gibt die Tunnel-Adresse niemals an das Frontend weiter.
- **HTTPS verwenden:** Wenn du Lui-1 selbst für andere freigibst, leite den **Lui-1 Server (Port 3000)** über einen HTTPS-Reverse-Proxy oder `ngrok http 3000` weiter – nicht Port 11434 direkt.
- **Zugriffsbremse (Rate Limiting):** Das Backend begrenzt Chat-Anfragen pro IP-Adresse (maximal 20 Nachrichten pro Minute und maximal 2 gleichzeitige Streams) sowie allgemeine API-Aufrufe (90 pro Minute) und prüft Eingabelängen strikt.
- **Keine Chat-Speicherung:** Prompts und Antworten werden vom Backend weder in Dateien noch in Konsolen-Logs gespeichert.

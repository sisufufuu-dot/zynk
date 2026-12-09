# PenisCrunsher

**Chat, Sprachchat und Bildschirm-Streams in 1080p mit 60 FPS, direkt von PC zu PC.** powered by xu

## Funktionen
- **Freunde** per Freundescode (`pcx-…`), Anfragen annehmen/ablehnen, Online-Status
- **Direktnachrichten** mit Bildern (auch Einfügen mit Strg+V oder Drag & Drop), **fett**, *kursiv*, `Code`, Links
- **Server** mit Text- und Sprachkanälen, Icon, Freunde einladen
- **Sprachchat** mit Sprecher-Erkennung, Stumm/Ton aus, Lautstärke pro Person, Echo- und Rauschunterdrückung
- **Bildschirm streamen** in 720p30 / 1080p30 / **1080p60** / 1440p60, mit PC-Sound und Live-Anzeige (Auflösung, FPS, Mbit/s)
- **Profile** mit Avatar (auch animierte GIFs), Banner, Bannerfarbe, Akzentfarbe, Status-Text und „Über mich“
- **Overlay** im Spiel: zeigt, wer im Sprachchat ist und wer redet, deinen Stream-Status und neue Nachrichten
- Status: Online, Abwesend, Bitte nicht stören, Unsichtbar

## Tastenkürzel (funktionieren auch im Spiel)
| Kürzel | Funktion |
|---|---|
| Strg+Shift+O | Overlay ein/aus |
| Strg+Shift+M | Mikro stumm |
| Strg+Shift+D | Ton aus |

## Wie es funktioniert
Es gibt keinen eigenen Server. Nachrichten, Sprache und Streams gehen direkt zwischen den PCs (WebRTC).
Nur beim allerersten Verbindungsaufbau hilft der kostenlose öffentliche PeerJS-Dienst, damit sich die PCs finden.
Wenn eine direkte Verbindung nicht klappt (strenge Router), wird über einen TURN-Server von PeerJS weitergeleitet.

- Nachrichten an Freunde, die offline sind, werden zugestellt, **sobald ihr beide gleichzeitig online seid**.
- 1080p60 braucht ca. **10 Mbit/s Upload pro Zuschauer**. Ausgelegt für bis zu ca. 5 Leute.
- Alle Daten liegen lokal unter `%APPDATA%\PenisCrunsher\data`.

## Die .exe bekommen
Bei jedem Push auf `main` baut GitHub automatisch:
- **Actions** → letzter Lauf → *Artifacts*, oder
- **Releases** → `PenisCrunsher-Setup-1.0.0.exe` (Installer) bzw. `PenisCrunsher-Portable-1.0.0.exe`

Für ein Update: in `package.json` die `version` erhöhen (z. B. 1.0.1) und pushen.

Windows zeigt beim ersten Start „Der Computer wurde durch Windows geschützt“, weil die App nicht signiert ist:
**Weitere Informationen → Trotzdem ausführen**.

## Selbst bauen (optional)
```
npm install
npm start        # testen
npm run dist     # .exe in dist/
```

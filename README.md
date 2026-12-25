# Knotenlehre

Web-App, mit der eine Segelcrew acht Knoten lernt: ansehen, am echten Tau mitmachen, frei üben. Sie läuft nach dem ersten Laden ohne Internet und kommt ohne Login aus. Der Lernstand bleibt auf dem eigenen Gerät.

Adresse: https://quaigonstito.github.io/knotenlehre/

Bisher ist der Palstek eingebaut. Die übrigen sieben Knoten folgen.

## Törnbeginn und Online-Termine eintragen

Die Termine stehen in [`public/termine.json`](public/termine.json) und lassen sich direkt auf GitHub bearbeiten. Ein Datum hat die Form `"2027-05-29"`, eine Uhrzeit die Form `"19:30"`. Solange etwas offen ist, steht dort `null`. Ein Tippfehler fällt beim Prüfen auf, dann bleibt die alte Fassung online.

Die Datei ist öffentlich. Namen, Hafen und Einwahllink gehören nicht hinein.

## Einen Knoten ändern

Texte, Checkliste, Schritte und Verlauf des Palsteks stehen in [`src/daten/palstek.ts`](src/daten/palstek.ts). Ändert sich ein Handgriff wesentlich, wird dort `fassung` um eins erhöht und `aenderung` ausgefüllt. Die App setzt den Knoten dann bei allen auf „In Übung“ zurück und nennt den Grund.

Die eingesprochenen Sätze liegen in [`src/ton`](src/ton), die Datei `texte.json` ordnet sie den Texten zu. Ändert sich ein Schritttext, passt die Aufnahme nicht mehr. Dann schlägt der Test an, bis der Satz neu aufgenommen oder aus `texte.json` gestrichen ist. Gestrichene Sätze liest die Stimme des Geräts vor.

## Auf dem eigenen Rechner starten

Voraussetzung ist Node.js ab Version 22.

```sh
npm ci
npm run dev            # Entwicklung
npm test               # Bewertung, Lernstand, Lernplan
npm run build          # fertige App in dist/
npx playwright install chromium
npm run test:browser   # Bedienung und Offline-Betrieb, braucht den Stand aus dist/
```

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `src/daten` | Knotendaten und Katalog |
| `src/kern` | Bewertung, Lernstand, Lernplan und Prognose, ohne Oberfläche |
| `src/ansicht` | Zeichnung in 2D, Szene in 3D, Fläche zum Legen |
| `src/seiten` | Bildschirme |
| `tests` | Tests der Rechenregeln, in `tests/browser` die der Bedienung |

## Veröffentlichung

Jede Änderung auf `main` wird geprüft und danach veröffentlicht. Dafür steht in den Einstellungen des Repositorys unter „Pages“ die Quelle auf „GitHub Actions“.

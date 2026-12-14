# Fitness – Gym & Laufen

Eine Web-App (PWA) fürs iPhone, mit der du Krafttraining und Läufe an einem Ort trackst.
Sie läuft komplett offline, und alle Daten bleiben auf deinem Gerät.

## Installation auf dem iPhone
1. Öffne die App-Adresse (GitHub Pages) in **Safari**.
2. Tippe auf **Teilen** und dann auf **„Zum Home-Bildschirm“**.
3. Starte die App künftig über das Icon auf dem Homescreen.

## Funktionen (Phase 1)
- **Trainingspläne** mit Trainingstagen, Sätzen und Ziel-Wiederholungen
- **Übungsdatenbank** mit ca. 70 Übungen plus eigenen Übungen
- **Workout loggen**: Gewicht und Wiederholungen pro Satz eintragen und abhaken
- **Werte vom letzten Mal** werden angezeigt und als Vorschlag übernommen
- **Pausentimer**, der nach jedem abgehakten Satz startet
- **Satztypen**: Aufwärmen, Dropset, bis zum Versagen
- **Trainingsverlauf**, inklusive nachträglich eingetragener Trainings
- **Läufe eintragen** mit Distanz, Zeit, automatisch berechneter Pace und Lauftyp
- **Kalender und Wochenplan** für Gym- und Lauftage
- **Startseite** mit „Heute“ und Wochenübersicht
- Einheiten kg/lbs und km/Meilen, Dark Mode
- **Backup** als JSON-Datei sowie **CSV-Export**

## Technik
Reines HTML, CSS und JavaScript (ES-Module) ohne Build-Schritt. Die Daten liegen in IndexedDB,
ein Service Worker sorgt für den Offline-Betrieb.

Nach einer Änderung an den Dateien die `VERSION` in `sw.js` erhöhen.

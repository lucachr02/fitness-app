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

## Funktionen (Phase 2)
- **Rekorde** für Gewicht, geschätztes 1RM und Volumen, mit Meldung direkt im Training
- **Fortschrittsdiagramm pro Übung** (1RM, Max. Gewicht, Volumen)
- **Steigerungsvorschlag**: Wurden alle Sätze am oberen Ende des Ziels geschafft, schlägt die App mehr Gewicht vor
- **Sätze pro Muskelgruppe** pro Woche, mit Richtwert 10–20
- **Splits**: Pace pro Kilometer bzw. Meile, schnellster Split markiert
- **Bestzeiten** über 1 km, 5 km, 10 km, Halbmarathon und Marathon
- **Statistik-Seite** mit Wochen-Diagrammen und den neuen Rekorden
- **Wochenziele** und eine 🔥 **Serie** (Wochen in Folge mit erreichtem Ziel)

## Funktionen (Phase 3)
- **Aufwärmsätze berechnen** aus dem Arbeitsgewicht (leere Stange, 40/60/80 %)
- **Muskel-Heatmap** (vorne/hinten) nach Sätzen pro Woche
- **Programmvorlagen**: Ganzkörper A/B, Kraft für Läufer, Oberkörper/Unterkörper, Push/Pull/Beine, 5×5
- **Hybrid-Wochenvorlagen**, die Gym und Laufen sinnvoll über die Woche verteilen
- **Intervall-Trainer** mit Countdown, Tönen und Sprachansagen
- **Wetter beim Lauf** über Open-Meteo (Stadt oder Standort)
- **Körpergewicht** mit Verlauf

## Andere Aktivitäten
- **Fußball, Padel, Radfahren usw.** (und eigene Sportarten) mit Dauer und Intensität eintragen
- Erscheinen im Kalender, im Wochenplan, in der Statistik und zählen für Wochenziele und Serie

## Technik
Reines HTML, CSS und JavaScript (ES-Module) ohne Build-Schritt. Die Daten liegen in IndexedDB,
ein Service Worker sorgt für den Offline-Betrieb.

Nach einer Änderung an den Dateien die `VERSION` in `sw.js` erhöhen.

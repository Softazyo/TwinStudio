<div align="center">

[English](../../README.md) · [العربية](README_ar.md) · **Deutsch** · [Español](README_es.md) · [Français](README_fr.md) · [Italiano](README_it.md) · [Português](README_pt.md) · [Türkçe](README_tr.md) · [Русский](README_ru.md) · [Čeština](README_cs.md) · [Eesti](README_et.md) · [ქართული](README_ka.md) · [日本語](README_ja.md) · [한국어](README_ko.md) · [简体中文](README_zh-CN.md) · [繁體中文](README_zh-TW.md) · [ไทย](README_th.md) · [Tiếng Việt](README_vi.md)

<img src="../../assets/glass-mark.png" alt="TwinStudio-Logo" width="200">

# TwinStudio

### Erstelle mit KI eigene Websites, Apps, Spiele und Code-Tools, auf deinem eigenen PC.

**Beschreibe es mit deinen eigenen Worten. Wähle, welche KI es baut. Behalte jede Version.**

[![Neueste Version](https://img.shields.io/github/v/release/Softazyo/TwinStudio?include_prereleases&style=flat-square&label=release)](https://github.com/Softazyo/TwinStudio/releases)
[![Lizenz: GPL-3.0-only](https://img.shields.io/badge/license-GPL--3.0--only-blue?style=flat-square)](../../LICENSE)
![Windows 10 und 11, 64-Bit](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=flat-square&logo=windows&logoColor=white)
![18 Sprachen](https://img.shields.io/badge/languages-18-8A2BE2?style=flat-square)

**[Beta herunterladen](https://github.com/Softazyo/TwinStudio/releases/latest)** · [Alle Details auf Englisch](../../README.md)

</div>

> [!NOTE]
> **Öffentliche Beta.** TwinStudio funktioniert, ist aber noch jung. Rechne mit Ecken und Kanten und melde bitte, was dir auffällt (siehe [Feedback](../../README.md#feedback), auf Englisch).

<div align="center">
<img src="../../docs/assets/screenshots/home.png" alt="Die Startseite von TwinStudio: Beschreibe, was du bauen willst, und wähle dann Website, App, Eigenes Spiel oder Code-Tool" width="1100">
</div>

---

TwinStudio ist eine Windows-Desktop-App, mit der du dir mit KI eigene Websites, kleine Apps, Spiele und Code-Tools erstellst. Du beschreibst, was du willst, wählst, welche KI es baut, und TwinStudio macht aus dem Ergebnis ein Projekt, das du ansehen, vergleichen, ändern und in Versionen aufbewahren kannst.

Du wählst die KI:

- ein **lokales Modell** auf deinem eigenen PC (jeder OpenAI-kompatible Server, zum Beispiel llama.cpp, LM Studio oder Ollama),
- ein **Modell in deinem Heimnetz**,
- eine **Cloud-KI** mit deinem eigenen API-Schlüssel (OpenAI, Anthropic, Gemini, NVIDIA oder OpenRouter),
- einen **Coding-Agenten**: Claude Code, falls du es hast, oder OpenCode, das TwinStudio dir mit einem Klick installiert.

## Was du erstellen kannst

### Websites und Apps

Beschreibe eine Seite oder eine kleine App und drücke **Build starten**. Jedes Projekt führt ein Protokoll darüber, was passiert ist, wie lange es gedauert hat, wie viele Tokens die KI verbraucht hat und was es gekostet hat. Mit **Um eine Änderung bitten** beschreibst du Änderungen in einfachen Worten: Jede Änderung wartet als Entwurf, bis du **Behalten** oder **Verwerfen** wählst, und jede ältere Version lässt sich wieder verwenden.

<div align="center">
<img src="../../docs/assets/screenshots/website-project.png" alt="Ein Website-Projekt in TwinStudio: was passiert ist, der Plan, das Änderungsfeld, Zeit, Tokens und Kosten" width="900">
<br><sub>Die Projektseite einer Bäckerei-Website, gebaut von einem lokalen Modell.</sub>
<br><br>
<img src="../../docs/assets/screenshots/website-result.png" alt="Die Bäckerei-Website, die TwinStudio gebaut hat: Kopfzeile, Begrüßung und Brotkarte mit Preisen" width="720">
<br><sub>Die Seite, die dabei entstanden ist.</sub>
</div>

**Eine öffentliche Website untersuchen.** TwinStudio kann sich eine öffentliche Seite so ansehen, wie ein Besucher sie sieht (Screenshots, Farben, Schriften, Layout, Überschriften), und das als Ziel nehmen. Danach vergleicht es deinen Build mit dem Original und verbessert ihn Runde für Runde. Der Modus Überblick behält nur, was ein Besucher sehen kann. Der Modus Vollständig behält auch das HTML und die Stylesheets der Seite und ist für deine eigene Website gedacht oder für eine, die du untersuchen darfst.

### Spiele: Godot 4, Rust, Unreal Engine 5 und Unity 6

Ein Spiel, das ein Coding-Agent baut, ist ein echtes Projekt für seine Spiel-Engine: ein Godot-4-Projekt, Rust-Code mit [macroquad](https://macroquad.rs/), ein C++-Projekt für Unreal Engine 5 oder ein C#-Projekt für Unity 6. TwinStudio prüft es, schickt gefundene Fehler zur Behebung an den Agenten zurück und lässt dich es **Spielen**. Du kannst eigene Bilder, Sounds, 3D-Modelle und Schriften hinzufügen, die die KI verwenden soll.

<div align="center">
<img src="../../docs/assets/screenshots/game-project.png" alt="Ein Godot-Spielprojekt: Korrekturrunden des Agenten, Godot hat keine Fehler gefunden, die Dateien des Spiels und die Schaltfläche Spielen" width="900">
<br><sub>Der Agent hat zwei Fehler selbst behoben; danach hat Godot keine mehr gefunden.</sub>
<br><br>
<img src="../../docs/assets/screenshots/game-play.png" alt="Star Catcher, ein kleines Godot-Spiel aus TwinStudio: eine Rakete fängt Sterne und weicht Felsen aus" width="640">
<br><sub>Star Catcher, gespielt in Godot.</sub>
</div>

### In Software hineinschauen

Wenn die optionalen [REA](https://github.com/morluto/rea)-Werkzeuge installiert sind, zeigt dir **Software untersuchen**, woraus ein Programm besteht: Dateityp, Schutzmechanismen, Signatur, die verwendeten Bibliotheken und die Engine, mit der es gebaut wurde. Im Modus **Erweitert** listet die Werkbank jede Funktion auf, zeigt lesbaren Code, Strings, Importe, Bytes und wer was aufruft, und du kannst eine lokale KI fragen, was eine Funktion macht.

<div align="center">
<img src="../../docs/assets/screenshots/workbench.png" alt="Die Werkbank im Modus Erweitert: eine Liste der Funktionen eines Programms und ein Diagramm, was eine Funktion aufruft und wovon sie aufgerufen wird" width="900">
<br><sub>Die Werkbank zeigt, was eine Funktion in notepad.exe aufruft und wovon sie aufgerufen wird.</sub>
</div>

### 18 Sprachen

English, العربية, Deutsch, Español, Français, Italiano, Português, Türkçe, Русский, Čeština, Eesti, ქართული, 日本語, 한국어, 简体中文, 繁體中文, ไทย und Tiếng Việt. Mit Arabisch läuft die ganze App von rechts nach links.

<div align="center">
<img src="../../docs/assets/screenshots/arabic.png" alt="TwinStudio auf Arabisch, von rechts nach links aufgebaut" width="900">
</div>

## Dein PC, deine Regeln

- **Lokal zuerst.** Deine Projekte bleiben auf deinem PC. Eine Cloud-KI wird erst verwendet, wenn du zustimmst, und TwinStudio zeigt dir vorher, was gesendet wird.
- **KI-Code ist nicht vertrauenswürdig.** Seiten werden in einem abgeschotteten Fenster ohne Internet und ohne Zugriff auf deine Dateien angezeigt. Spiele werden in einer Sicherheitsbox geprüft und gespielt (Details unter [Sicherheit](../../README.md#safety), auf Englisch).
- **Du behältst die Kontrolle.** Die KI kann dir vor dem Bauen Fragen stellen, Plugins fragen vor jedem Werkzeugaufruf nach, und ohne dich wird nichts veröffentlicht oder installiert.

<div align="center">
<img src="../../docs/assets/screenshots/settings-ai.png" alt="Einstellungen, KI-Builder: lokale KIs, KIs im Heimnetz und in der Cloud sowie Coding-Agenten" width="440">
<img src="../../docs/assets/screenshots/settings-safety.png" alt="Einstellungen, Sicherheit: Rückfragen des Builders, Automatikmodus, Grenzen, die immer gelten, und Senden an die Cloud" width="440">
</div>

## Installation

TwinStudio braucht Windows 10 oder 11 (64-Bit).

1. Öffne die Seite [Releases](https://github.com/Softazyo/TwinStudio/releases) und lade die neueste `TwinStudio-<version>-win-x64.zip` herunter.
2. Optional, aber empfohlen: Prüfe den Fingerabdruck des Downloads. Führe in PowerShell `Get-FileHash .\TwinStudio-<version>-win-x64.zip` aus und vergleiche das Ergebnis mit dem SHA-256-Wert auf der Release-Seite.
3. Entpacke die Datei an einen beliebigen Ort und starte `TwinStudio.exe`. Lass die übrigen Dateien daneben liegen.

**„Der Computer wurde durch Windows geschützt.“** Die Beta ist noch nicht codesigniert, daher kann Windows SmartScreen beim ersten Start warnen. Wähle **Weitere Informationen → Trotzdem ausführen** nur, wenn du die ZIP-Datei von der Releases-Seite dieses Projekts heruntergeladen hast und ihr Fingerabdruck übereinstimmt.

## Häufige Fragen

**Ist es kostenlos?** Ja. TwinStudio ist kostenlos und Open Source (GPL-3.0-only). Eine lokale KI kostet nichts; eine Cloud-KI rechnet ihr Anbieter über deinen eigenen Schlüssel ab, und TwinStudio zeigt dir die Kosten.

**Brauche ich eine Internetverbindung?** Nicht mit einer lokalen KI. Das Internet wird nur für Dinge verwendet, die du auswählst: eine Cloud-KI, das Untersuchen einer Website, Downloads unter Einstellungen → Engines, die Update-Prüfung und Feedback-Formulare.

**Welche KI soll ich verwenden?** Ein lokales Modell ist kostenlos und privat, wenn dein PC eine gute Grafikkarte hat. Für Spiele liefert ein Coding-Agent wie Claude Code oder OpenCode die besten Ergebnisse.

**Kopiert es Websites?** Es untersucht, wie eine öffentliche Seite aussieht, und baut deine eigene Version. Verwende den Modus Vollständig nur für deine eigene Website oder für eine, die du untersuchen darfst.

**Ist die Beta sicher?** KI-Code läuft in einem abgeschotteten Fenster oder in einer Sicherheitsbox, und TwinStudio installiert nie selbst etwas. Kein Sicherheitssystem ist perfekt, also baue und starte nur Dinge, die du auf deinem PC ausführen möchtest.

## Weitere Details (auf Englisch)

- [Updates](../../README.md#updates), [Feedback](../../README.md#feedback), [Datenschutz](../../README.md#privacy) und [Sicherheit](../../README.md#safety)
- [Optionale Werkzeuge](../../README.md#optional-tools): Godot, Rust, Unreal Engine 5, Unity 6, REA und Coding-Agenten
- [Aus dem Quellcode bauen](../../README.md#build-from-source)
- Sicherheitsprobleme: [SECURITY.md](../../SECURITY.md)

## Lizenz

Copyright (C) 2026 Turki Al Sudairy. TwinStudio ist freie Software unter der GNU General Public License, nur Version 3 (GPL-3.0-only). Es wird ohne jede Gewährleistung bereitgestellt. Den vollständigen Text findest du in [LICENSE](../../LICENSE). Bestandteile von Drittanbietern sind in [THIRD-PARTY-NOTICES.md](../../THIRD-PARTY-NOTICES.md) aufgeführt.

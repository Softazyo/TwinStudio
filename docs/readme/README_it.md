<div align="center">

[English](../../README.md) · [العربية](README_ar.md) · [Deutsch](README_de.md) · [Español](README_es.md) · [Français](README_fr.md) · **Italiano** · [Português](README_pt.md) · [Türkçe](README_tr.md) · [Русский](README_ru.md) · [Čeština](README_cs.md) · [Eesti](README_et.md) · [ქართული](README_ka.md) · [日本語](README_ja.md) · [한국어](README_ko.md) · [简体中文](README_zh-CN.md) · [繁體中文](README_zh-TW.md) · [ไทย](README_th.md) · [Tiếng Việt](README_vi.md)

<img src="../../assets/glass-mark.png" alt="Logo di TwinStudio" width="200">

# TwinStudio

### Crea i tuoi siti web, app, giochi e strumenti di codice con l'IA, sul tuo PC.

**Descrivilo con parole tue. Scegli quale IA lo costruisce. Conserva ogni versione.**

[![Ultima versione](https://img.shields.io/github/v/release/Softazyo/TwinStudio?include_prereleases&style=flat-square&label=release)](https://github.com/Softazyo/TwinStudio/releases)
[![Licenza: GPL-3.0-only](https://img.shields.io/badge/license-GPL--3.0--only-blue?style=flat-square)](../../LICENSE)
![Windows 10 e 11, 64 bit](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=flat-square&logo=windows&logoColor=white)
![18 lingue](https://img.shields.io/badge/languages-18-8A2BE2?style=flat-square)

**[Scarica la beta](https://github.com/Softazyo/TwinStudio/releases/latest)** · [Tutti i dettagli in inglese](../../README.md)

</div>

> [!NOTE]
> **Beta pubblica.** TwinStudio funziona, ma è ancora giovane. Aspettati qualche imperfezione e segnala quello che trovi (vedi [Feedback](../../README.md#feedback), in inglese).

<div align="center">
<img src="../../docs/assets/screenshots/home.png" alt="La pagina iniziale di TwinStudio: descrivi cosa vuoi costruire, poi scegli Sito web, App, Gioco originale o Strumento di codice" width="1100">
</div>

---

TwinStudio è un'app desktop per Windows con cui creare i tuoi siti web, piccole app, giochi e strumenti di codice con l'IA. Descrivi cosa vuoi, scegli quale IA lo costruisce, e TwinStudio trasforma il risultato in un progetto che puoi vedere in anteprima, confrontare, modificare e conservare in versioni.

L'IA la scegli tu:

- un **modello locale** sul tuo PC (qualsiasi server compatibile con OpenAI, come llama.cpp, LM Studio o Ollama),
- un **modello sulla tua rete di casa**,
- un'**IA cloud** con la tua chiave API (OpenAI, Anthropic, Gemini, NVIDIA o OpenRouter),
- un **agente di programmazione**: Claude Code se ce l'hai, oppure OpenCode, che TwinStudio ti installa con un clic.

## Cosa puoi creare

### Siti web e app

Descrivi una pagina o una piccola app e premi **Avvia build**. Ogni progetto tiene un registro di cosa è successo, quanto tempo ci è voluto, quanti token ha usato l'IA e quanto è costato. Con **Chiedi una modifica** descrivi le modifiche con parole semplici: ogni modifica resta in attesa come bozza finché non scegli **Tieni** o **Scarta**, e qualsiasi versione precedente può essere usata di nuovo.

<div align="center">
<img src="../../docs/assets/screenshots/website-project.png" alt="Un progetto di sito web in TwinStudio: cosa è successo, il piano, la casella delle modifiche, tempo, token e costo" width="900">
<br><sub>La pagina del progetto del sito web di un panificio, costruito da un modello locale.</sub>
<br><br>
<img src="../../docs/assets/screenshots/website-result.png" alt="Il sito web del panificio costruito da TwinStudio: intestazione, benvenuto e menu dei pani con i prezzi" width="720">
<br><sub>La pagina che ha costruito.</sub>
</div>

**Studiare un sito web pubblico.** TwinStudio può guardare una pagina pubblica come la vede un visitatore (schermate, colori, caratteri, layout, titoli) e usarla come obiettivo. Poi confronta la tua build con l'originale e la perfeziona un giro dopo l'altro. La modalità Essenziale conserva solo ciò che un visitatore può vedere. La modalità Completo conserva anche l'HTML e i fogli di stile della pagina, ed è pensata per il tuo sito o per uno che hai il permesso di studiare.

### Giochi: Godot 4, Rust, Unreal Engine 5 e Unity 6

Un gioco costruito da un agente di programmazione è un vero progetto per il suo motore di gioco: un progetto Godot 4, codice Rust con [macroquad](https://macroquad.rs/), un progetto C++ di Unreal Engine 5 o un progetto C# di Unity 6. TwinStudio lo controlla, rimanda all'agente gli eventuali errori da correggere e ti permette di premere **Gioca**. Puoi aggiungere le tue immagini, suoni, modelli 3D e caratteri da far usare all'IA.

<div align="center">
<img src="../../docs/assets/screenshots/game-project.png" alt="Un progetto di gioco Godot: giri di correzione dell'agente, Godot non ha trovato errori, i file del gioco e il pulsante Gioca" width="900">
<br><sub>L'agente ha corretto due errori da solo; poi Godot non ne ha trovati altri.</sub>
<br><br>
<img src="../../docs/assets/screenshots/game-play.png" alt="Star Catcher, un piccolo gioco Godot creato in TwinStudio: un razzo che cattura stelle ed evita rocce" width="640">
<br><sub>Star Catcher, in esecuzione in Godot.</sub>
</div>

### Guardare dentro un software

Con gli strumenti opzionali di [REA](https://github.com/morluto/rea) installati, **Esamina software** ti dice di cosa è fatto un programma: il tipo di file, le protezioni, la firma, le librerie che usa e il motore con cui è stato costruito. Nella modalità **Avanzata** il banco di lavoro elenca ogni funzione, mostra codice leggibile, stringhe, importazioni, byte e chi chiama cosa, e ti permette di chiedere a un'IA locale cosa fa una funzione.

<div align="center">
<img src="../../docs/assets/screenshots/workbench.png" alt="Il banco di lavoro della modalità Avanzata: l'elenco delle funzioni di un programma e un grafico di cosa chiama una funzione e cosa chiama lei" width="900">
<br><sub>Il banco di lavoro mostra cosa chiama una funzione in notepad.exe, e cosa chiama lei.</sub>
</div>

### 18 lingue

English, العربية, Deutsch, Español, Français, Italiano, Português, Türkçe, Русский, Čeština, Eesti, ქართული, 日本語, 한국어, 简体中文, 繁體中文, ไทย e Tiếng Việt. Con l'arabo tutta l'app passa da destra a sinistra.

<div align="center">
<img src="../../docs/assets/screenshots/arabic.png" alt="TwinStudio in arabo, impaginato da destra a sinistra" width="900">
</div>

## Il tuo PC, le tue regole

- **Prima il locale.** I tuoi progetti restano sul tuo PC. Un'IA cloud viene usata solo dopo il tuo consenso, e TwinStudio ti mostra prima cosa verrà inviato.
- **Il codice scritto dall'IA non è affidabile.** Le pagine vengono mostrate in anteprima in una finestra blindata, senza internet e senza accesso ai tuoi file. I giochi vengono controllati e giocati in una scatola di sicurezza (dettagli in [Sicurezza](../../README.md#safety), in inglese).
- **Decidi tu.** L'IA può farti domande prima di costruire, i plugin chiedono prima di ogni chiamata a uno strumento, e niente viene pubblicato o installato senza di te.

<div align="center">
<img src="../../docs/assets/screenshots/settings-ai.png" alt="Impostazioni, Builder IA: IA locali, sulla rete di casa e cloud, e agenti di programmazione" width="440">
<img src="../../docs/assets/screenshots/settings-safety.png" alt="Impostazioni, Sicurezza: domande del builder, modalità automatica, limiti che non cambiano mai e invio al cloud" width="440">
</div>

## Installazione

TwinStudio richiede Windows 10 o 11 (64 bit).

1. Apri la pagina [Releases](https://github.com/Softazyo/TwinStudio/releases) e scarica il `TwinStudio-<version>-win-x64.zip` più recente.
2. Facoltativo ma consigliato: controlla l'impronta del download. In PowerShell esegui `Get-FileHash .\TwinStudio-<version>-win-x64.zip` e confronta il risultato con lo SHA-256 indicato nella pagina della release.
3. Estrai il file dove preferisci ed esegui `TwinStudio.exe`. Lascia gli altri file accanto.

**"PC protetto da Windows."** La beta non ha ancora una firma digitale del codice, quindi Windows SmartScreen potrebbe avvisarti la prima volta. Scegli **Ulteriori informazioni → Esegui comunque** solo se hai scaricato lo zip dalla pagina Releases di questo progetto e la sua impronta corrisponde.

## Domande frequenti

**È gratis?** Sì. TwinStudio è gratuito e open source (GPL-3.0-only). Un'IA locale non costa nulla; un'IA cloud viene addebitata dal suo provider sulla tua chiave, e TwinStudio ti mostra il costo.

**Mi serve una connessione a internet?** Non con un'IA locale. Internet viene usato solo per le cose che scegli tu: un'IA cloud, lo studio di un sito web, i download da Impostazioni → Motori, il controllo degli aggiornamenti e i moduli di feedback.

**Quale IA dovrei usare?** Un modello locale è gratuito e privato se il tuo PC ha una buona scheda grafica. Per i giochi, un agente di programmazione come Claude Code o OpenCode fa il lavoro migliore.

**Copia i siti web?** Studia come appare una pagina pubblica e costruisce la tua versione. Usa la modalità Completo solo per il tuo sito o per uno che hai il permesso di studiare.

**La beta è sicura?** Il codice scritto dall'IA viene eseguito in una finestra blindata o in una scatola di sicurezza, e TwinStudio non installa mai nulla da solo. Nessun sistema di sicurezza è perfetto, quindi costruisci ed esegui solo ciò che ti senti tranquillo di eseguire sul tuo PC.

## Altri dettagli (in inglese)

- [Aggiornamenti](../../README.md#updates), [Feedback](../../README.md#feedback), [Privacy](../../README.md#privacy) e [Sicurezza](../../README.md#safety)
- [Strumenti opzionali](../../README.md#optional-tools): Godot, Rust, Unreal Engine 5, Unity 6, REA e agenti di programmazione
- [Compilare dal sorgente](../../README.md#build-from-source)
- Problemi di sicurezza: [SECURITY.md](../../SECURITY.md)

## Licenza

Copyright (C) 2026 Turki Al Sudairy. TwinStudio è software libero distribuito con la GNU General Public License, solo versione 3 (GPL-3.0-only). Viene fornito senza alcuna garanzia. Il testo completo è in [LICENSE](../../LICENSE). I componenti di terze parti sono elencati in [THIRD-PARTY-NOTICES.md](../../THIRD-PARTY-NOTICES.md).

<div align="center">

**English** · [العربية](docs/readme/README_ar.md) · [Deutsch](docs/readme/README_de.md) · [Español](docs/readme/README_es.md) · [Français](docs/readme/README_fr.md) · [Italiano](docs/readme/README_it.md) · [Português](docs/readme/README_pt.md) · [Türkçe](docs/readme/README_tr.md) · [Русский](docs/readme/README_ru.md) · [Čeština](docs/readme/README_cs.md) · [Eesti](docs/readme/README_et.md) · [ქართული](docs/readme/README_ka.md) · [日本語](docs/readme/README_ja.md) · [한국어](docs/readme/README_ko.md) · [简体中文](docs/readme/README_zh-CN.md) · [繁體中文](docs/readme/README_zh-TW.md) · [ไทย](docs/readme/README_th.md) · [Tiếng Việt](docs/readme/README_vi.md)

<img src="assets/glass-mark.png" alt="TwinStudio logo" width="200">

# TwinStudio

### Make your own websites, apps, games and code tools with AI, on your own PC.

**Describe it in your own words. Choose which AI builds it. Keep every version.**

[![Latest release](https://img.shields.io/github/v/release/Softazyo/TwinStudio?include_prereleases&style=flat-square&label=release)](https://github.com/Softazyo/TwinStudio/releases)
[![License: GPL-3.0-only](https://img.shields.io/badge/license-GPL--3.0--only-blue?style=flat-square)](LICENSE)
[![Windows 10 and 11, 64-bit](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=flat-square&logo=windows&logoColor=white)](#install)
[![18 languages](https://img.shields.io/badge/languages-18-8A2BE2?style=flat-square)](#18-languages)

**[Download the beta](https://github.com/Softazyo/TwinStudio/releases/latest)** · [What it makes](#what-you-can-make) · [Install](#install) · [Privacy and safety](#your-pc-your-rules) · [FAQ](#faq)

</div>

> [!NOTE]
> **Public beta.** TwinStudio works, but it is young. Expect rough edges, and please report what you find (see [Feedback](#feedback)).

<div align="center">
<img src="docs/assets/screenshots/home.png" alt="TwinStudio's start page: describe what you want to build, then pick Website, App, Original game or Code tool" width="1100">
</div>

---

TwinStudio is a Windows desktop app for making your own websites, small apps, games and code tools with AI. You describe what you want, choose which AI builds it, and TwinStudio turns the result into a project you can preview, compare, change and keep in versions.

You choose the AI:

- a **local model** on your own PC (any OpenAI-compatible server, such as llama.cpp, LM Studio or Ollama),
- a **model on your home network**,
- a **cloud AI** with your own API key (OpenAI, Anthropic, Gemini, NVIDIA or OpenRouter),
- a **coding agent**: Claude Code if you have it, or OpenCode, which TwinStudio installs for you in one click.

## What you can make

### Websites and apps

Describe a page or a small app and press **Start build**. Every project keeps a log of what happened, how long it took, how many tokens the AI used and what it cost. **Ask for a change** in plain words: each change waits as a draft until you choose **Keep** or **Discard**, and any older version can be used again.

<div align="center">
<img src="docs/assets/screenshots/website-project.png" alt="A website project in TwinStudio: what happened, the plan, the change box, time, tokens and cost" width="900">
<br><sub>The project page of a bakery website, built by a local model.</sub>
<br><br>
<img src="docs/assets/screenshots/website-result.png" alt="The bakery website TwinStudio built: header, welcome and bread menu with prices" width="720">
<br><sub>The page it built.</sub>
</div>

**Study a public website.** TwinStudio can look at a public page the way a visitor sees it (screenshots, colours, fonts, layout, headings) and use that as a goal. It then compares your build with the original and refines it round by round. Skimmed mode keeps only what a visitor can see. Full mode also keeps the page's HTML and style sheets, and is meant for your own site or one you are allowed to study.

### Games: Godot 4, Rust, Unreal Engine 5 and Unity 6

A game built by a coding agent is a real project for its game engine: a Godot 4 project, Rust code with [macroquad](https://macroquad.rs/), an Unreal Engine 5 C++ project or a Unity 6 C# project. TwinStudio checks it, sends any errors back to the agent to fix, and lets you **Play** it. You can add your own pictures, sounds, 3D models and fonts for the AI to use.

<div align="center">
<img src="docs/assets/screenshots/game-project.png" alt="A Godot game project: fix rounds by the agent, Godot found no errors, the game's files and the Play button" width="900">
<br><sub>The agent fixed two errors on its own; then Godot found none.</sub>
<br><br>
<img src="docs/assets/screenshots/game-play.png" alt="Star Catcher, a small Godot game made in TwinStudio: a rocket catching stars and dodging rocks" width="640">
<br><sub>Star Catcher, playing in Godot.</sub>
</div>

### Look inside software

With the optional [REA](https://github.com/morluto/rea) tools installed, **Inspect software** tells you what a program is made of: its file type, protections, signature, the libraries it uses and the engine it was built with. In **Advanced** mode the workbench lists every function, shows readable code, strings, imports, bytes and who calls what, and lets you ask a local AI what a function does.

<div align="center">
<img src="docs/assets/screenshots/workbench.png" alt="The Advanced workbench: a list of a program's functions and a graph of what calls a function and what it calls" width="900">
<br><sub>The workbench showing what calls a function in notepad.exe, and what it calls.</sub>
</div>

### 18 languages

English, العربية, Deutsch, Español, Français, Italiano, Português, Türkçe, Русский, Čeština, Eesti, ქართული, 日本語, 한국어, 简体中文, 繁體中文, ไทย and Tiếng Việt. Arabic turns the whole app right to left.

<div align="center">
<img src="docs/assets/screenshots/arabic.png" alt="TwinStudio in Arabic, laid out right to left" width="900">
</div>

## Your PC, your rules

- **Local first.** Your projects stay on your PC. A cloud AI is used only after you agree, and TwinStudio shows what will be sent first.
- **AI-made code is untrusted.** Pages preview in a locked-down window with no internet and no access to your files. Games are checked and played in a safety box (details in [Safety](#safety)).
- **You stay in charge.** The AI can ask you questions before it builds, plugins ask before every tool call, and nothing is published or installed without you.

<div align="center">
<img src="docs/assets/screenshots/settings-ai.png" alt="Settings, AI Builders: local, home-network and cloud AIs, and coding agents" width="440">
<img src="docs/assets/screenshots/settings-safety.png" alt="Settings, Safety: builder's questions, Auto mode, limits that never change and cloud sending" width="440">
</div>

## Install

TwinStudio needs Windows 10 or 11 (64-bit).

1. Open the [Releases](https://github.com/Softazyo/TwinStudio/releases) page and download the newest `TwinStudio-<version>-win-x64.zip`.
2. Optional but recommended: check the download's fingerprint. In PowerShell, run `Get-FileHash .\TwinStudio-<version>-win-x64.zip` and compare the result with the SHA-256 shown on the release page.
3. Unzip it anywhere you like and run `TwinStudio.exe`. Keep the other files next to it.

**"Windows protected your PC."** The beta is not code-signed yet, so Windows SmartScreen may warn you the first time. Choose **More info → Run anyway** only if you downloaded the zip from this project's Releases page and its fingerprint matches.

## FAQ

**Is it free?** Yes. TwinStudio is free and open source (GPL-3.0-only). A local AI costs nothing to use; a cloud AI is billed by its provider to your own key, and TwinStudio shows the cost.

**Do I need an internet connection?** Not with a local AI. The internet is used only for things you choose: a cloud AI, studying a website, downloads from Settings → Engines, the update check and feedback forms.

**Which AI should I use?** A local model is free and private if your PC has a good graphics card. For games, a coding agent such as Claude Code or OpenCode does the best work.

**Does it copy websites?** It studies how a public page looks and builds your own version. Use Full mode only for your own site or one you are allowed to study.

**Is the beta safe to run?** AI-made code runs in a locked-down window or a safety box, and TwinStudio never installs anything by itself. No safety system is perfect, so only build and run things you are comfortable running on your PC.

## Updates

TwinStudio does not update itself. The first time it starts, it asks whether it may check GitHub for new versions. If you say yes, it shows a small card when a newer version is out, and **Download** opens that version's release page. You can change this any time under **Settings → General → Updates**, or press **Check now** there.

Checking asks GitHub's public API for this project's release list. GitHub sees your internet address; nothing else is sent.

## Feedback

Use **Help → Feedback → Report a bug** or **Request a feature**. TwinStudio opens GitHub's issue form in your browser with your report filled in, together with the TwinStudio version and Windows version. You read it there and press **Submit**. TwinStudio never sends a report by itself and attaches no logs or files. You need a free GitHub account. If you don't have one, **Save feedback file** saves the report as a text file instead.

To report a **security problem**, please don't open a public issue. See [SECURITY.md](SECURITY.md).

## Privacy

TwinStudio keeps your projects on your PC. It sends something over the internet only when you choose to: a build with a cloud AI (it asks you first and shows what will be sent), a website study, a download from Settings → Engines, the update check, or opening a feedback form. Details are in [PRIVACY.md](PRIVACY.md).

## Safety

AI-made code is treated as untrusted:

- Previews of AI-made pages run in a locked-down window with no access to your files and no internet.
- Coding agents work on a copy of the project. TwinStudio removes links, shortcuts and launcher files from what they return.
- A Godot game is scanned for risky code before Godot runs it. The automatic check then runs it inside a Windows AppContainer, a safety box with no network and no access to your files (see [`sandbox/Sandbox.cs`](sandbox/Sandbox.cs)). **Play** and **Open in Godot** run the game normally, because you chose to run it.
- A Rust game is scanned the same way, and TwinStudio writes its `Cargo.toml` itself, so it can use macroquad and nothing else. It is built offline and run in the same safety box every time, **Play** included, because Rust is native code.
- Unreal and Unity games are native programs too, so they are scanned, built, checked and played only inside the same safety box. Settings → Engines lets you pick the graphics card Godot, Unreal and Unity games play on. Rust games draw with OpenGL, which always uses the card your screen is plugged into; with an NVIDIA card, add the program %TEMP%\twinstudio-rust\play\twinstudio_game.exe in NVIDIA Control Panel (Manage 3D settings → Program settings; it is there after the first Play) and set its “OpenGL rendering GPU” to move them. Every Rust game starts from that one program.
- API keys are stored encrypted with Windows' data protection and never written to project files, logs or exports.
- Plugins (MCP tools) ask you before every tool call.

No safety system is perfect. Only build and run things you are comfortable running on your PC.

## Optional tools

- **Godot 4** for games: download it from Settings → Engines (from Godot's official GitHub releases, checked by its SHA-256), or choose your own copy.
- **Rust** for Rust games: install [rustup](https://rustup.rs/) (the `x86_64-pc-windows-msvc` toolchain) and the Visual Studio C++ build tools ("Desktop development with C++", which includes the Windows SDK). Then **Set up game kit** in Settings → Engines → Rust downloads macroquad and the packages it needs from crates.io, exactly the versions pinned in [`rust-kit/Cargo.lock`](rust-kit/Cargo.lock), each checked by its SHA-256.
- **Unreal Engine 5** for Unreal games: install it with the Epic Games Launcher, plus the Visual Studio C++ build tools, the Windows SDK and the .NET Framework 4.8 SDK. Settings → Engines → Unreal Engine shows what is missing.
- **Unity 6** for Unity games: install a Unity 6 editor with Unity Hub (Windows Build Support (Mono) is included) and activate a Unity licence, such as the free Personal licence.
- **REA** for the Inspect workbench: install it separately, then choose its folder in Settings → Engines if it is not found automatically.
- **OpenCode** as a coding agent: press **Install OpenCode** in Settings → AI Builders → Coding agents (or under a new Game). TwinStudio downloads OpenCode's own Windows program (the 1.x line) from its official GitHub release, checks its SHA-256, and lets it use the AIs you set up in TwinStudio, so no Node.js, PowerShell or separate sign-in is needed.
- **Claude Code** as a coding agent: install it yourself. TwinStudio finds it (and an OpenCode you installed) on your PATH, or you can choose the program in Settings → AI Builders.

## Build from source

You need [Node.js](https://nodejs.org/) 22 or newer, on Windows.

```powershell
npm test
```

The tests take about 3 minutes and need no network.

To make the Windows build:

1. Download the Electron 45 Windows x64 runtime (`electron-v45.x.x-win32-x64.zip` from [Electron's releases](https://github.com/electron/electron/releases)) and unzip it into `release\TwinStudio-win-x64`.
2. Run `npm run package:windows`. It writes the translations, compiles the safety box with the C# compiler that comes with Windows, and copies the app into `release\TwinStudio-win-x64\resources\app`.

See [RELEASING.md](RELEASING.md) for publishing a release.

## License

Copyright (C) 2026 Turki Al Sudairy.

TwinStudio is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License, version 3 only (GPL-3.0-only), as published by the Free Software Foundation. It comes with no warranty. The full text is in [LICENSE](LICENSE).

Third-party parts keep their own licences; they are listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

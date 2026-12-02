# TwinStudio

> **Public beta.** TwinStudio works, but it is young. Expect rough edges, and please report what you find (see [Feedback](#feedback)).

TwinStudio is a Windows desktop app for making your own websites, small apps, games and code tools with AI. You describe what you want, choose which AI builds it, and TwinStudio turns the result into a project you can preview, compare, change and keep in versions.

You can use:

- a **local model** on your own PC (any OpenAI-compatible server, such as llama.cpp, LM Studio or Ollama),
- a **model on your home network**,
- a **cloud AI** with your own API key (OpenAI, Anthropic, Gemini, NVIDIA or OpenRouter),
- a **coding agent** you already have installed (Claude Code or OpenCode).

## What it does

- **Create a project.** Pick Website, App, Original game, Code tool or Start fresh, describe it, and press Start build.
- **Study a public website.** TwinStudio can look at a public page the way a visitor sees it (screenshots, colours, fonts, layout, headings) and use that as a goal. It then compares your build with the original and refines it round by round. Skimmed mode keeps only what a visitor can see. Full mode also keeps the page's HTML and style sheets, and is meant for your own site or one you are allowed to study.
- **Ask for a change.** Type what you want changed. Each change waits as a draft until you choose Keep or Discard, and older versions stay ready to use again.
- **Games in Godot 4, Rust, Unreal Engine 5 or Unity 6.** A game built by a coding agent is a Godot 4 project, Rust code with [macroquad](https://macroquad.rs/), an Unreal Engine 5 C++ project or a Unity 6 C# project, picked under Game engine when you create it. TwinStudio checks it, sends errors back to the agent to fix, and lets you Play it (or open a Godot game in the Godot editor).
- **Inspect software.** With the optional [REA](#optional-tools) tools installed, Advanced mode adds a workbench for looking inside programs.
- **18 languages,** including Arabic (right to left).

## Install

TwinStudio needs Windows 10 or 11 (64-bit).

1. Open the [Releases](../../releases) page and download the newest `TwinStudio-<version>-win-x64.zip`.
2. Optional but recommended: check the download's fingerprint. In PowerShell, run `Get-FileHash .\TwinStudio-<version>-win-x64.zip` and compare the result with the SHA-256 shown on the release page.
3. Unzip it anywhere you like and run `TwinStudio.exe`. Keep the other files next to it.

**"Windows protected your PC."** The beta is not code-signed yet, so Windows SmartScreen may warn you the first time. Choose **More info → Run anyway** only if you downloaded the zip from this project's Releases page and its fingerprint matches.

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
- **Claude Code** or **OpenCode** as coding agents: install them yourself. TwinStudio finds them on your PATH, or you can choose the program in Settings → AI Builders.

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

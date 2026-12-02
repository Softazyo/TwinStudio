# Security

TwinStudio runs code written by AI, so security reports matter a lot to this project. Thank you for taking the time.

## Reporting a problem

Please **do not** open a public issue for a security problem. Use GitHub's private report instead: on this repository, open **Security → Report a vulnerability**. Only the maintainers can see it.

Please include:

- what an attacker could do, and what they need (for example "an AI-made Godot project that…", "a website that…"),
- the smallest steps or file content that show it,
- the TwinStudio version (the name of the release you downloaded).

You will get an answer as soon as possible. Once a fix is out, we are happy to credit you in the release notes if you like.

## What is in scope

TwinStudio's main promises, and the most useful places to look:

| Promise | Where |
| --- | --- |
| The window cannot reach Node, and every request from it is checked in the main process | `main.mjs`, `preload.cjs` |
| AI-made pages in the preview cannot reach your files, the network or downloads | `site-serve.mjs`, `main.mjs` |
| Coding agents stay in their copy of the project, and what they return is cleaned | `agents.mjs` |
| An AI-made Godot game cannot run programs, use the network, load native code or touch files outside its project during the automatic check | `godot.mjs` (static scan), `sandbox/Sandbox.cs` (AppContainer) |
| Plugins run only after your confirmation, and every tool call is approved | `plugins.mjs` |
| Downloads come only from pinned sources and are checked by SHA-256 | `engines.mjs` |
| Website studies reach only public HTTPS addresses | `study-website.mjs`, `website.mjs` |
| API keys never reach the window, logs, project files or child processes | `main.mjs`, `plugins.mjs`, `engines.mjs` |

**Not in scope:** what a game does after you press **Play** or **Open in Godot** (you chose to run it), what a cloud AI provider does with what you send it, and problems in Electron, Chromium or Godot themselves (please report those upstream).

## Supported versions

Only the newest release gets security fixes during the beta.

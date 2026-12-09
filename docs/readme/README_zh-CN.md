<div align="center">

[English](../../README.md) · [العربية](README_ar.md) · [Deutsch](README_de.md) · [Español](README_es.md) · [Français](README_fr.md) · [Italiano](README_it.md) · [Português](README_pt.md) · [Türkçe](README_tr.md) · [Русский](README_ru.md) · [Čeština](README_cs.md) · [Eesti](README_et.md) · [ქართული](README_ka.md) · [日本語](README_ja.md) · [한국어](README_ko.md) · **简体中文** · [繁體中文](README_zh-TW.md) · [ไทย](README_th.md) · [Tiếng Việt](README_vi.md)

<img src="../../assets/glass-mark.png" alt="TwinStudio 标志" width="200">

# TwinStudio

### 在你自己的电脑上，用 AI 制作属于你的网站、应用、游戏和代码工具。

**用你自己的话描述。选择由哪个 AI 来做。保留每一个版本。**

[![最新版本](https://img.shields.io/github/v/release/Softazyo/TwinStudio?include_prereleases&style=flat-square&label=release)](https://github.com/Softazyo/TwinStudio/releases)
[![许可证：GPL-3.0-only](https://img.shields.io/badge/license-GPL--3.0--only-blue?style=flat-square)](../../LICENSE)
![Windows 10 和 11，64 位](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=flat-square&logo=windows&logoColor=white)
![18 种语言](https://img.shields.io/badge/languages-18-8A2BE2?style=flat-square)

**[下载测试版](https://github.com/Softazyo/TwinStudio/releases/latest)** · [完整英文说明](../../README.md)

</div>

> [!NOTE]
> **公开测试版。** TwinStudio 可以正常使用，但还很年轻。难免有不完善的地方，发现问题请告诉我们（见 [反馈](../../README.md#feedback)，英文）。

<div align="center">
<img src="../../docs/assets/screenshots/home.png" alt="TwinStudio 的开始页面：描述你想做的东西，然后选择网站、应用、原创游戏或代码工具" width="1100">
</div>

---

TwinStudio 是一款 Windows 桌面应用，可以用 AI 制作属于你自己的网站、小应用、游戏和代码工具。你描述想要什么，选择由哪个 AI 来做，TwinStudio 会把结果变成一个项目，你可以预览、比较、修改，并按版本保存。

AI 由你来选：

- 你自己电脑上的**本地模型**（任何兼容 OpenAI 的服务器，例如 llama.cpp、LM Studio 或 Ollama），
- **家庭网络中的模型**，
- 使用你自己 API 密钥的**云端 AI**（OpenAI、Anthropic、Gemini、NVIDIA 或 OpenRouter），
- **编程代理**：你已有的 Claude Code，或由 TwinStudio 一键为你安装的 OpenCode。

## 可以做什么

### 网站和应用

描述一个页面或一个小应用，然后按 **开始构建**。每个项目都会记录发生了什么、用了多长时间、AI 用了多少 token 以及花了多少钱。用平常的话 **提出修改**：每次修改都会先作为草稿等待，直到你选择 **保留** 或 **放弃**，任何旧版本都可以重新使用。

<div align="center">
<img src="../../docs/assets/screenshots/website-project.png" alt="TwinStudio 中的网站项目：发生了什么、计划、修改输入框、时间、token 和费用" width="900">
<br><sub>一个面包店网站的项目页面，由本地模型制作。</sub>
<br><br>
<img src="../../docs/assets/screenshots/website-result.png" alt="TwinStudio 制作的面包店网站：页眉、欢迎语和带价格的面包菜单" width="720">
<br><sub>它做出的页面。</sub>
</div>

**分析一个公开网站。** TwinStudio 可以像访客那样查看一个公开页面（截图、颜色、字体、布局、标题），并把它当作目标。然后它会把你的作品和原网站进行比较，一轮一轮地改进。速览模式只保留访客能看到的内容。完整模式还会保留页面的 HTML 和样式表，适用于你自己的网站或你获准分析的网站。

### 游戏：Godot 4、Rust、Unreal Engine 5 和 Unity 6

由编程代理制作的游戏，是对应游戏引擎的真正项目：Godot 4 项目、使用 [macroquad](https://macroquad.rs/) 的 Rust 代码、Unreal Engine 5 C++ 项目或 Unity 6 C# 项目。TwinStudio 会检查它，把错误发回给代理去修复，并让你 **运行游戏**。你还可以加入自己的图片、声音、3D 模型和字体供 AI 使用。

<div align="center">
<img src="../../docs/assets/screenshots/game-project.png" alt="一个 Godot 游戏项目：代理的修复轮次、Godot 没有发现错误、游戏文件和运行游戏按钮" width="900">
<br><sub>代理自己修好了两个错误，之后 Godot 一个错误也没发现。</sub>
<br><br>
<img src="../../docs/assets/screenshots/game-play.png" alt="Star Catcher，在 TwinStudio 中制作的一款小型 Godot 游戏：一枚火箭接星星、躲石头" width="640">
<br><sub>正在 Godot 中运行的 Star Catcher。</sub>
</div>

### 看看软件的内部

安装可选的 [REA](https://github.com/morluto/rea) 工具后，**检查软件** 会告诉你一个程序是由什么组成的：文件类型、保护措施、签名、使用的库以及构建它所用的引擎。在 **高级** 模式下，工作台会列出每个函数，显示易读的代码、字符串、导入、字节以及谁调用了什么，还可以让本地 AI 解释某个函数的作用。

<div align="center">
<img src="../../docs/assets/screenshots/workbench.png" alt="高级模式的工作台：程序的函数列表，以及一个函数被谁调用、它又调用了什么的关系图" width="900">
<br><sub>工作台显示 notepad.exe 中某个函数被谁调用，以及它调用了什么。</sub>
</div>

### 18 种语言

English, العربية, Deutsch, Español, Français, Italiano, Português, Türkçe, Русский, Čeština, Eesti, ქართული, 日本語, 한국어, 简体中文, 繁體中文, ไทย 和 Tiếng Việt。选择阿拉伯语时，整个应用会变为从右到左显示。

<div align="center">
<img src="../../docs/assets/screenshots/arabic.png" alt="阿拉伯语界面的 TwinStudio，从右到左排列" width="900">
</div>

## 你的电脑，你说了算

- **本地优先。** 你的项目保存在你自己的电脑上。只有在你同意之后才会使用云端 AI，而且 TwinStudio 会先显示要发送的内容。
- **AI 写的代码不被信任。** 页面在一个受限的窗口中预览，没有网络，也无法访问你的文件。游戏在安全箱中检查和运行（详见 [安全](../../README.md#safety)，英文）。
- **一切由你掌控。** AI 可以在构建前向你提问，插件在每次调用工具前都会先询问，没有你的同意，什么都不会被发布或安装。

<div align="center">
<img src="../../docs/assets/screenshots/settings-ai.png" alt="设置，AI 构建方：本地、家庭网络和云端 AI，以及编程代理" width="440">
<img src="../../docs/assets/screenshots/settings-safety.png" alt="设置，安全：构建方的提问、自动模式、永不改变的限制和云端发送" width="440">
</div>

## 安装

TwinStudio 需要 Windows 10 或 11（64 位）。

1. 打开 [Releases](https://github.com/Softazyo/TwinStudio/releases) 页面，下载最新的 `TwinStudio-<version>-win-x64.zip`。
2. 可选但推荐：检查下载文件的指纹。在 PowerShell 中运行 `Get-FileHash .\TwinStudio-<version>-win-x64.zip`，并把结果与发布页面上显示的 SHA-256 进行比较。
3. 解压到你喜欢的任何位置，然后运行 `TwinStudio.exe`。请把其他文件和它放在一起。

**“Windows 已保护你的电脑”** 测试版还没有代码签名，因此第一次运行时 Windows SmartScreen 可能会发出警告。只有当 zip 是从本项目的 Releases 页面下载、并且指纹一致时，才选择 **更多信息 → 仍要运行**。

## 常见问题

**免费吗？** 是的。TwinStudio 是免费的开源软件（GPL-3.0-only）。使用本地 AI 不花钱；云端 AI 由其提供商向你自己的密钥收费，TwinStudio 会显示费用。

**需要联网吗？** 使用本地 AI 时不需要。只有你选择的功能才会用到网络：云端 AI、分析网站、从 设置 → 引擎 下载、检查更新和反馈表单。

**我该用哪个 AI？** 如果你的电脑有一块不错的显卡，本地模型既免费又私密。做游戏时，Claude Code 或 OpenCode 这样的编程代理效果最好。

**它会复制网站吗？** 它会分析公开页面的外观，然后做出你自己的版本。完整模式只用于你自己的网站或你获准分析的网站。

**运行测试版安全吗？** AI 写的代码在受限的窗口或安全箱中运行，TwinStudio 从不自行安装任何东西。没有完美的安全系统，所以只构建和运行你愿意在自己电脑上运行的东西。

## 更多详情（英文）

- [更新](../../README.md#updates)、[反馈](../../README.md#feedback)、[隐私](../../README.md#privacy) 和 [安全](../../README.md#safety)
- [可选工具](../../README.md#optional-tools)：Godot、Rust、Unreal Engine 5、Unity 6、REA 和编程代理
- [从源代码构建](../../README.md#build-from-source)
- 安全问题：[SECURITY.md](../../SECURITY.md)

## 许可证

Copyright (C) 2026 Turki Al Sudairy. TwinStudio 是自由软件，采用 GNU 通用公共许可证第 3 版（仅限第 3 版，GPL-3.0-only）发布。本软件不提供任何担保。完整文本见 [LICENSE](../../LICENSE)。第三方组件列在 [THIRD-PARTY-NOTICES.md](../../THIRD-PARTY-NOTICES.md) 中。

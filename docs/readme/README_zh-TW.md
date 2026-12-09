<div align="center">

[English](../../README.md) · [العربية](README_ar.md) · [Deutsch](README_de.md) · [Español](README_es.md) · [Français](README_fr.md) · [Italiano](README_it.md) · [Português](README_pt.md) · [Türkçe](README_tr.md) · [Русский](README_ru.md) · [Čeština](README_cs.md) · [Eesti](README_et.md) · [ქართული](README_ka.md) · [日本語](README_ja.md) · [한국어](README_ko.md) · [简体中文](README_zh-CN.md) · **繁體中文** · [ไทย](README_th.md) · [Tiếng Việt](README_vi.md)

<img src="../../assets/glass-mark.png" alt="TwinStudio 標誌" width="200">

# TwinStudio

### 在你自己的電腦上，用 AI 打造屬於你的網站、應用程式、遊戲和程式碼工具。

**用你自己的話描述。選擇由哪個 AI 來做。保留每一個版本。**

[![最新版本](https://img.shields.io/github/v/release/Softazyo/TwinStudio?include_prereleases&style=flat-square&label=release)](https://github.com/Softazyo/TwinStudio/releases)
[![授權條款：GPL-3.0-only](https://img.shields.io/badge/license-GPL--3.0--only-blue?style=flat-square)](../../LICENSE)
![Windows 10 和 11，64 位元](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=flat-square&logo=windows&logoColor=white)
![18 種語言](https://img.shields.io/badge/languages-18-8A2BE2?style=flat-square)

**[下載測試版](https://github.com/Softazyo/TwinStudio/releases/latest)** · [完整英文說明](../../README.md)

</div>

> [!NOTE]
> **公開測試版。** TwinStudio 可以正常使用，但還很年輕。難免有不完善的地方，發現問題請告訴我們（見 [意見回饋](../../README.md#feedback)，英文）。

<div align="center">
<img src="../../docs/assets/screenshots/home.png" alt="TwinStudio 的開始頁面：描述你想做的東西，然後選擇網站、應用程式、原創遊戲或程式碼工具" width="1100">
</div>

---

TwinStudio 是一款 Windows 桌面應用程式，可以用 AI 打造屬於你自己的網站、小型應用程式、遊戲和程式碼工具。你描述想要什麼，選擇由哪個 AI 來做，TwinStudio 會把結果變成一個專案，你可以預覽、比較、修改，並依版本保存。

AI 由你來選：

- 你自己電腦上的**本機模型**（任何相容 OpenAI 的伺服器，例如 llama.cpp、LM Studio 或 Ollama），
- **家用網路中的模型**，
- 使用你自己 API 金鑰的**雲端 AI**（OpenAI、Anthropic、Gemini、NVIDIA 或 OpenRouter），
- **程式設計代理**：你已有的 Claude Code，或由 TwinStudio 一鍵為你安裝的 OpenCode。

## 可以做什麼

### 網站和應用程式

描述一個頁面或一個小型應用程式，然後按 **開始建置**。每個專案都會記錄發生了什麼、花了多少時間、AI 用了多少 token 以及花了多少錢。用平常的話 **提出修改**：每次修改都會先以草稿等待，直到你選擇 **保留** 或 **捨棄**，任何舊版本都可以再次使用。

<div align="center">
<img src="../../docs/assets/screenshots/website-project.png" alt="TwinStudio 中的網站專案：發生了什麼、計畫、修改輸入框、時間、token 和費用" width="900">
<br><sub>一個麵包店網站的專案頁面，由本機模型打造。</sub>
<br><br>
<img src="../../docs/assets/screenshots/website-result.png" alt="TwinStudio 打造的麵包店網站：頁首、歡迎詞和附價格的麵包菜單" width="720">
<br><sub>它做出的頁面。</sub>
</div>

**分析一個公開網站。** TwinStudio 可以像訪客那樣查看一個公開頁面（螢幕截圖、顏色、字型、版面、標題），並把它當作目標。接著它會把你的作品和原網站比較，一輪一輪地改進。速覽模式只保留訪客看得到的內容。完整模式還會保留頁面的 HTML 和樣式表，適用於你自己的網站或你獲准分析的網站。

### 遊戲：Godot 4、Rust、Unreal Engine 5 和 Unity 6

由程式設計代理打造的遊戲，是對應遊戲引擎的真正專案：Godot 4 專案、使用 [macroquad](https://macroquad.rs/) 的 Rust 程式碼、Unreal Engine 5 C++ 專案或 Unity 6 C# 專案。TwinStudio 會檢查它，把錯誤傳回給代理修正，並讓你 **執行遊戲**。你也可以加入自己的圖片、聲音、3D 模型和字型供 AI 使用。

<div align="center">
<img src="../../docs/assets/screenshots/game-project.png" alt="一個 Godot 遊戲專案：代理的修正回合、Godot 沒有發現錯誤、遊戲檔案和執行遊戲按鈕" width="900">
<br><sub>代理自己修好了兩個錯誤，之後 Godot 一個錯誤也沒發現。</sub>
<br><br>
<img src="../../docs/assets/screenshots/game-play.png" alt="Star Catcher，在 TwinStudio 中打造的小型 Godot 遊戲：一枚火箭接星星、閃石頭" width="640">
<br><sub>正在 Godot 中執行的 Star Catcher。</sub>
</div>

### 看看軟體的內部

安裝選用的 [REA](https://github.com/morluto/rea) 工具後，**檢查軟體** 會告訴你一個程式是由什麼組成的：檔案類型、保護機制、簽章、使用的程式庫以及建置它所用的引擎。在 **進階** 模式下，工作台會列出每個函式，顯示易讀的程式碼、字串、匯入、位元組以及誰呼叫了什麼，還可以請本機 AI 說明某個函式的作用。

<div align="center">
<img src="../../docs/assets/screenshots/workbench.png" alt="進階模式的工作台：程式的函式清單，以及一個函式被誰呼叫、它又呼叫了什麼的關係圖" width="900">
<br><sub>工作台顯示 notepad.exe 中某個函式被誰呼叫，以及它呼叫了什麼。</sub>
</div>

### 18 種語言

English, العربية, Deutsch, Español, Français, Italiano, Português, Türkçe, Русский, Čeština, Eesti, ქართული, 日本語, 한국어, 简体中文, 繁體中文, ไทย 和 Tiếng Việt。選擇阿拉伯文時，整個應用程式會改為由右至左顯示。

<div align="center">
<img src="../../docs/assets/screenshots/arabic.png" alt="阿拉伯文介面的 TwinStudio，由右至左排列" width="900">
</div>

## 你的電腦，你說了算

- **本機優先。** 你的專案保存在你自己的電腦上。只有在你同意之後才會使用雲端 AI，而且 TwinStudio 會先顯示要傳送的內容。
- **AI 寫的程式碼不受信任。** 頁面在一個受限的視窗中預覽，沒有網路，也無法存取你的檔案。遊戲在安全箱中檢查和執行（詳見 [安全](../../README.md#safety)，英文）。
- **一切由你掌控。** AI 可以在建置前向你提問，外掛在每次呼叫工具前都會先詢問，沒有你的同意，什麼都不會被發布或安裝。

<div align="center">
<img src="../../docs/assets/screenshots/settings-ai.png" alt="設定，AI 建置工具：本機、家用網路和雲端 AI，以及程式設計代理" width="440">
<img src="../../docs/assets/screenshots/settings-safety.png" alt="設定，安全：建置工具的提問、自動模式、永不改變的限制和雲端傳送" width="440">
</div>

## 安裝

TwinStudio 需要 Windows 10 或 11（64 位元）。

1. 開啟 [Releases](https://github.com/Softazyo/TwinStudio/releases) 頁面，下載最新的 `TwinStudio-<version>-win-x64.zip`。
2. 選用但建議：檢查下載檔案的指紋。在 PowerShell 中執行 `Get-FileHash .\TwinStudio-<version>-win-x64.zip`，並把結果與發行頁面上顯示的 SHA-256 比較。
3. 解壓縮到你喜歡的任何位置，然後執行 `TwinStudio.exe`。請把其他檔案和它放在一起。

**「Windows 已保護您的電腦」** 測試版還沒有程式碼簽章，所以第一次執行時 Windows SmartScreen 可能會發出警告。只有當 zip 是從本專案的 Releases 頁面下載、而且指紋相符時，才選擇 **其他資訊 → 仍要執行**。

## 常見問題

**免費嗎？** 是的。TwinStudio 是免費的開放原始碼軟體（GPL-3.0-only）。使用本機 AI 不用花錢；雲端 AI 由其供應商向你自己的金鑰收費，TwinStudio 會顯示費用。

**需要連上網路嗎？** 使用本機 AI 時不需要。只有你選擇的功能才會用到網路：雲端 AI、分析網站、從 設定 → 引擎 下載、檢查更新和意見回饋表單。

**我該用哪個 AI？** 如果你的電腦有一張不錯的顯示卡，本機模型既免費又保有隱私。做遊戲時，Claude Code 或 OpenCode 這類程式設計代理效果最好。

**它會複製網站嗎？** 它會分析公開頁面的外觀，然後做出你自己的版本。完整模式只用於你自己的網站或你獲准分析的網站。

**執行測試版安全嗎？** AI 寫的程式碼在受限的視窗或安全箱中執行，TwinStudio 從不自行安裝任何東西。沒有完美的安全系統，所以只建置和執行你願意在自己電腦上執行的東西。

## 更多詳情（英文）

- [更新](../../README.md#updates)、[意見回饋](../../README.md#feedback)、[隱私權](../../README.md#privacy) 和 [安全](../../README.md#safety)
- [選用工具](../../README.md#optional-tools)：Godot、Rust、Unreal Engine 5、Unity 6、REA 和程式設計代理
- [從原始碼建置](../../README.md#build-from-source)
- 安全性問題：[SECURITY.md](../../SECURITY.md)

## 授權條款

Copyright (C) 2026 Turki Al Sudairy. TwinStudio 是自由軟體，依 GNU 通用公共授權條款第 3 版（僅限第 3 版，GPL-3.0-only）發布。本軟體不提供任何擔保。完整條文見 [LICENSE](../../LICENSE)。第三方元件列於 [THIRD-PARTY-NOTICES.md](../../THIRD-PARTY-NOTICES.md)。

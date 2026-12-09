<div align="center">

[English](../../README.md) · [العربية](README_ar.md) · [Deutsch](README_de.md) · [Español](README_es.md) · [Français](README_fr.md) · [Italiano](README_it.md) · [Português](README_pt.md) · [Türkçe](README_tr.md) · [Русский](README_ru.md) · [Čeština](README_cs.md) · [Eesti](README_et.md) · [ქართული](README_ka.md) · **日本語** · [한국어](README_ko.md) · [简体中文](README_zh-CN.md) · [繁體中文](README_zh-TW.md) · [ไทย](README_th.md) · [Tiếng Việt](README_vi.md)

<img src="../../assets/glass-mark.png" alt="TwinStudio のロゴ" width="200">

# TwinStudio

### 自分の PC で、AI を使って自分だけの Web サイト、アプリ、ゲーム、コードツールを作れます。

**自分の言葉で説明する。作る AI を選ぶ。すべてのバージョンを残す。**

[![最新リリース](https://img.shields.io/github/v/release/Softazyo/TwinStudio?include_prereleases&style=flat-square&label=release)](https://github.com/Softazyo/TwinStudio/releases)
[![ライセンス: GPL-3.0-only](https://img.shields.io/badge/license-GPL--3.0--only-blue?style=flat-square)](../../LICENSE)
![Windows 10 と 11、64 ビット](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=flat-square&logo=windows&logoColor=white)
![18 言語](https://img.shields.io/badge/languages-18-8A2BE2?style=flat-square)

**[ベータ版をダウンロード](https://github.com/Softazyo/TwinStudio/releases/latest)** · [英語の詳しい説明](../../README.md)

</div>

> [!NOTE]
> **公開ベータ版です。** TwinStudio は動作しますが、まだ生まれたばかりです。粗い部分があるかもしれません。見つけたことはぜひ報告してください（[フィードバック](../../README.md#feedback) を参照、英語）。

<div align="center">
<img src="../../docs/assets/screenshots/home.png" alt="TwinStudio のスタートページ: 作りたいものを説明して、Web サイト、アプリ、オリジナルゲーム、コードツールから選びます" width="1100">
</div>

---

TwinStudio は、AI を使って自分だけの Web サイト、小さなアプリ、ゲーム、コードツールを作るための Windows デスクトップアプリです。作りたいものを説明し、作る AI を選ぶと、TwinStudio がその結果をプロジェクトにします。プロジェクトはプレビュー、比較、変更ができ、バージョンごとに残せます。

使う AI は自分で選べます:

- 自分の PC 上の **ローカルモデル**（llama.cpp、LM Studio、Ollama など、OpenAI 互換のサーバーなら何でも）
- **自宅のネットワーク上のモデル**
- 自分の API キーで使う **クラウド AI**（OpenAI、Anthropic、Gemini、NVIDIA、OpenRouter）
- **コーディングエージェント**：お持ちなら Claude Code、または TwinStudio がワンクリックでインストールする OpenCode

## 作れるもの

### Web サイトとアプリ

ページや小さなアプリを説明して **ビルド開始** を押します。どのプロジェクトにも、何が起きたか、どれだけ時間がかかったか、AI が使ったトークン数、かかった費用の記録が残ります。普段の言葉で **変更を依頼** できます。変更はそれぞれ、**残す** か **破棄** を選ぶまで下書きとして待機し、古いバージョンもいつでも使い直せます。

<div align="center">
<img src="../../docs/assets/screenshots/website-project.png" alt="TwinStudio の Web サイトプロジェクト: 起きたこと、計画、変更の入力欄、時間、トークン、費用" width="900">
<br><sub>ローカルモデルが作ったパン屋の Web サイトのプロジェクトページ。</sub>
<br><br>
<img src="../../docs/assets/screenshots/website-result.png" alt="TwinStudio が作ったパン屋の Web サイト: ヘッダー、あいさつ、価格付きのパンのメニュー" width="720">
<br><sub>作られたページ。</sub>
</div>

**公開 Web サイトを調査する。** TwinStudio は、公開ページを訪問者と同じように見て（スクリーンショット、色、フォント、レイアウト、見出し）、それを目標にできます。そのうえで、作ったものと元のページを比べ、何回かに分けて仕上げていきます。ライト モードでは、訪問者に見えるものだけを残します。フル モードでは、ページの HTML とスタイルシートも残します。こちらは自分のサイトか、調査が許可されているサイト向けです。

### ゲーム: Godot 4、Rust、Unreal Engine 5、Unity 6

コーディングエージェントが作るゲームは、そのゲームエンジン用の本物のプロジェクトです。Godot 4 プロジェクト、[macroquad](https://macroquad.rs/) を使った Rust のコード、Unreal Engine 5 の C++ プロジェクト、または Unity 6 の C# プロジェクトになります。TwinStudio はそれをチェックし、エラーがあればエージェントに送り返して直させ、**プレイ** できるようにします。AI に使わせたい自分の画像、サウンド、3D モデル、フォントを追加することもできます。

<div align="center">
<img src="../../docs/assets/screenshots/game-project.png" alt="Godot のゲームプロジェクト: エージェントによる修正の回、Godot がエラーなしと判定、ゲームのファイル、プレイ ボタン" width="900">
<br><sub>エージェントが 2 つのエラーを自分で直し、その後 Godot はエラーを見つけませんでした。</sub>
<br><br>
<img src="../../docs/assets/screenshots/game-play.png" alt="TwinStudio で作った小さな Godot ゲーム Star Catcher: 星を集めて岩をよけるロケット" width="640">
<br><sub>Godot で遊んでいる Star Catcher。</sub>
</div>

### ソフトウェアの中を見る

オプションの [REA](https://github.com/morluto/rea) ツールをインストールすると、**ソフトウェアを調査** で、プログラムが何でできているかがわかります。ファイルの種類、保護、署名、使っているライブラリ、作るのに使われたエンジンなどです。**詳細** モードでは、ワークベンチがすべての関数を一覧にし、読みやすいコード、文字列、インポート、バイト、どこが何を呼び出しているかを表示します。関数が何をしているかをローカル AI に質問することもできます。

<div align="center">
<img src="../../docs/assets/screenshots/workbench.png" alt="詳細モードのワークベンチ: プログラムの関数の一覧と、ある関数を呼び出すものとその関数が呼び出すもののグラフ" width="900">
<br><sub>notepad.exe のある関数を呼び出すものと、その関数が呼び出すものを表示しているワークベンチ。</sub>
</div>

### 18 の言語

English, العربية, Deutsch, Español, Français, Italiano, Português, Türkçe, Русский, Čeština, Eesti, ქართული, 日本語, 한국어, 简体中文, 繁體中文, ไทย, Tiếng Việt に対応しています。アラビア語にすると、アプリ全体が右から左の表示になります。

<div align="center">
<img src="../../docs/assets/screenshots/arabic.png" alt="アラビア語で右から左に表示された TwinStudio" width="900">
</div>

## あなたの PC、あなたのルール

- **ローカルが基本。** プロジェクトは自分の PC に残ります。クラウド AI は同意したときだけ使われ、TwinStudio は送る内容を先に表示します。
- **AI が作ったコードは信頼しない前提です。** ページは、インターネットにもファイルにもアクセスできない、制限されたウィンドウでプレビューされます。ゲームは安全ボックスの中でチェックされ、遊ばれます（詳しくは [安全](../../README.md#safety) を参照、英語）。
- **決めるのはあなたです。** AI は作る前に質問することができ、プラグインはツールを呼び出すたびに確認し、あなたの許可なしに公開やインストールが行われることはありません。

<div align="center">
<img src="../../docs/assets/screenshots/settings-ai.png" alt="設定、AI ビルダー: ローカル、自宅ネットワーク、クラウドの AI と、コーディングエージェント" width="440">
<img src="../../docs/assets/screenshots/settings-safety.png" alt="設定、安全: ビルダーからの質問、自動モード、変わらない上限、クラウドへの送信" width="440">
</div>

## インストール

TwinStudio には Windows 10 または 11（64 ビット）が必要です。

1. [Releases](https://github.com/Softazyo/TwinStudio/releases) ページを開き、最新の `TwinStudio-<version>-win-x64.zip` をダウンロードします。
2. 任意ですがおすすめ: ダウンロードしたファイルの指紋を確認します。PowerShell で `Get-FileHash .\TwinStudio-<version>-win-x64.zip` を実行し、結果をリリースページに表示されている SHA-256 と比べます。
3. 好きな場所に展開して `TwinStudio.exe` を実行します。ほかのファイルも同じ場所に置いたままにしてください。

**「Windows によって PC が保護されました」** ベータ版はまだコード署名されていないため、初回は Windows SmartScreen が警告することがあります。この zip をこのプロジェクトの Releases ページからダウンロードし、指紋が一致した場合にだけ、**詳細情報 → 実行** を選んでください。

## よくある質問

**無料ですか？** はい。TwinStudio は無料のオープンソースです（GPL-3.0-only）。ローカル AI は使っても費用がかかりません。クラウド AI はそのプロバイダーから自分のキーに対して請求され、TwinStudio はその費用を表示します。

**インターネット接続は必要ですか？** ローカル AI なら不要です。インターネットは自分で選んだことにだけ使われます: クラウド AI、Web サイトの調査、設定 → エンジン からのダウンロード、アップデートの確認、フィードバックのフォーム。

**どの AI を使えばよいですか？** PC に性能の良いグラフィックカードがあれば、ローカルモデルは無料でプライバシーも守れます。ゲームには、Claude Code や OpenCode などのコーディングエージェントがいちばん良い仕事をします。

**Web サイトをコピーするのですか？** 公開ページの見た目を調べて、自分のバージョンを作ります。フル モードは、自分のサイトか、調査が許可されているサイトにだけ使ってください。

**ベータ版を実行しても安全ですか？** AI が作ったコードは、制限されたウィンドウか安全ボックスの中で動き、TwinStudio が勝手に何かをインストールすることはありません。完璧な安全システムはないので、自分の PC で動かしても構わないと思えるものだけを作って実行してください。

## さらに詳しく（英語）

- [アップデート](../../README.md#updates)、[フィードバック](../../README.md#feedback)、[プライバシー](../../README.md#privacy)、[安全](../../README.md#safety)
- [オプションのツール](../../README.md#optional-tools): Godot、Rust、Unreal Engine 5、Unity 6、REA、コーディングエージェント
- [ソースからビルド](../../README.md#build-from-source)
- セキュリティの問題: [SECURITY.md](../../SECURITY.md)

## ライセンス

Copyright (C) 2026 Turki Al Sudairy. TwinStudio は、GNU General Public License バージョン 3 のみ（GPL-3.0-only）のもとで提供されるフリーソフトウェアです。保証は一切ありません。全文は [LICENSE](../../LICENSE) にあります。サードパーティの部品は [THIRD-PARTY-NOTICES.md](../../THIRD-PARTY-NOTICES.md) に記載されています。

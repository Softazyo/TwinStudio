<div align="center">

[English](../../README.md) · [العربية](README_ar.md) · [Deutsch](README_de.md) · [Español](README_es.md) · [Français](README_fr.md) · [Italiano](README_it.md) · [Português](README_pt.md) · [Türkçe](README_tr.md) · [Русский](README_ru.md) · [Čeština](README_cs.md) · [Eesti](README_et.md) · [ქართული](README_ka.md) · [日本語](README_ja.md) · **한국어** · [简体中文](README_zh-CN.md) · [繁體中文](README_zh-TW.md) · [ไทย](README_th.md) · [Tiếng Việt](README_vi.md)

<img src="../../assets/glass-mark.png" alt="TwinStudio 로고" width="200">

# TwinStudio

### 내 PC에서 AI로 나만의 웹사이트, 앱, 게임, 코드 도구를 만드세요.

**내 말로 설명하세요. 만들 AI를 고르세요. 모든 버전을 남겨 두세요.**

[![최신 릴리스](https://img.shields.io/github/v/release/Softazyo/TwinStudio?include_prereleases&style=flat-square&label=release)](https://github.com/Softazyo/TwinStudio/releases)
[![라이선스: GPL-3.0-only](https://img.shields.io/badge/license-GPL--3.0--only-blue?style=flat-square)](../../LICENSE)
![Windows 10 및 11, 64비트](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=flat-square&logo=windows&logoColor=white)
![18개 언어](https://img.shields.io/badge/languages-18-8A2BE2?style=flat-square)

**[베타 다운로드](https://github.com/Softazyo/TwinStudio/releases/latest)** · [영어로 된 자세한 설명](../../README.md)

</div>

> [!NOTE]
> **공개 베타입니다.** TwinStudio는 작동하지만 아직 초기 단계입니다. 다듬어지지 않은 부분이 있을 수 있으니, 발견한 문제는 꼭 알려 주세요([피드백](../../README.md#feedback) 참고, 영어).

<div align="center">
<img src="../../docs/assets/screenshots/home.png" alt="TwinStudio 시작 페이지: 만들고 싶은 것을 설명한 다음 웹사이트, 앱, 오리지널 게임, 코드 도구 중에서 고릅니다" width="1100">
</div>

---

TwinStudio는 AI로 나만의 웹사이트, 작은 앱, 게임, 코드 도구를 만드는 Windows 데스크톱 앱입니다. 원하는 것을 설명하고 만들 AI를 고르면, TwinStudio가 그 결과를 프로젝트로 만들어 줍니다. 프로젝트는 미리 보고, 비교하고, 바꾸고, 버전별로 보관할 수 있습니다.

AI는 직접 고릅니다:

- 내 PC의 **로컬 모델** (llama.cpp, LM Studio, Ollama 등 OpenAI 호환 서버라면 무엇이든),
- **집 네트워크에 있는 모델**,
- 내 API 키로 쓰는 **클라우드 AI** (OpenAI, Anthropic, Gemini, NVIDIA 또는 OpenRouter),
- **코딩 에이전트**: 갖고 있다면 Claude Code, 또는 TwinStudio가 클릭 한 번으로 설치해 주는 OpenCode.

## 만들 수 있는 것

### 웹사이트와 앱

페이지나 작은 앱을 설명하고 **빌드 시작**을 누르세요. 모든 프로젝트에는 무슨 일이 있었는지, 얼마나 걸렸는지, AI가 토큰을 얼마나 썼는지, 비용이 얼마였는지 기록이 남습니다. 평범한 말로 **변경 요청**을 하세요. 각 변경은 **유지** 또는 **버리기**를 고를 때까지 초안으로 기다리며, 예전 버전도 언제든 다시 쓸 수 있습니다.

<div align="center">
<img src="../../docs/assets/screenshots/website-project.png" alt="TwinStudio의 웹사이트 프로젝트: 진행 내용, 계획, 변경 입력란, 시간, 토큰, 비용" width="900">
<br><sub>로컬 모델이 만든 빵집 웹사이트의 프로젝트 페이지.</sub>
<br><br>
<img src="../../docs/assets/screenshots/website-result.png" alt="TwinStudio가 만든 빵집 웹사이트: 머리글, 환영 문구, 가격이 적힌 빵 메뉴" width="720">
<br><sub>만들어진 페이지.</sub>
</div>

**공개 웹사이트를 분석하세요.** TwinStudio는 공개 페이지를 방문자가 보는 그대로 살펴보고(스크린샷, 색, 글꼴, 레이아웃, 제목) 그것을 목표로 삼을 수 있습니다. 그런 다음 내가 만든 것과 원본을 비교하며 한 번씩 다듬어 나갑니다. 훑어보기 모드는 방문자가 볼 수 있는 것만 보관합니다. 전체 모드는 페이지의 HTML과 스타일시트도 보관하며, 내 사이트나 분석이 허락된 사이트에 쓰기 위한 것입니다.

### 게임: Godot 4, Rust, Unreal Engine 5, Unity 6

코딩 에이전트가 만든 게임은 해당 게임 엔진의 실제 프로젝트입니다. Godot 4 프로젝트, [macroquad](https://macroquad.rs/)를 쓴 Rust 코드, Unreal Engine 5 C++ 프로젝트 또는 Unity 6 C# 프로젝트가 됩니다. TwinStudio는 이를 검사하고, 오류가 있으면 에이전트에게 돌려보내 고치게 한 뒤, **플레이**할 수 있게 해 줍니다. AI가 쓸 수 있도록 내 그림, 소리, 3D 모델, 글꼴을 추가할 수도 있습니다.

<div align="center">
<img src="../../docs/assets/screenshots/game-project.png" alt="Godot 게임 프로젝트: 에이전트의 수정 회차, Godot가 오류를 찾지 못함, 게임 파일, 플레이 버튼" width="900">
<br><sub>에이전트가 오류 두 개를 스스로 고쳤고, 그 뒤 Godot는 오류를 하나도 찾지 못했습니다.</sub>
<br><br>
<img src="../../docs/assets/screenshots/game-play.png" alt="TwinStudio로 만든 작은 Godot 게임 Star Catcher: 별을 잡고 바위를 피하는 로켓" width="640">
<br><sub>Godot에서 실행 중인 Star Catcher.</sub>
</div>

### 소프트웨어 들여다보기

선택 사항인 [REA](https://github.com/morluto/rea) 도구를 설치하면, **소프트웨어 검사**가 프로그램이 무엇으로 이루어져 있는지 알려 줍니다. 파일 형식, 보호 기능, 서명, 사용하는 라이브러리, 만들 때 쓴 엔진 등입니다. **고급** 모드에서는 작업대가 모든 함수를 나열하고, 읽기 쉬운 코드, 문자열, 가져오기, 바이트, 무엇이 무엇을 호출하는지를 보여 주며, 함수가 하는 일을 로컬 AI에게 물어볼 수도 있습니다.

<div align="center">
<img src="../../docs/assets/screenshots/workbench.png" alt="고급 작업대: 프로그램의 함수 목록과, 한 함수를 호출하는 것과 그 함수가 호출하는 것을 보여 주는 그래프" width="900">
<br><sub>notepad.exe의 한 함수를 무엇이 호출하는지, 그리고 그 함수가 무엇을 호출하는지 보여 주는 작업대.</sub>
</div>

### 18개 언어

English, العربية, Deutsch, Español, Français, Italiano, Português, Türkçe, Русский, Čeština, Eesti, ქართული, 日本語, 한국어, 简体中文, 繁體中文, ไทย, Tiếng Việt를 지원합니다. 아랍어를 고르면 앱 전체가 오른쪽에서 왼쪽으로 바뀝니다.

<div align="center">
<img src="../../docs/assets/screenshots/arabic.png" alt="오른쪽에서 왼쪽으로 배치된 아랍어 TwinStudio" width="900">
</div>

## 내 PC, 내 규칙

- **로컬 우선.** 프로젝트는 내 PC에 남습니다. 클라우드 AI는 내가 동의한 뒤에만 쓰이며, TwinStudio는 보낼 내용을 먼저 보여 줍니다.
- **AI가 만든 코드는 신뢰하지 않습니다.** 페이지는 인터넷도 없고 내 파일에도 접근할 수 없는 잠긴 창에서 미리 보기됩니다. 게임은 안전 상자 안에서 검사하고 실행합니다(자세한 내용은 [안전](../../README.md#safety) 참고, 영어).
- **결정은 내가 합니다.** AI는 만들기 전에 질문할 수 있고, 플러그인은 도구를 호출할 때마다 먼저 묻고, 내 허락 없이는 아무것도 게시되거나 설치되지 않습니다.

<div align="center">
<img src="../../docs/assets/screenshots/settings-ai.png" alt="설정, AI 빌더: 로컬, 집 네트워크, 클라우드 AI와 코딩 에이전트" width="440">
<img src="../../docs/assets/screenshots/settings-safety.png" alt="설정, 안전: 빌더의 질문, 자동 모드, 바뀌지 않는 한도, 클라우드 전송" width="440">
</div>

## 설치

TwinStudio에는 Windows 10 또는 11(64비트)이 필요합니다.

1. [Releases](https://github.com/Softazyo/TwinStudio/releases) 페이지를 열고 최신 `TwinStudio-<version>-win-x64.zip`을 다운로드하세요.
2. 선택 사항이지만 권장: 다운로드한 파일의 지문을 확인하세요. PowerShell에서 `Get-FileHash .\TwinStudio-<version>-win-x64.zip`을 실행하고, 결과를 릴리스 페이지에 표시된 SHA-256과 비교하세요.
3. 원하는 곳에 압축을 풀고 `TwinStudio.exe`를 실행하세요. 다른 파일들은 그 옆에 그대로 두세요.

**"Windows의 PC 보호"** 베타는 아직 코드 서명이 되어 있지 않아서, 처음 실행할 때 Windows SmartScreen이 경고할 수 있습니다. 이 프로젝트의 Releases 페이지에서 zip을 다운로드했고 지문이 일치할 때만 **추가 정보 → 실행**을 고르세요.

## 자주 묻는 질문

**무료인가요?** 네. TwinStudio는 무료 오픈 소스입니다(GPL-3.0-only). 로컬 AI는 쓰는 데 비용이 들지 않습니다. 클라우드 AI는 해당 제공업체가 내 키로 요금을 청구하며, TwinStudio가 비용을 보여 줍니다.

**인터넷 연결이 필요한가요?** 로컬 AI라면 필요 없습니다. 인터넷은 내가 고른 일에만 쓰입니다: 클라우드 AI, 웹사이트 분석, 설정 → 엔진에서 받는 다운로드, 업데이트 확인, 피드백 양식.

**어떤 AI를 써야 하나요?** PC에 좋은 그래픽 카드가 있다면 로컬 모델은 무료이고 개인 정보도 지켜집니다. 게임에는 Claude Code나 OpenCode 같은 코딩 에이전트가 가장 좋은 결과를 냅니다.

**웹사이트를 복사하나요?** 공개 페이지가 어떻게 보이는지 분석해서 나만의 버전을 만듭니다. 전체 모드는 내 사이트나 분석이 허락된 사이트에만 쓰세요.

**베타를 실행해도 안전한가요?** AI가 만든 코드는 잠긴 창이나 안전 상자 안에서 실행되고, TwinStudio는 스스로 아무것도 설치하지 않습니다. 완벽한 안전 장치는 없으니, 내 PC에서 실행해도 괜찮다고 생각하는 것만 만들고 실행하세요.

## 더 자세한 내용 (영어)

- [업데이트](../../README.md#updates), [피드백](../../README.md#feedback), [개인정보](../../README.md#privacy), [안전](../../README.md#safety)
- [선택 도구](../../README.md#optional-tools): Godot, Rust, Unreal Engine 5, Unity 6, REA, 코딩 에이전트
- [소스에서 빌드하기](../../README.md#build-from-source)
- 보안 문제: [SECURITY.md](../../SECURITY.md)

## 라이선스

Copyright (C) 2026 Turki Al Sudairy. TwinStudio는 GNU General Public License 버전 3 전용(GPL-3.0-only)으로 배포되는 자유 소프트웨어입니다. 어떠한 보증도 없습니다. 전문은 [LICENSE](../../LICENSE)에 있습니다. 제3자 구성 요소는 [THIRD-PARTY-NOTICES.md](../../THIRD-PARTY-NOTICES.md)에 나와 있습니다.

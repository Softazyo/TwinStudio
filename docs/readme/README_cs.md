<div align="center">

[English](../../README.md) · [العربية](README_ar.md) · [Deutsch](README_de.md) · [Español](README_es.md) · [Français](README_fr.md) · [Italiano](README_it.md) · [Português](README_pt.md) · [Türkçe](README_tr.md) · [Русский](README_ru.md) · **Čeština** · [Eesti](README_et.md) · [ქართული](README_ka.md) · [日本語](README_ja.md) · [한국어](README_ko.md) · [简体中文](README_zh-CN.md) · [繁體中文](README_zh-TW.md) · [ไทย](README_th.md) · [Tiếng Việt](README_vi.md)

<img src="../../assets/glass-mark.png" alt="Logo TwinStudio" width="200">

# TwinStudio

### Vytvářejte vlastní weby, aplikace, hry a nástroje pro kód s pomocí AI, přímo na svém počítači.

**Popište to vlastními slovy. Vyberte, která AI to vytvoří. Zachovejte si každou verzi.**

[![Nejnovější vydání](https://img.shields.io/github/v/release/Softazyo/TwinStudio?include_prereleases&style=flat-square&label=release)](https://github.com/Softazyo/TwinStudio/releases)
[![Licence: GPL-3.0-only](https://img.shields.io/badge/license-GPL--3.0--only-blue?style=flat-square)](../../LICENSE)
![Windows 10 a 11, 64bitové](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=flat-square&logo=windows&logoColor=white)
![18 jazyků](https://img.shields.io/badge/languages-18-8A2BE2?style=flat-square)

**[Stáhnout betaverzi](https://github.com/Softazyo/TwinStudio/releases/latest)** · [Všechny podrobnosti v angličtině](../../README.md)

</div>

> [!NOTE]
> **Veřejná betaverze.** TwinStudio funguje, ale je ještě mladé. Počítejte s drobnými nedostatky a prosím nahlaste, na co narazíte (viz [Zpětná vazba](../../README.md#feedback), v angličtině).

<div align="center">
<img src="../../docs/assets/screenshots/home.png" alt="Úvodní stránka TwinStudia: popište, co chcete vytvořit, a pak zvolte Web, Aplikace, Původní hra nebo Nástroj pro kód" width="1100">
</div>

---

TwinStudio je desktopová aplikace pro Windows, ve které si s pomocí AI vytvoříte vlastní weby, malé aplikace, hry a nástroje pro kód. Popíšete, co chcete, vyberete, která AI to vytvoří, a TwinStudio z výsledku udělá projekt, který si můžete prohlédnout, porovnat, upravit a uchovávat ve verzích.

AI si vybíráte vy:

- **místní model** na vašem počítači (jakýkoli server kompatibilní s OpenAI, například llama.cpp, LM Studio nebo Ollama),
- **model ve vaší domácí síti**,
- **cloudovou AI** s vlastním klíčem API (OpenAI, Anthropic, Gemini, NVIDIA nebo OpenRouter),
- **programovacího agenta**: Claude Code, pokud ho máte, nebo OpenCode, který vám TwinStudio nainstaluje jedním kliknutím.

## Co můžete vytvořit

### Weby a aplikace

Popište stránku nebo malou aplikaci a stiskněte **Spustit sestavení**. Každý projekt si vede záznam o tom, co se stalo, jak dlouho to trvalo, kolik tokenů AI spotřebovala a kolik to stálo. **Požádat o změnu** můžete obyčejnými slovy: každá změna čeká jako koncept, dokud nezvolíte **Ponechat** nebo **Zahodit**, a kteroukoli starší verzi můžete znovu použít.

<div align="center">
<img src="../../docs/assets/screenshots/website-project.png" alt="Projekt webu v TwinStudiu: co se stalo, plán, pole pro změny, čas, tokeny a cena" width="900">
<br><sub>Stránka projektu webu pekárny, který vytvořil místní model.</sub>
<br><br>
<img src="../../docs/assets/screenshots/website-result.png" alt="Web pekárny, který vytvořilo TwinStudio: záhlaví, uvítání a nabídka chleba s cenami" width="720">
<br><sub>Stránka, kterou vytvořilo.</sub>
</div>

**Prostudujte veřejný web.** TwinStudio se umí podívat na veřejnou stránku tak, jak ji vidí návštěvník (snímky obrazovky, barvy, písma, rozvržení, nadpisy), a použít to jako cíl. Pak porovná vaše sestavení s originálem a kolo po kole ho vylepšuje. Režim Letmý si ponechá jen to, co vidí návštěvník. Režim Úplný si ponechá i HTML a styly stránky a je určen pro váš vlastní web nebo web, který smíte studovat.

### Hry: Godot 4, Rust, Unreal Engine 5 a Unity 6

Hra, kterou vytvoří programovací agent, je skutečný projekt pro svůj herní engine: projekt Godot 4, kód v Rustu s [macroquad](https://macroquad.rs/), projekt Unreal Engine 5 v C++ nebo projekt Unity 6 v C#. TwinStudio ho zkontroluje, případné chyby pošle agentovi zpět k opravě a tlačítkem **Hrát** ji spustíte. Můžete přidat vlastní obrázky, zvuky, 3D modely a písma, které AI použije.

<div align="center">
<img src="../../docs/assets/screenshots/game-project.png" alt="Herní projekt v Godotu: kola oprav od agenta, Godot nenašel žádné chyby, soubory hry a tlačítko Hrát" width="900">
<br><sub>Agent sám opravil dvě chyby; pak už Godot nenašel žádnou.</sub>
<br><br>
<img src="../../docs/assets/screenshots/game-play.png" alt="Star Catcher, malá hra v Godotu vytvořená v TwinStudiu: raketa chytá hvězdy a uhýbá kamenům" width="640">
<br><sub>Star Catcher spuštěná v Godotu.</sub>
</div>

### Podívejte se dovnitř softwaru

S nainstalovanými volitelnými nástroji [REA](https://github.com/morluto/rea) vám **Prozkoumat software** řekne, z čeho se program skládá: typ souboru, ochrany, podpis, knihovny, které používá, a engine, ve kterém vznikl. V režimu **Pokročilý** pracovní stůl vypíše všechny funkce, ukáže čitelný kód, řetězce, importy, bajty a co volá co, a umožní vám zeptat se místní AI, co funkce dělá.

<div align="center">
<img src="../../docs/assets/screenshots/workbench.png" alt="Pracovní stůl v pokročilém režimu: seznam funkcí programu a graf toho, co funkci volá a co volá ona" width="900">
<br><sub>Pracovní stůl ukazuje, co volá funkci v notepad.exe a co volá ona.</sub>
</div>

### 18 jazyků

English, العربية, Deutsch, Español, Français, Italiano, Português, Türkçe, Русский, Čeština, Eesti, ქართული, 日本語, 한국어, 简体中文, 繁體中文, ไทย a Tiếng Việt. V arabštině se celá aplikace přepne na směr zprava doleva.

<div align="center">
<img src="../../docs/assets/screenshots/arabic.png" alt="TwinStudio v arabštině, s rozvržením zprava doleva" width="900">
</div>

## Váš počítač, vaše pravidla

- **Především místně.** Vaše projekty zůstávají na vašem počítači. Cloudová AI se použije, jen když souhlasíte, a TwinStudio vám předem ukáže, co se odešle.
- **Kód od AI je nedůvěryhodný.** Stránky se zobrazují v uzamčeném okně bez internetu a bez přístupu k vašim souborům. Hry se kontrolují a hrají v bezpečnostní schránce (podrobnosti v části [Bezpečnost](../../README.md#safety), v angličtině).
- **Rozhodujete vy.** AI se vás může před sestavením na něco zeptat, pluginy se ptají před každým voláním nástroje a nic se nezveřejní ani nenainstaluje bez vás.

<div align="center">
<img src="../../docs/assets/screenshots/settings-ai.png" alt="Nastavení, Tvůrci AI: místní AI, AI v domácí síti, cloudové AI a programovací agenti" width="440">
<img src="../../docs/assets/screenshots/settings-safety.png" alt="Nastavení, Bezpečnost: otázky tvůrce, automatický režim, meze, které se nemění, a odesílání do cloudu" width="440">
</div>

## Instalace

TwinStudio potřebuje Windows 10 nebo 11 (64bitové).

1. Otevřete stránku [Releases](https://github.com/Softazyo/TwinStudio/releases) a stáhněte nejnovější `TwinStudio-<version>-win-x64.zip`.
2. Volitelné, ale doporučené: ověřte otisk staženého souboru. V PowerShellu spusťte `Get-FileHash .\TwinStudio-<version>-win-x64.zip` a porovnejte výsledek s hodnotou SHA-256 uvedenou na stránce vydání.
3. Rozbalte archiv kamkoli chcete a spusťte `TwinStudio.exe`. Ostatní soubory nechte vedle něj.

**„Systém Windows ochránil váš počítač.“** Betaverze zatím není digitálně podepsaná, takže vás Windows SmartScreen při prvním spuštění může varovat. Možnost **Další informace → Přesto spustit** zvolte, jen pokud jste zip stáhli ze stránky Releases tohoto projektu a jeho otisk souhlasí.

## Časté otázky

**Je to zdarma?** Ano. TwinStudio je zdarma a má otevřený zdrojový kód (GPL-3.0-only). Místní AI nestojí nic; cloudovou AI vyúčtuje její poskytovatel na váš vlastní klíč a TwinStudio vám ukáže cenu.

**Potřebuji připojení k internetu?** S místní AI ne. Internet se používá jen pro věci, které si zvolíte: cloudovou AI, studium webu, stahování v Nastavení → Enginy, kontrolu aktualizací a formuláře zpětné vazby.

**Kterou AI mám použít?** Místní model je zdarma a soukromý, pokud má váš počítač dobrou grafickou kartu. Na hry odvede nejlepší práci programovací agent, například Claude Code nebo OpenCode.

**Kopíruje weby?** Prostuduje, jak veřejná stránka vypadá, a vytvoří vaši vlastní verzi. Režim Úplný používejte jen pro svůj vlastní web nebo web, který smíte studovat.

**Je bezpečné betaverzi spouštět?** Kód od AI běží v uzamčeném okně nebo v bezpečnostní schránce a TwinStudio nikdy nic samo neinstaluje. Žádný bezpečnostní systém není dokonalý, proto vytvářejte a spouštějte jen to, co byste bez obav spustili na svém počítači.

## Další podrobnosti (v angličtině)

- [Aktualizace](../../README.md#updates), [Zpětná vazba](../../README.md#feedback), [Soukromí](../../README.md#privacy) a [Bezpečnost](../../README.md#safety)
- [Volitelné nástroje](../../README.md#optional-tools): Godot, Rust, Unreal Engine 5, Unity 6, REA a programovací agenti
- [Sestavení ze zdrojového kódu](../../README.md#build-from-source)
- Bezpečnostní problémy: [SECURITY.md](../../SECURITY.md)

## Licence

Copyright (C) 2026 Turki Al Sudairy. TwinStudio je svobodný software šířený pod licencí GNU General Public License, pouze verze 3 (GPL-3.0-only). Je poskytován bez jakékoli záruky. Úplný text najdete v souboru [LICENSE](../../LICENSE). Součásti třetích stran jsou uvedeny v [THIRD-PARTY-NOTICES.md](../../THIRD-PARTY-NOTICES.md).

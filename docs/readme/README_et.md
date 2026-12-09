<div align="center">

[English](../../README.md) · [العربية](README_ar.md) · [Deutsch](README_de.md) · [Español](README_es.md) · [Français](README_fr.md) · [Italiano](README_it.md) · [Português](README_pt.md) · [Türkçe](README_tr.md) · [Русский](README_ru.md) · [Čeština](README_cs.md) · **Eesti** · [ქართული](README_ka.md) · [日本語](README_ja.md) · [한국어](README_ko.md) · [简体中文](README_zh-CN.md) · [繁體中文](README_zh-TW.md) · [ไทย](README_th.md) · [Tiếng Việt](README_vi.md)

<img src="../../assets/glass-mark.png" alt="TwinStudio logo" width="200">

# TwinStudio

### Tee tehisintellektiga oma veebisaite, rakendusi, mänge ja kooditööriistu, oma arvutis.

**Kirjelda seda oma sõnadega. Vali, milline tehisintellekt selle ehitab. Hoia alles iga versioon.**

[![Uusim väljalase](https://img.shields.io/github/v/release/Softazyo/TwinStudio?include_prereleases&style=flat-square&label=release)](https://github.com/Softazyo/TwinStudio/releases)
[![Litsents: GPL-3.0-only](https://img.shields.io/badge/license-GPL--3.0--only-blue?style=flat-square)](../../LICENSE)
![Windows 10 ja 11, 64-bitine](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=flat-square&logo=windows&logoColor=white)
![18 keelt](https://img.shields.io/badge/languages-18-8A2BE2?style=flat-square)

**[Laadi alla beetaversioon](https://github.com/Softazyo/TwinStudio/releases/latest)** · [Kõik üksikasjad inglise keeles](../../README.md)

</div>

> [!NOTE]
> **Avalik beetaversioon.** TwinStudio töötab, kuid on veel noor. Arvesta väikeste puudustega ja anna palun teada, mida leiad (vaata [Tagasiside](../../README.md#feedback), inglise keeles).

<div align="center">
<img src="../../docs/assets/screenshots/home.png" alt="TwinStudio avaleht: kirjelda, mida soovid ehitada, ja vali siis Veebisait, Rakendus, Algupärane mäng või Kooditööriist" width="1100">
</div>

---

TwinStudio on Windowsi töölauarakendus, millega saad tehisintellekti abil teha oma veebisaite, väikseid rakendusi, mänge ja kooditööriistu. Sa kirjeldad, mida soovid, valid, milline tehisintellekt selle ehitab, ja TwinStudio teeb tulemusest projekti, mida saad eelvaadata, võrrelda, muuta ja versioonidena alles hoida.

Tehisintellekti valid sina:

- **kohalik mudel** sinu enda arvutis (mis tahes OpenAI-ga ühilduv server, näiteks llama.cpp, LM Studio või Ollama),
- **mudel sinu koduvõrgus**,
- **pilve-tehisintellekt** sinu enda API-võtmega (OpenAI, Anthropic, Gemini, NVIDIA või OpenRouter),
- **programmeerimisagent**: Claude Code, kui see sul on, või OpenCode, mille TwinStudio sulle ühe klõpsuga paigaldab.

## Mida saad teha

### Veebisaidid ja rakendused

Kirjelda lehte või väikest rakendust ja vajuta **Alusta ehitust**. Iga projekt peab logi selle kohta, mis juhtus, kui kaua see aega võttis, mitu tokenit tehisintellekt kasutas ja mis see maksis. **Palu muudatust** tavaliste sõnadega: iga muudatus ootab mustandina, kuni valid **Jäta alles** või **Loobu**, ja iga vanemat versiooni saab uuesti kasutada.

<div align="center">
<img src="../../docs/assets/screenshots/website-project.png" alt="Veebisaidi projekt TwinStudios: mis juhtus, plaan, muudatuste kast, aeg, tokenid ja hind" width="900">
<br><sub>Pagaritöökoja veebisaidi projektileht; saidi ehitas kohalik mudel.</sub>
<br><br>
<img src="../../docs/assets/screenshots/website-result.png" alt="TwinStudio ehitatud pagaritöökoja veebisait: päis, tervitus ja leivamenüü koos hindadega" width="720">
<br><sub>Leht, mille see ehitas.</sub>
</div>

**Uuri avalikku veebisaiti.** TwinStudio oskab vaadata avalikku lehte nii, nagu külastaja seda näeb (ekraanipildid, värvid, fondid, paigutus, pealkirjad), ja kasutada seda eesmärgina. Seejärel võrdleb see sinu ehitust originaaliga ja täiustab seda voor-voorult. Põgus režiim hoiab alles ainult selle, mida külastaja näeb. Täielik režiim hoiab alles ka lehe HTML-i ja stiililehed ning on mõeldud sinu enda saidi või sellise saidi jaoks, mida sul on lubatud uurida.

### Mängud: Godot 4, Rust, Unreal Engine 5 ja Unity 6

Programmeerimisagendi ehitatud mäng on päris projekt oma mängumootori jaoks: Godot 4 projekt, Rusti kood koos [macroquad](https://macroquad.rs/)-iga, Unreal Engine 5 C++ projekt või Unity 6 C# projekt. TwinStudio kontrollib seda, saadab vead agendile parandamiseks tagasi ja sa saad seda nupuga **Mängi** mängida. Saad lisada oma pilte, helisid, 3D-mudeleid ja fonte, mida tehisintellekt kasutaks.

<div align="center">
<img src="../../docs/assets/screenshots/game-project.png" alt="Godoti mänguprojekt: agendi parandusvoorud, Godot ei leidnud vigu, mängu failid ja nupp Mängi" width="900">
<br><sub>Agent parandas kaks viga ise; seejärel ei leidnud Godot ühtegi.</sub>
<br><br>
<img src="../../docs/assets/screenshots/game-play.png" alt="Star Catcher, TwinStudios tehtud väike Godoti mäng: rakett püüab tähti ja põikleb kivide eest" width="640">
<br><sub>Star Catcher Godotis mängimas.</sub>
</div>

### Vaata tarkvara sisse

Kui valikulised [REA](https://github.com/morluto/rea) tööriistad on paigaldatud, ütleb **Analüüsi tarkvara**, millest programm koosneb: selle failitüüp, kaitsed, allkiri, kasutatavad teegid ja mootor, millega see on tehtud. **Täpsem** režiimis loetleb töölaud kõik funktsioonid, näitab loetavat koodi, stringe, importe, baite ja seda, mis mida kutsub, ning laseb sul küsida kohalikult tehisintellektilt, mida mingi funktsioon teeb.

<div align="center">
<img src="../../docs/assets/screenshots/workbench.png" alt="Täpsema režiimi töölaud: programmi funktsioonide loend ja graaf sellest, mis funktsiooni kutsub ja mida see ise kutsub" width="900">
<br><sub>Töölaud näitab, mis kutsub üht notepad.exe funktsiooni ja mida see ise kutsub.</sub>
</div>

### 18 keelt

English, العربية, Deutsch, Español, Français, Italiano, Português, Türkçe, Русский, Čeština, Eesti, ქართული, 日本語, 한국어, 简体中文, 繁體中文, ไทย ja Tiếng Việt. Araabia keeles muutub kogu rakendus paremalt vasakule.

<div align="center">
<img src="../../docs/assets/screenshots/arabic.png" alt="TwinStudio araabia keeles, paigutus paremalt vasakule" width="900">
</div>

## Sinu arvuti, sinu reeglid

- **Kõigepealt kohalik.** Sinu projektid jäävad sinu arvutisse. Pilve-tehisintellekti kasutatakse ainult pärast sinu nõusolekut ja TwinStudio näitab enne, mida saadetakse.
- **Tehisintellekti kirjutatud kood ei ole usaldusväärne.** Lehtede eelvaade avaneb lukustatud aknas, kus pole internetti ega juurdepääsu sinu failidele. Mänge kontrollitakse ja mängitakse turvakastis (üksikasjad jaotises [Turvalisus](../../README.md#safety), inglise keeles).
- **Otsustad sina.** Tehisintellekt võib enne ehitamist sinult küsimusi küsida, pistikprogrammid küsivad luba enne iga tööriista kasutamist ja midagi ei avaldata ega paigaldata ilma sinuta.

<div align="center">
<img src="../../docs/assets/screenshots/settings-ai.png" alt="Seaded, Tehisintellekti ehitajad: kohalikud, koduvõrgu ja pilve tehisintellektid ning programmeerimisagendid" width="440">
<img src="../../docs/assets/screenshots/settings-safety.png" alt="Seaded, Turvalisus: ehitaja küsimused, automaatrežiim, piirid, mis ei muutu, ja pilve saatmine" width="440">
</div>

## Paigaldamine

TwinStudio vajab Windows 10 või 11 (64-bitine).

1. Ava leht [Releases](https://github.com/Softazyo/TwinStudio/releases) ja laadi alla uusim `TwinStudio-<version>-win-x64.zip`.
2. Valikuline, kuid soovitatav: kontrolli allalaaditud faili sõrmejälge. Käivita PowerShellis `Get-FileHash .\TwinStudio-<version>-win-x64.zip` ja võrdle tulemust väljalaske lehel näidatud SHA-256 väärtusega.
3. Paki fail lahti kuhu iganes soovid ja käivita `TwinStudio.exe`. Hoia teised failid selle kõrval.

**„Windows kaitses teie arvutit.“** Beetaversioon ei ole veel digitaalselt allkirjastatud, seega võib Windows SmartScreen sind esimesel korral hoiatada. Vali **Lisateave → Käivita ikkagi** ainult siis, kui laadisid zip-faili alla selle projekti Releases lehelt ja selle sõrmejälg klapib.

## KKK

**Kas see on tasuta?** Jah. TwinStudio on tasuta ja avatud lähtekoodiga (GPL-3.0-only). Kohaliku tehisintellekti kasutamine ei maksa midagi; pilve-tehisintellekti eest esitab arve selle teenusepakkuja sinu enda võtme alusel ja TwinStudio näitab hinda.

**Kas mul on vaja internetiühendust?** Kohaliku tehisintellektiga mitte. Internetti kasutatakse ainult asjade jaoks, mille ise valid: pilve-tehisintellekt, veebisaidi uurimine, allalaadimised jaotisest Seaded → Mootorid, uuenduste kontroll ja tagasisidevormid.

**Millist tehisintellekti peaksin kasutama?** Kohalik mudel on tasuta ja privaatne, kui sinu arvutis on hea graafikakaart. Mängude jaoks teeb parima töö programmeerimisagent, näiteks Claude Code või OpenCode.

**Kas see kopeerib veebisaite?** See uurib, kuidas avalik leht välja näeb, ja ehitab sinu enda versiooni. Kasuta täielikku režiimi ainult oma saidi või sellise saidi jaoks, mida sul on lubatud uurida.

**Kas beetaversiooni on ohutu käivitada?** Tehisintellekti kirjutatud kood töötab lukustatud aknas või turvakastis ja TwinStudio ei paigalda kunagi midagi omal käel. Ükski turvasüsteem pole täiuslik, seega ehita ja käivita ainult seda, mida julgeksid oma arvutis käivitada.

## Rohkem üksikasju (inglise keeles)

- [Uuendused](../../README.md#updates), [Tagasiside](../../README.md#feedback), [Privaatsus](../../README.md#privacy) ja [Turvalisus](../../README.md#safety)
- [Valikulised tööriistad](../../README.md#optional-tools): Godot, Rust, Unreal Engine 5, Unity 6, REA ja programmeerimisagendid
- [Ehitamine lähtekoodist](../../README.md#build-from-source)
- Turvaprobleemid: [SECURITY.md](../../SECURITY.md)

## Litsents

Copyright (C) 2026 Turki Al Sudairy. TwinStudio on vaba tarkvara, mida levitatakse GNU General Public License'i ainult versiooni 3 (GPL-3.0-only) alusel. Sellel puudub igasugune garantii. Täielik tekst on failis [LICENSE](../../LICENSE). Kolmandate osapoolte osad on loetletud failis [THIRD-PARTY-NOTICES.md](../../THIRD-PARTY-NOTICES.md).

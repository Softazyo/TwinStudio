<div align="center">

[English](../../README.md) · [العربية](README_ar.md) · [Deutsch](README_de.md) · [Español](README_es.md) · [Français](README_fr.md) · [Italiano](README_it.md) · [Português](README_pt.md) · **Türkçe** · [Русский](README_ru.md) · [Čeština](README_cs.md) · [Eesti](README_et.md) · [ქართული](README_ka.md) · [日本語](README_ja.md) · [한국어](README_ko.md) · [简体中文](README_zh-CN.md) · [繁體中文](README_zh-TW.md) · [ไทย](README_th.md) · [Tiếng Việt](README_vi.md)

<img src="../../assets/glass-mark.png" alt="TwinStudio logosu" width="200">

# TwinStudio

### Kendi web sitelerinizi, uygulamalarınızı, oyunlarınızı ve kod araçlarınızı yapay zekayla, kendi bilgisayarınızda yapın.

**Kendi sözlerinizle anlatın. Hangi yapay zekanın yapacağını seçin. Her sürümü saklayın.**

[![Son sürüm](https://img.shields.io/github/v/release/Softazyo/TwinStudio?include_prereleases&style=flat-square&label=release)](https://github.com/Softazyo/TwinStudio/releases)
[![Lisans: GPL-3.0-only](https://img.shields.io/badge/license-GPL--3.0--only-blue?style=flat-square)](../../LICENSE)
![Windows 10 ve 11, 64 bit](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=flat-square&logo=windows&logoColor=white)
![18 dil](https://img.shields.io/badge/languages-18-8A2BE2?style=flat-square)

**[Betayı indirin](https://github.com/Softazyo/TwinStudio/releases/latest)** · [İngilizce tüm ayrıntılar](../../README.md)

</div>

> [!NOTE]
> **Genel beta.** TwinStudio çalışıyor ama henüz çok yeni. Bazı pürüzler olabilir; bulduklarınızı lütfen bildirin (bkz. [Geri bildirim](../../README.md#feedback), İngilizce).

<div align="center">
<img src="../../docs/assets/screenshots/home.png" alt="TwinStudio'nun başlangıç sayfası: ne yapmak istediğinizi anlatın, sonra Web sitesi, Uygulama, Özgün oyun veya Kod aracı seçin" width="1100">
</div>

---

TwinStudio, yapay zekayla kendi web sitelerinizi, küçük uygulamalarınızı, oyunlarınızı ve kod araçlarınızı yapmanızı sağlayan bir Windows masaüstü uygulamasıdır. Ne istediğinizi anlatırsınız, hangi yapay zekanın yapacağını seçersiniz; TwinStudio da sonucu önizleyebileceğiniz, karşılaştırabileceğiniz, değiştirebileceğiniz ve sürümler halinde saklayabileceğiniz bir projeye dönüştürür.

Yapay zekayı siz seçersiniz:

- kendi bilgisayarınızda bir **yerel model** (llama.cpp, LM Studio veya Ollama gibi OpenAI uyumlu herhangi bir sunucu),
- **ev ağınızdaki bir model**,
- kendi API anahtarınızla bir **bulut yapay zekası** (OpenAI, Anthropic, Gemini, NVIDIA veya OpenRouter),
- bir **kodlama ajanı**: varsa Claude Code ya da TwinStudio'nun tek tıkla sizin için kurduğu OpenCode.

## Neler yapabilirsiniz

### Web siteleri ve uygulamalar

Bir sayfayı veya küçük bir uygulamayı anlatın ve **Derlemeyi başlat** düğmesine basın. Her proje ne olduğunu, ne kadar sürdüğünü, yapay zekanın kaç token kullandığını ve bunun ne kadara mal olduğunu kaydeder. Sade bir dille **Değişiklik iste**: her değişiklik, siz **Tut** veya **At** seçene kadar taslak olarak bekler ve eski sürümlerin herhangi biri yeniden kullanılabilir.

<div align="center">
<img src="../../docs/assets/screenshots/website-project.png" alt="TwinStudio'da bir web sitesi projesi: ne oldu, plan, değişiklik kutusu, süre, token ve maliyet" width="900">
<br><sub>Yerel bir modelin yaptığı bir fırın web sitesinin proje sayfası.</sub>
<br><br>
<img src="../../docs/assets/screenshots/website-result.png" alt="TwinStudio'nun yaptığı fırın web sitesi: üst bölüm, karşılama ve fiyatlarıyla ekmek menüsü" width="720">
<br><sub>Yaptığı sayfa.</sub>
</div>

**Herkese açık bir web sitesini inceleyin.** TwinStudio herkese açık bir sayfaya bir ziyaretçinin gördüğü gibi bakabilir (ekran görüntüleri, renkler, yazı tipleri, yerleşim, başlıklar) ve bunu hedef olarak kullanabilir. Ardından yaptığınız sürümü orijinalle karşılaştırır ve tur tur iyileştirir. Hızlı bakış modu yalnızca bir ziyaretçinin görebildiklerini saklar. Tam mod sayfanın HTML'ini ve stil sayfalarını da saklar; kendi siteniz ya da incelemenize izin verilen bir site için tasarlanmıştır.

### Oyunlar: Godot 4, Rust, Unreal Engine 5 ve Unity 6

Bir kodlama ajanının yaptığı oyun, kendi oyun motoru için gerçek bir projedir: bir Godot 4 projesi, [macroquad](https://macroquad.rs/) kullanan Rust kodu, bir Unreal Engine 5 C++ projesi veya bir Unity 6 C# projesi. TwinStudio onu denetler, hataları düzeltmesi için ajana geri gönderir ve oyunu **Oyna** ile oynamanızı sağlar. Yapay zekanın kullanması için kendi resimlerinizi, seslerinizi, 3D modellerinizi ve yazı tiplerinizi ekleyebilirsiniz.

<div align="center">
<img src="../../docs/assets/screenshots/game-project.png" alt="Bir Godot oyun projesi: ajanın düzeltme turları, Godot'nun hata bulmaması, oyunun dosyaları ve Oyna düğmesi" width="900">
<br><sub>Ajan iki hatayı kendi başına düzeltti; ardından Godot hiç hata bulmadı.</sub>
<br><br>
<img src="../../docs/assets/screenshots/game-play.png" alt="Star Catcher, TwinStudio'da yapılmış küçük bir Godot oyunu: yıldız toplayan ve kayalardan kaçan bir roket" width="640">
<br><sub>Star Catcher, Godot'da oynanırken.</sub>
</div>

### Yazılımın içine bakın

İsteğe bağlı [REA](https://github.com/morluto/rea) araçları kuruluysa **Yazılımı analiz et**, bir programın nelerden oluştuğunu söyler: dosya türü, korumaları, imzası, kullandığı kütüphaneler ve hangi motorla yapıldığı. **Gelişmiş** modda çalışma tezgâhı tüm fonksiyonları listeler; okunabilir kodu, metinleri, içe aktarmaları, baytları ve neyin neyi çağırdığını gösterir ve bir fonksiyonun ne yaptığını yerel bir yapay zekaya sormanızı sağlar.

<div align="center">
<img src="../../docs/assets/screenshots/workbench.png" alt="Gelişmiş çalışma tezgâhı: bir programın fonksiyon listesi ve bir fonksiyonu neyin çağırdığını ve onun neyi çağırdığını gösteren bir grafik" width="900">
<br><sub>Çalışma tezgâhı, notepad.exe içindeki bir fonksiyonu neyin çağırdığını ve onun neyi çağırdığını gösteriyor.</sub>
</div>

### 18 dil

English, العربية, Deutsch, Español, Français, Italiano, Português, Türkçe, Русский, Čeština, Eesti, ქართული, 日本語, 한국어, 简体中文, 繁體中文, ไทย ve Tiếng Việt. Arapça seçildiğinde uygulamanın tamamı sağdan sola döner.

<div align="center">
<img src="../../docs/assets/screenshots/arabic.png" alt="Arapça TwinStudio, sağdan sola yerleşim" width="900">
</div>

## Sizin bilgisayarınız, sizin kurallarınız

- **Önce yerel.** Projeleriniz bilgisayarınızda kalır. Bulut yapay zekası yalnızca siz onay verdikten sonra kullanılır ve TwinStudio önce neyin gönderileceğini gösterir.
- **Yapay zekanın yazdığı koda güvenilmez.** Sayfalar internete ve dosyalarınıza erişimi olmayan, kilitli bir pencerede önizlenir. Oyunlar bir güvenlik kutusunda denetlenir ve oynanır (ayrıntılar [Güvenlik](../../README.md#safety) bölümünde, İngilizce).
- **Kontrol sizde.** Yapay zeka yapmaya başlamadan önce size soru sorabilir, eklentiler her araç çağrısından önce izin ister ve siz olmadan hiçbir şey yayımlanmaz veya kurulmaz.

<div align="center">
<img src="../../docs/assets/screenshots/settings-ai.png" alt="Ayarlar, Yapay zeka oluşturucuları: yerel, ev ağı ve bulut yapay zekaları ile kodlama ajanları" width="440">
<img src="../../docs/assets/screenshots/settings-safety.png" alt="Ayarlar, Güvenlik: oluşturucunun soruları, Otomatik mod, hiç değişmeyen sınırlar ve buluta gönderme" width="440">
</div>

## Kurulum

TwinStudio, Windows 10 veya 11 (64 bit) gerektirir.

1. [Releases](https://github.com/Softazyo/TwinStudio/releases) sayfasını açın ve en yeni `TwinStudio-<version>-win-x64.zip` dosyasını indirin.
2. İsteğe bağlı ama önerilir: indirilen dosyanın parmak izini denetleyin. PowerShell'de `Get-FileHash .\TwinStudio-<version>-win-x64.zip` komutunu çalıştırın ve sonucu sürüm sayfasında gösterilen SHA-256 ile karşılaştırın.
3. Dosyayı istediğiniz bir yere açın ve `TwinStudio.exe` dosyasını çalıştırın. Diğer dosyaları yanında tutun.

**"Windows bilgisayarınızı korudu."** Beta henüz kod imzalı değildir, bu yüzden Windows SmartScreen ilk seferde sizi uyarabilir. **Ek bilgi → Yine de çalıştır** seçeneğini yalnızca zip dosyasını bu projenin Releases sayfasından indirdiyseniz ve parmak izi eşleşiyorsa seçin.

## SSS

**Ücretsiz mi?** Evet. TwinStudio ücretsiz ve açık kaynaklıdır (GPL-3.0-only). Yerel bir yapay zekayı kullanmak hiçbir şeye mal olmaz; bulut yapay zekasının ücretini sağlayıcısı sizin anahtarınıza yansıtır ve TwinStudio maliyeti gösterir.

**İnternet bağlantısı gerekir mi?** Yerel bir yapay zekayla gerekmez. İnternet yalnızca sizin seçtiğiniz şeyler için kullanılır: bulut yapay zekası, bir web sitesini inceleme, Ayarlar → Motorlar'dan yapılan indirmeler, güncelleme denetimi ve geri bildirim formları.

**Hangi yapay zekayı kullanmalıyım?** Bilgisayarınızda iyi bir ekran kartı varsa yerel bir model ücretsizdir ve gizliliğinizi korur. Oyunlar için Claude Code veya OpenCode gibi bir kodlama ajanı en iyi işi çıkarır.

**Web sitelerini kopyalıyor mu?** Herkese açık bir sayfanın nasıl göründüğünü inceler ve kendi sürümünüzü yapar. Tam modu yalnızca kendi siteniz ya da incelemenize izin verilen bir site için kullanın.

**Betayı çalıştırmak güvenli mi?** Yapay zekanın yazdığı kod kilitli bir pencerede veya bir güvenlik kutusunda çalışır ve TwinStudio kendi başına hiçbir şey kurmaz. Hiçbir güvenlik sistemi kusursuz değildir; bu yüzden yalnızca bilgisayarınızda çalıştırmaktan içiniz rahat olan şeyleri yapın ve çalıştırın.

## Daha fazla ayrıntı (İngilizce)

- [Güncellemeler](../../README.md#updates), [Geri bildirim](../../README.md#feedback), [Gizlilik](../../README.md#privacy) ve [Güvenlik](../../README.md#safety)
- [İsteğe bağlı araçlar](../../README.md#optional-tools): Godot, Rust, Unreal Engine 5, Unity 6, REA ve kodlama ajanları
- [Kaynaktan derleme](../../README.md#build-from-source)
- Güvenlik sorunları: [SECURITY.md](../../SECURITY.md)

## Lisans

Copyright (C) 2026 Turki Al Sudairy. TwinStudio, GNU Genel Kamu Lisansı yalnızca 3. sürümü (GPL-3.0-only) kapsamında özgür bir yazılımdır. Hiçbir garanti verilmez. Tam metin [LICENSE](../../LICENSE) dosyasındadır. Üçüncü taraf bileşenler [THIRD-PARTY-NOTICES.md](../../THIRD-PARTY-NOTICES.md) dosyasında listelenmiştir.

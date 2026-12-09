<div align="center">

[English](../../README.md) · [العربية](README_ar.md) · [Deutsch](README_de.md) · **Español** · [Français](README_fr.md) · [Italiano](README_it.md) · [Português](README_pt.md) · [Türkçe](README_tr.md) · [Русский](README_ru.md) · [Čeština](README_cs.md) · [Eesti](README_et.md) · [ქართული](README_ka.md) · [日本語](README_ja.md) · [한국어](README_ko.md) · [简体中文](README_zh-CN.md) · [繁體中文](README_zh-TW.md) · [ไทย](README_th.md) · [Tiếng Việt](README_vi.md)

<img src="../../assets/glass-mark.png" alt="Logotipo de TwinStudio" width="200">

# TwinStudio

### Crea tus propios sitios web, apps, juegos y herramientas de código con IA, en tu propio PC.

**Descríbelo con tus propias palabras. Elige qué IA lo construye. Conserva cada versión.**

[![Última versión](https://img.shields.io/github/v/release/Softazyo/TwinStudio?include_prereleases&style=flat-square&label=release)](https://github.com/Softazyo/TwinStudio/releases)
[![Licencia: GPL-3.0-only](https://img.shields.io/badge/license-GPL--3.0--only-blue?style=flat-square)](../../LICENSE)
![Windows 10 y 11, 64 bits](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=flat-square&logo=windows&logoColor=white)
![18 idiomas](https://img.shields.io/badge/languages-18-8A2BE2?style=flat-square)

**[Descargar la beta](https://github.com/Softazyo/TwinStudio/releases/latest)** · [Todos los detalles en inglés](../../README.md)

</div>

> [!NOTE]
> **Beta pública.** TwinStudio funciona, pero todavía es joven. Puede que encuentres detalles sin pulir; por favor, cuéntanos lo que veas (consulta [Comentarios](../../README.md#feedback), en inglés).

<div align="center">
<img src="../../docs/assets/screenshots/home.png" alt="La página de inicio de TwinStudio: describe lo que quieres construir y luego elige Sitio web, App, Juego original o Herramienta de código" width="1100">
</div>

---

TwinStudio es una app de escritorio para Windows con la que puedes crear tus propios sitios web, pequeñas apps, juegos y herramientas de código con IA. Describes lo que quieres, eliges qué IA lo construye y TwinStudio convierte el resultado en un proyecto que puedes previsualizar, comparar, cambiar y guardar en versiones.

Tú eliges la IA:

- un **modelo local** en tu propio PC (cualquier servidor compatible con OpenAI, como llama.cpp, LM Studio u Ollama),
- un **modelo en tu red doméstica**,
- una **IA en la nube** con tu propia clave de API (OpenAI, Anthropic, Gemini, NVIDIA u OpenRouter),
- un **agente de programación**: Claude Code si lo tienes, u OpenCode, que TwinStudio te instala con un clic.

## Qué puedes crear

### Sitios web y apps

Describe una página o una pequeña app y pulsa **Iniciar compilación**. Cada proyecto guarda un registro de lo que pasó, cuánto tardó, cuántos tokens usó la IA y cuánto costó. Con **Pide un cambio** lo describes con palabras sencillas: cada cambio espera como borrador hasta que eliges **Conservar** o **Descartar**, y cualquier versión anterior se puede volver a usar.

<div align="center">
<img src="../../docs/assets/screenshots/website-project.png" alt="Un proyecto de sitio web en TwinStudio: lo que pasó, el plan, el cuadro de cambios, el tiempo, los tokens y el coste" width="900">
<br><sub>La página del proyecto del sitio web de una panadería, construido por un modelo local.</sub>
<br><br>
<img src="../../docs/assets/screenshots/website-result.png" alt="El sitio web de la panadería que construyó TwinStudio: cabecera, bienvenida y carta de panes con precios" width="720">
<br><sub>La página que construyó.</sub>
</div>

**Estudiar un sitio web público.** TwinStudio puede mirar una página pública tal como la ve un visitante (capturas de pantalla, colores, fuentes, diseño, títulos) y usarla como objetivo. Después compara tu compilación con el original y la mejora ronda a ronda. El modo Vistazo guarda solo lo que un visitante puede ver. El modo Completo también guarda el HTML y las hojas de estilo de la página, y está pensado para tu propio sitio o para uno que tengas permiso para estudiar.

### Juegos: Godot 4, Rust, Unreal Engine 5 y Unity 6

Un juego construido por un agente de programación es un proyecto real para su motor de juego: un proyecto de Godot 4, código Rust con [macroquad](https://macroquad.rs/), un proyecto C++ de Unreal Engine 5 o un proyecto C# de Unity 6. TwinStudio lo comprueba, devuelve los errores al agente para que los corrija y te deja **Jugar**. Puedes añadir tus propias imágenes, sonidos, modelos 3D y fuentes para que la IA los use.

<div align="center">
<img src="../../docs/assets/screenshots/game-project.png" alt="Un proyecto de juego de Godot: rondas de corrección del agente, Godot no encontró errores, los archivos del juego y el botón Jugar" width="900">
<br><sub>El agente corrigió dos errores por su cuenta; después, Godot no encontró ninguno.</sub>
<br><br>
<img src="../../docs/assets/screenshots/game-play.png" alt="Star Catcher, un pequeño juego de Godot hecho en TwinStudio: un cohete que atrapa estrellas y esquiva rocas" width="640">
<br><sub>Star Catcher, en juego en Godot.</sub>
</div>

### Mirar dentro del software

Con las herramientas opcionales de [REA](https://github.com/morluto/rea) instaladas, **Inspeccionar software** te dice de qué está hecho un programa: su tipo de archivo, sus protecciones, su firma, las bibliotecas que usa y el motor con el que se construyó. En el modo **Avanzado**, el banco de trabajo lista cada función, muestra código legible, cadenas, importaciones, bytes y quién llama a qué, y te permite preguntar a una IA local qué hace una función.

<div align="center">
<img src="../../docs/assets/screenshots/workbench.png" alt="El banco de trabajo del modo Avanzado: una lista de las funciones de un programa y un gráfico de lo que llama a una función y de lo que ella llama" width="900">
<br><sub>El banco de trabajo muestra qué llama a una función en notepad.exe y a qué llama ella.</sub>
</div>

### 18 idiomas

English, العربية, Deutsch, Español, Français, Italiano, Português, Türkçe, Русский, Čeština, Eesti, ქართული, 日本語, 한국어, 简体中文, 繁體中文, ไทย y Tiếng Việt. En árabe, toda la app pasa a leerse de derecha a izquierda.

<div align="center">
<img src="../../docs/assets/screenshots/arabic.png" alt="TwinStudio en árabe, de derecha a izquierda" width="900">
</div>

## Tu PC, tus reglas

- **Primero lo local.** Tus proyectos se quedan en tu PC. Una IA en la nube solo se usa si tú aceptas, y TwinStudio te muestra antes lo que se va a enviar.
- **El código hecho por IA no es de confianza.** Las páginas se previsualizan en una ventana bloqueada, sin internet y sin acceso a tus archivos. Los juegos se comprueban y se juegan en una caja de seguridad (detalles en [Seguridad](../../README.md#safety), en inglés).
- **Tú tienes el control.** La IA puede hacerte preguntas antes de construir, los plugins preguntan antes de cada llamada a una herramienta y no se publica ni se instala nada sin ti.

<div align="center">
<img src="../../docs/assets/screenshots/settings-ai.png" alt="Configuración, Constructores de IA: IA locales, en la red doméstica y en la nube, y agentes de programación" width="440">
<img src="../../docs/assets/screenshots/settings-safety.png" alt="Configuración, Seguridad: preguntas del constructor, modo automático, límites que nunca cambian y envío a la nube" width="440">
</div>

## Instalación

TwinStudio necesita Windows 10 u 11 (64 bits).

1. Abre la página [Releases](https://github.com/Softazyo/TwinStudio/releases) y descarga el `TwinStudio-<version>-win-x64.zip` más reciente.
2. Opcional pero recomendado: comprueba la huella de la descarga. En PowerShell, ejecuta `Get-FileHash .\TwinStudio-<version>-win-x64.zip` y compara el resultado con el SHA-256 que aparece en la página de la versión.
3. Descomprímelo donde quieras y ejecuta `TwinStudio.exe`. Deja los demás archivos junto a él.

**"Windows protegió su PC."** La beta todavía no tiene firma de código, así que Windows SmartScreen puede avisarte la primera vez. Elige **Más información → Ejecutar de todas formas** solo si descargaste el zip desde la página Releases de este proyecto y su huella coincide.

## Preguntas frecuentes

**¿Es gratis?** Sí. TwinStudio es gratuito y de código abierto (GPL-3.0-only). Una IA local no cuesta nada; una IA en la nube la factura su proveedor a tu propia clave, y TwinStudio te muestra el coste.

**¿Necesito conexión a internet?** No con una IA local. Internet solo se usa para lo que tú eliges: una IA en la nube, estudiar un sitio web, las descargas de Configuración → Motores, la búsqueda de actualizaciones y los formularios de comentarios.

**¿Qué IA debo usar?** Un modelo local es gratis y privado si tu PC tiene una buena tarjeta gráfica. Para juegos, un agente de programación como Claude Code u OpenCode hace el mejor trabajo.

**¿Copia sitios web?** Estudia cómo se ve una página pública y construye tu propia versión. Usa el modo Completo solo para tu propio sitio o para uno que tengas permiso para estudiar.

**¿Es segura la beta?** El código hecho por IA se ejecuta en una ventana bloqueada o en una caja de seguridad, y TwinStudio nunca instala nada por su cuenta. Ningún sistema de seguridad es perfecto, así que construye y ejecuta solo lo que te parezca bien ejecutar en tu PC.

## Más detalles (en inglés)

- [Actualizaciones](../../README.md#updates), [Comentarios](../../README.md#feedback), [Privacidad](../../README.md#privacy) y [Seguridad](../../README.md#safety)
- [Herramientas opcionales](../../README.md#optional-tools): Godot, Rust, Unreal Engine 5, Unity 6, REA y agentes de programación
- [Compilar desde el código fuente](../../README.md#build-from-source)
- Problemas de seguridad: [SECURITY.md](../../SECURITY.md)

## Licencia

Copyright (C) 2026 Turki Al Sudairy. TwinStudio es software libre bajo la GNU General Public License, solo la versión 3 (GPL-3.0-only). Se ofrece sin ninguna garantía. El texto completo está en [LICENSE](../../LICENSE). Los componentes de terceros aparecen en [THIRD-PARTY-NOTICES.md](../../THIRD-PARTY-NOTICES.md).

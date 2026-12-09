<div align="center">

[English](../../README.md) · [العربية](README_ar.md) · [Deutsch](README_de.md) · [Español](README_es.md) · **Français** · [Italiano](README_it.md) · [Português](README_pt.md) · [Türkçe](README_tr.md) · [Русский](README_ru.md) · [Čeština](README_cs.md) · [Eesti](README_et.md) · [ქართული](README_ka.md) · [日本語](README_ja.md) · [한국어](README_ko.md) · [简体中文](README_zh-CN.md) · [繁體中文](README_zh-TW.md) · [ไทย](README_th.md) · [Tiếng Việt](README_vi.md)

<img src="../../assets/glass-mark.png" alt="Logo de TwinStudio" width="200">

# TwinStudio

### Créez vos propres sites web, applications, jeux et outils de code avec l'IA, sur votre propre PC.

**Décrivez-le avec vos propres mots. Choisissez l'IA qui le construit. Gardez chaque version.**

[![Dernière version](https://img.shields.io/github/v/release/Softazyo/TwinStudio?include_prereleases&style=flat-square&label=release)](https://github.com/Softazyo/TwinStudio/releases)
[![Licence : GPL-3.0-only](https://img.shields.io/badge/license-GPL--3.0--only-blue?style=flat-square)](../../LICENSE)
![Windows 10 et 11, 64 bits](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=flat-square&logo=windows&logoColor=white)
![18 langues](https://img.shields.io/badge/languages-18-8A2BE2?style=flat-square)

**[Télécharger la bêta](https://github.com/Softazyo/TwinStudio/releases/latest)** · [Tous les détails en anglais](../../README.md)

</div>

> [!NOTE]
> **Bêta publique.** TwinStudio fonctionne, mais il est encore jeune. Attendez-vous à quelques imperfections, et signalez ce que vous trouvez (voir [Commentaires](../../README.md#feedback), en anglais).

<div align="center">
<img src="../../docs/assets/screenshots/home.png" alt="La page d'accueil de TwinStudio : décrivez ce que vous voulez construire, puis choisissez Site web, Application, Jeu original ou Outil de code" width="1100">
</div>

---

TwinStudio est une application de bureau Windows pour créer vos propres sites web, petites applications, jeux et outils de code avec l'IA. Vous décrivez ce que vous voulez, vous choisissez l'IA qui le construit, et TwinStudio transforme le résultat en un projet que vous pouvez prévisualiser, comparer, modifier et conserver en versions.

C'est vous qui choisissez l'IA :

- un **modèle local** sur votre propre PC (n'importe quel serveur compatible OpenAI, comme llama.cpp, LM Studio ou Ollama),
- un **modèle sur votre réseau domestique**,
- une **IA cloud** avec votre propre clé API (OpenAI, Anthropic, Gemini, NVIDIA ou OpenRouter),
- un **agent de code** : Claude Code si vous l’avez, ou OpenCode, que TwinStudio installe pour vous en un clic.

## Ce que vous pouvez créer

### Sites web et applications

Décrivez une page ou une petite application et appuyez sur **Lancer la construction**. Chaque projet garde un journal de ce qui s'est passé, du temps que cela a pris, du nombre de tokens utilisés par l'IA et de ce que cela a coûté. **Demander une modification** se fait avec des mots simples : chaque modification attend sous forme de brouillon jusqu'à ce que vous choisissiez **Garder** ou **Abandonner**, et toute version plus ancienne peut être réutilisée.

<div align="center">
<img src="../../docs/assets/screenshots/website-project.png" alt="Un projet de site web dans TwinStudio : ce qui s'est passé, le plan, la zone de modification, le temps, les tokens et le coût" width="900">
<br><sub>La page de projet du site web d'une boulangerie, construit par un modèle local.</sub>
<br><br>
<img src="../../docs/assets/screenshots/website-result.png" alt="Le site web de boulangerie construit par TwinStudio : en-tête, accueil et carte des pains avec les prix" width="720">
<br><sub>La page obtenue.</sub>
</div>

**Étudier un site web public.** TwinStudio peut regarder une page publique comme la voit un visiteur (captures d'écran, couleurs, polices, mise en page, titres) et s'en servir comme objectif. Il compare ensuite votre construction avec l'original et l'affine tour après tour. Le mode Aperçu ne garde que ce qu'un visiteur peut voir. Le mode Complet garde aussi le HTML et les feuilles de style de la page ; il est prévu pour votre propre site ou pour un site que vous avez le droit d'étudier.

### Jeux : Godot 4, Rust, Unreal Engine 5 et Unity 6

Un jeu construit par un agent de code est un vrai projet pour son moteur de jeu : un projet Godot 4, du code Rust avec [macroquad](https://macroquad.rs/), un projet C++ Unreal Engine 5 ou un projet C# Unity 6. TwinStudio le vérifie, renvoie les erreurs éventuelles à l'agent pour qu'il les corrige, et vous permet d'y **Jouer**. Vous pouvez ajouter vos propres images, sons, modèles 3D et polices pour que l'IA les utilise.

<div align="center">
<img src="../../docs/assets/screenshots/game-project.png" alt="Un projet de jeu Godot : tours de correction par l'agent, Godot n'a trouvé aucune erreur, les fichiers du jeu et le bouton Jouer" width="900">
<br><sub>L'agent a corrigé deux erreurs tout seul ; ensuite, Godot n'en a trouvé aucune.</sub>
<br><br>
<img src="../../docs/assets/screenshots/game-play.png" alt="Star Catcher, un petit jeu Godot créé dans TwinStudio : une fusée qui attrape des étoiles et évite des rochers" width="640">
<br><sub>Star Catcher, en cours de partie dans Godot.</sub>
</div>

### Regarder à l'intérieur d'un logiciel

Avec les outils optionnels [REA](https://github.com/morluto/rea) installés, **Inspecter un logiciel** vous indique de quoi est fait un programme : son type de fichier, ses protections, sa signature, les bibliothèques qu'il utilise et le moteur avec lequel il a été construit. En mode **Avancé**, l'établi liste chaque fonction, affiche du code lisible, les chaînes, les imports, les octets et qui appelle quoi, et vous permet de demander à une IA locale ce que fait une fonction.

<div align="center">
<img src="../../docs/assets/screenshots/workbench.png" alt="L'établi en mode Avancé : la liste des fonctions d'un programme et un graphe de ce qui appelle une fonction et de ce qu'elle appelle" width="900">
<br><sub>L'établi montre ce qui appelle une fonction dans notepad.exe, et ce qu'elle appelle.</sub>
</div>

### 18 langues

English, العربية, Deutsch, Español, Français, Italiano, Português, Türkçe, Русский, Čeština, Eesti, ქართული, 日本語, 한국어, 简体中文, 繁體中文, ไทย et Tiếng Việt. En arabe, toute l'application passe de droite à gauche.

<div align="center">
<img src="../../docs/assets/screenshots/arabic.png" alt="TwinStudio en arabe, disposé de droite à gauche" width="900">
</div>

## Votre PC, vos règles

- **Le local d'abord.** Vos projets restent sur votre PC. Une IA cloud n'est utilisée qu'après votre accord, et TwinStudio vous montre d'abord ce qui sera envoyé.
- **Le code écrit par l'IA n'est pas digne de confiance.** Les pages s'affichent dans une fenêtre verrouillée, sans internet et sans accès à vos fichiers. Les jeux sont vérifiés et lancés dans une boîte de sécurité (détails dans [Sécurité](../../README.md#safety), en anglais).
- **Vous gardez la main.** L'IA peut vous poser des questions avant de construire, les plugins demandent avant chaque appel d'outil, et rien n'est publié ni installé sans vous.

<div align="center">
<img src="../../docs/assets/screenshots/settings-ai.png" alt="Paramètres, Constructeurs IA : IA locales, sur le réseau domestique et dans le cloud, et agents de code" width="440">
<img src="../../docs/assets/screenshots/settings-safety.png" alt="Paramètres, Sécurité : questions du constructeur, mode automatique, limites qui ne changent jamais et envoi vers le cloud" width="440">
</div>

## Installation

TwinStudio nécessite Windows 10 ou 11 (64 bits).

1. Ouvrez la page [Releases](https://github.com/Softazyo/TwinStudio/releases) et téléchargez le fichier `TwinStudio-<version>-win-x64.zip` le plus récent.
2. Facultatif mais recommandé : vérifiez l'empreinte du téléchargement. Dans PowerShell, exécutez `Get-FileHash .\TwinStudio-<version>-win-x64.zip` et comparez le résultat avec la valeur SHA-256 indiquée sur la page de la version.
3. Décompressez-le où vous voulez et lancez `TwinStudio.exe`. Laissez les autres fichiers à côté.

**« Windows a protégé votre ordinateur. »** La bêta n'est pas encore signée numériquement, donc Windows SmartScreen peut vous avertir la première fois. Choisissez **Informations complémentaires → Exécuter quand même** uniquement si vous avez téléchargé le zip depuis la page Releases de ce projet et que son empreinte correspond.

## FAQ

**Est-ce gratuit ?** Oui. TwinStudio est gratuit et open source (GPL-3.0-only). Une IA locale ne coûte rien à l'usage ; une IA cloud est facturée par son fournisseur sur votre propre clé, et TwinStudio affiche le coût.

**Ai-je besoin d'une connexion internet ?** Pas avec une IA locale. Internet n'est utilisé que pour ce que vous choisissez : une IA cloud, l'étude d'un site web, les téléchargements depuis Paramètres → Moteurs, la recherche de mises à jour et les formulaires de commentaires.

**Quelle IA dois-je utiliser ?** Un modèle local est gratuit et privé si votre PC a une bonne carte graphique. Pour les jeux, un agent de code comme Claude Code ou OpenCode fait le meilleur travail.

**Est-ce que ça copie des sites web ?** Il étudie l'apparence d'une page publique et construit votre propre version. N'utilisez le mode Complet que pour votre propre site ou pour un site que vous avez le droit d'étudier.

**La bêta est-elle sûre ?** Le code écrit par l'IA tourne dans une fenêtre verrouillée ou dans une boîte de sécurité, et TwinStudio n'installe jamais rien de lui-même. Aucun système de sécurité n'est parfait : ne construisez et ne lancez que ce que vous êtes à l'aise de faire tourner sur votre PC.

## Plus de détails (en anglais)

- [Mises à jour](../../README.md#updates), [Commentaires](../../README.md#feedback), [Confidentialité](../../README.md#privacy) et [Sécurité](../../README.md#safety)
- [Outils optionnels](../../README.md#optional-tools) : Godot, Rust, Unreal Engine 5, Unity 6, REA et agents de code
- [Compiler depuis les sources](../../README.md#build-from-source)
- Problèmes de sécurité : [SECURITY.md](../../SECURITY.md)

## Licence

Copyright (C) 2026 Turki Al Sudairy. TwinStudio est un logiciel libre distribué sous la GNU General Public License, version 3 uniquement (GPL-3.0-only). Il est fourni sans aucune garantie. Le texte complet se trouve dans [LICENSE](../../LICENSE). Les composants tiers sont listés dans [THIRD-PARTY-NOTICES.md](../../THIRD-PARTY-NOTICES.md).

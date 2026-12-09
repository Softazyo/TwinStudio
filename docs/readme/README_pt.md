<div align="center">

[English](../../README.md) · [العربية](README_ar.md) · [Deutsch](README_de.md) · [Español](README_es.md) · [Français](README_fr.md) · [Italiano](README_it.md) · **Português** · [Türkçe](README_tr.md) · [Русский](README_ru.md) · [Čeština](README_cs.md) · [Eesti](README_et.md) · [ქართული](README_ka.md) · [日本語](README_ja.md) · [한국어](README_ko.md) · [简体中文](README_zh-CN.md) · [繁體中文](README_zh-TW.md) · [ไทย](README_th.md) · [Tiếng Việt](README_vi.md)

<img src="../../assets/glass-mark.png" alt="Logotipo do TwinStudio" width="200">

# TwinStudio

### Crie seus próprios sites, apps, jogos e ferramentas de código com IA, no seu próprio PC.

**Descreva com suas próprias palavras. Escolha qual IA vai construir. Guarde todas as versões.**

[![Versão mais recente](https://img.shields.io/github/v/release/Softazyo/TwinStudio?include_prereleases&style=flat-square&label=release)](https://github.com/Softazyo/TwinStudio/releases)
[![Licença: GPL-3.0-only](https://img.shields.io/badge/license-GPL--3.0--only-blue?style=flat-square)](../../LICENSE)
![Windows 10 e 11, 64 bits](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=flat-square&logo=windows&logoColor=white)
![18 idiomas](https://img.shields.io/badge/languages-18-8A2BE2?style=flat-square)

**[Baixar a beta](https://github.com/Softazyo/TwinStudio/releases/latest)** · [Todos os detalhes em inglês](../../README.md)

</div>

> [!NOTE]
> **Beta pública.** O TwinStudio funciona, mas ainda é novo. Espere algumas arestas e, por favor, conte o que encontrar (veja [Comentários](../../README.md#feedback), em inglês).

<div align="center">
<img src="../../docs/assets/screenshots/home.png" alt="A página inicial do TwinStudio: descreva o que você quer construir e depois escolha Site, App, Jogo original ou Ferramenta de código" width="1100">
</div>

---

O TwinStudio é um app de desktop para Windows para criar seus próprios sites, pequenos apps, jogos e ferramentas de código com IA. Você descreve o que quer, escolhe qual IA vai construir, e o TwinStudio transforma o resultado em um projeto que você pode pré-visualizar, comparar, alterar e guardar em versões.

Você escolhe a IA:

- um **modelo local** no seu próprio PC (qualquer servidor compatível com OpenAI, como llama.cpp, LM Studio ou Ollama),
- um **modelo na sua rede doméstica**,
- uma **IA na nuvem** com a sua própria chave de API (OpenAI, Anthropic, Gemini, NVIDIA ou OpenRouter),
- um **agente de programação**: o Claude Code, se você tiver, ou o OpenCode, que o TwinStudio instala para você com um clique.

## O que você pode criar

### Sites e apps

Descreva uma página ou um pequeno app e clique em **Iniciar criação**. Cada projeto guarda um registro do que aconteceu, quanto tempo levou, quantos tokens a IA usou e quanto custou. Com **Peça uma alteração** você descreve mudanças em palavras simples: cada alteração fica aguardando como rascunho até você escolher **Manter** ou **Descartar**, e qualquer versão anterior pode ser usada de novo.

<div align="center">
<img src="../../docs/assets/screenshots/website-project.png" alt="Um projeto de site no TwinStudio: o que aconteceu, o plano, a caixa de alterações, tempo, tokens e custo" width="900">
<br><sub>A página do projeto do site de uma padaria, construído por um modelo local.</sub>
<br><br>
<img src="../../docs/assets/screenshots/website-result.png" alt="O site da padaria que o TwinStudio construiu: cabeçalho, boas-vindas e cardápio de pães com preços" width="720">
<br><sub>A página que ele construiu.</sub>
</div>

**Estudar um site público.** O TwinStudio pode olhar uma página pública do jeito que um visitante a vê (capturas de tela, cores, fontes, layout, títulos) e usar isso como objetivo. Depois ele compara a sua criação com o original e a refina rodada após rodada. O modo Essencial guarda só o que um visitante consegue ver. O modo Completo também guarda o HTML e as folhas de estilo da página, e é feito para o seu próprio site ou para um que você tenha permissão para estudar.

### Jogos: Godot 4, Rust, Unreal Engine 5 e Unity 6

Um jogo construído por um agente de programação é um projeto de verdade para o seu motor de jogo: um projeto Godot 4, código Rust com [macroquad](https://macroquad.rs/), um projeto C++ do Unreal Engine 5 ou um projeto C# do Unity 6. O TwinStudio verifica o jogo, envia os erros de volta ao agente para corrigir e deixa você **Jogar**. Você pode adicionar suas próprias imagens, sons, modelos 3D e fontes para a IA usar.

<div align="center">
<img src="../../docs/assets/screenshots/game-project.png" alt="Um projeto de jogo Godot: rodadas de correção do agente, o Godot não encontrou erros, os arquivos do jogo e o botão Jogar" width="900">
<br><sub>O agente corrigiu dois erros sozinho; depois o Godot não encontrou nenhum.</sub>
<br><br>
<img src="../../docs/assets/screenshots/game-play.png" alt="Star Catcher, um pequeno jogo Godot feito no TwinStudio: um foguete pegando estrelas e desviando de pedras" width="640">
<br><sub>Star Catcher, rodando no Godot.</sub>
</div>

### Olhar dentro de um software

Com as ferramentas opcionais do [REA](https://github.com/morluto/rea) instaladas, o **Inspecionar software** mostra do que um programa é feito: o tipo de arquivo, as proteções, a assinatura, as bibliotecas que ele usa e o motor com que foi construído. No modo **Avançado**, a bancada lista cada função, mostra código legível, strings, importações, bytes e quem chama o quê, e permite perguntar a uma IA local o que uma função faz.

<div align="center">
<img src="../../docs/assets/screenshots/workbench.png" alt="A bancada do modo Avançado: uma lista das funções de um programa e um gráfico do que chama uma função e do que ela chama" width="900">
<br><sub>A bancada mostrando o que chama uma função no notepad.exe, e o que ela chama.</sub>
</div>

### 18 idiomas

English, العربية, Deutsch, Español, Français, Italiano, Português, Türkçe, Русский, Čeština, Eesti, ქართული, 日本語, 한국어, 简体中文, 繁體中文, ไทย e Tiếng Việt. Em árabe, o app inteiro passa a ser da direita para a esquerda.

<div align="center">
<img src="../../docs/assets/screenshots/arabic.png" alt="O TwinStudio em árabe, organizado da direita para a esquerda" width="900">
</div>

## Seu PC, suas regras

- **Local primeiro.** Seus projetos ficam no seu PC. Uma IA na nuvem só é usada depois que você concorda, e o TwinStudio mostra antes o que será enviado.
- **Código feito por IA não é confiável.** As páginas são pré-visualizadas em uma janela bloqueada, sem internet e sem acesso aos seus arquivos. Os jogos são verificados e jogados em uma caixa de segurança (detalhes em [Segurança](../../README.md#safety), em inglês).
- **Quem manda é você.** A IA pode fazer perguntas antes de construir, os plugins pedem permissão antes de cada chamada de ferramenta, e nada é publicado ou instalado sem você.

<div align="center">
<img src="../../docs/assets/screenshots/settings-ai.png" alt="Configurações, Construtores de IA: IAs locais, na rede doméstica e na nuvem, e agentes de programação" width="440">
<img src="../../docs/assets/screenshots/settings-safety.png" alt="Configurações, Segurança: perguntas do construtor, modo automático, limites que nunca mudam e envio para a nuvem" width="440">
</div>

## Instalação

O TwinStudio precisa do Windows 10 ou 11 (64 bits).

1. Abra a página [Releases](https://github.com/Softazyo/TwinStudio/releases) e baixe o `TwinStudio-<version>-win-x64.zip` mais recente.
2. Opcional, mas recomendado: confira a impressão digital do download. No PowerShell, execute `Get-FileHash .\TwinStudio-<version>-win-x64.zip` e compare o resultado com o SHA-256 mostrado na página da versão.
3. Descompacte onde quiser e execute `TwinStudio.exe`. Mantenha os outros arquivos junto dele.

**"O Windows protegeu o computador."** A beta ainda não tem assinatura de código, por isso o Windows SmartScreen pode mostrar um aviso na primeira vez. Escolha **Mais informações → Executar assim mesmo** somente se você baixou o zip da página Releases deste projeto e a impressão digital confere.

## Perguntas frequentes

**É grátis?** Sim. O TwinStudio é gratuito e de código aberto (GPL-3.0-only). Uma IA local não custa nada para usar; uma IA na nuvem é cobrada pelo provedor na sua própria chave, e o TwinStudio mostra o custo.

**Preciso de conexão com a internet?** Não com uma IA local. A internet só é usada para o que você escolher: uma IA na nuvem, estudar um site, downloads em Configurações → Motores, a verificação de atualizações e os formulários de comentários.

**Qual IA devo usar?** Um modelo local é grátis e privado se o seu PC tiver uma boa placa de vídeo. Para jogos, um agente de programação como Claude Code ou OpenCode faz o melhor trabalho.

**Ele copia sites?** Ele estuda a aparência de uma página pública e constrói a sua própria versão. Use o modo Completo apenas no seu próprio site ou em um que você tenha permissão para estudar.

**A beta é segura?** O código feito por IA roda em uma janela bloqueada ou em uma caixa de segurança, e o TwinStudio nunca instala nada por conta própria. Nenhum sistema de segurança é perfeito, então só construa e execute coisas que você se sinta à vontade para rodar no seu PC.

## Mais detalhes (em inglês)

- [Atualizações](../../README.md#updates), [Comentários](../../README.md#feedback), [Privacidade](../../README.md#privacy) e [Segurança](../../README.md#safety)
- [Ferramentas opcionais](../../README.md#optional-tools): Godot, Rust, Unreal Engine 5, Unity 6, REA e agentes de programação
- [Compilar a partir do código-fonte](../../README.md#build-from-source)
- Problemas de segurança: [SECURITY.md](../../SECURITY.md)

## Licença

Copyright (C) 2026 Turki Al Sudairy. O TwinStudio é software livre sob a GNU General Public License, somente a versão 3 (GPL-3.0-only). Ele vem sem nenhuma garantia. O texto completo está em [LICENSE](../../LICENSE). Os componentes de terceiros estão listados em [THIRD-PARTY-NOTICES.md](../../THIRD-PARTY-NOTICES.md).

# Privacy

TwinStudio is a desktop app. It has no account, no analytics and no tracking, and the project has no server that receives your data.

## What stays on your PC

Your projects, briefs, pictures, versions, website studies and settings are stored on your PC: in TwinStudio's folder under `%APPDATA%\TwinStudio`, or in the project folders you choose. API keys are encrypted with Windows' data protection before they are saved.

## When something leaves your PC

TwinStudio connects to the internet only for these actions, and only when you start them:

| Action | Who receives it | What is sent |
| --- | --- | --- |
| A build, change or question with a **cloud AI** | The provider you chose (OpenAI, Anthropic, Google Gemini, NVIDIA or OpenRouter) | Your brief and, if you allow it, a summary or screenshots of a studied website. TwinStudio asks before each cloud send and shows what will be sent. Your API key goes to that provider only. OpenRouter may pass the request on to the model's own provider. |
| A build with a **coding agent** that uses a cloud model | The agent's provider (for example Anthropic for Claude Code) | What the agent reads in its copy of the project. TwinStudio asks first. |
| **Load models** in Settings | The provider you chose | Your API key, to list its models. No project text. |
| A **website study** or **Read website details** | The website you entered | Ordinary page requests, as a visitor's browser would make. |
| A **download** in Settings → Engines | GitHub (the tool's official release page) | An ordinary download request. |
| The **update check** (only if you turned it on, or press Check now) | GitHub | A request for this project's release list. |
| **Feedback** | GitHub, in your own browser | Nothing is sent until you press Submit on GitHub's page. The form holds your title, details, the TwinStudio version, the Windows version and the app language. |

Every request reveals your internet address to the receiver, as any connection does.

**Local only** in Settings → Privacy blocks every cloud AI.

Local models and models on your home network receive your brief, but they run on machines you control.

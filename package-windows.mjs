import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCatalogues } from './i18n-build.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
const output = join(root, 'release', 'TwinStudio-win-x64');
const app = join(output, 'resources', 'app');
const runtime = join(output, 'electron.exe');
const executable = join(output, 'TwinStudio.exe');
if (!existsSync(runtime) && !existsSync(executable)) throw new Error('Extract the Windows x64 Electron runtime into release/TwinStudio-win-x64 first.');
mkdirSync(app, { recursive: true });
// The window loads assets/i18n/<code>.js; write them from the JSON catalogues so the package never ships stale text.
buildCatalogues();
// The safety box of the automatic Godot check (sandbox/Sandbox.cs), built with the C# compiler that ships with Windows.
const csc = join(process.env.WINDIR ?? 'C:\\Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');
if (!existsSync(csc)) throw new Error('The C# compiler of .NET Framework 4 was not found; it builds sandbox/twinstudio-sandbox.exe.');
execFileSync(csc, ['/nologo', '/optimize', '/platform:x64', '/target:exe', '/out:' + join(root, 'sandbox', 'twinstudio-sandbox.exe'), join(root, 'sandbox', 'Sandbox.cs')], { stdio: 'inherit' });
// Unreal's helper (sandbox/UnrealSetup.cs): lists the graphics cards and gives the box read access to Unreal's
// identifier key after the owner agrees. It never runs a program.
execFileSync(csc, ['/nologo', '/optimize', '/platform:x64', '/target:exe', '/out:' + join(root, 'sandbox', 'twinstudio-unreal-setup.exe'), join(root, 'sandbox', 'UnrealSetup.cs')], { stdio: 'inherit' });
for (const item of ['package.json', 'main.mjs', 'languages.mjs', 'preload.cjs', 'inspect.mjs', 'website.mjs', 'study-website.mjs', 'build-project.mjs', 'compare-build.mjs', 'build-queue.mjs', 'ai-detect.mjs', 'project-history.mjs', 'ask-change.mjs', 'safety.mjs', 'engines.mjs', 'rea-run.mjs', 'workbench.mjs', 'workbench-panels.mjs', 'plugins.mjs', 'agents.mjs', 'godot.mjs', 'rust.mjs', 'rust-kit', 'unreal.mjs', 'unity.mjs', 'game-assets.mjs', 'site-serve.mjs', 'release-info.mjs', 'index.html', 'studio.css', 'studio.js', 'assets', 'sandbox', 'LICENSE', 'THIRD-PARTY-NOTICES.md']) {
  // TwinStudio's own licence (GPL-3.0-only) goes into resources/app; Electron's MIT LICENSE stays next to TwinStudio.exe.
  if (item === 'LICENSE' && !existsSync(join(root, item))) continue;
  cpSync(join(root, item), join(app, item), { recursive: true });
}
if (!existsSync(executable)) renameSync(runtime, executable);
console.log(executable);

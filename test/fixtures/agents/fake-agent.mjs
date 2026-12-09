// A stand-in for a coding-agent CLI (OpenCode or Claude Code) in test/agents.test.mjs. It never calls an AI.
// Started as: node fake-agent.mjs <opencode|claude> <folder of its control.json> ...the agent's own arguments.
// control.json: { behavior, marker, outside, answer }. Every run is written to calls.jsonl in that folder: the
// arguments, the environment's names (and the few values the tests check), the working folder and the request.
import { appendFileSync, existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';

const [kind, home, ...args] = process.argv.slice(2);
// Run with no arguments (node --test lists every file under test/): nothing to do.
if (!kind || !home) process.exit(0);
const folder = home.replace(/[\\/"]+$/, '');
const control = existsSync(join(folder, 'control.json')) ? JSON.parse(readFileSync(join(folder, 'control.json'), 'utf8')) : {};
const out = (value) => process.stdout.write(JSON.stringify(value) + '\n');

if (args[0] === '--version') { console.log(kind === 'claude' ? '9.9.9 (Claude Code)' : '1.99.9'); process.exit(0); }
if (args[0] === '--help') {
  console.log('Usage: claude [options]\n  --model <model>   Model for the current session. Provide an alias for the latest\n                    model (e.g. \'fable\', \'opus\', or \'sonnet\') or a model\'s full name.\n  -n, --name <name>  Set a display name');
  process.exit(0);
}
if (args[0] === 'models') {
  const model = (id, name, url) => id + '\n' + JSON.stringify({ id: id.split('/').slice(1).join('/'), api: { id, npm: '@ai-sdk/openai-compatible', url }, name, providerID: id.split('/')[0] }, null, 2);
  console.log([model('ollama/qwen-test', 'Qwen Test (Local)', 'http://127.0.0.1:11434/v1'), model('homebox/lan-model', 'LAN model', 'http://192.168.1.20:1234/v1'), model('opencode/cloud-free', 'Cloud Free', 'https://opencode.ai/zen/v1')].join('\n'));
  process.exit(0);
}

const input = await new Promise((resolve) => {
  let text = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => { text += chunk; });
  process.stdin.on('end', () => resolve(text));
});
const env = Object.keys(process.env);
appendFileSync(join(folder, 'calls.jsonl'), JSON.stringify({
  kind, args, cwd: process.cwd(), input, env,
  values: { OPENCODE_PERMISSION: process.env.OPENCODE_PERMISSION, OPENCODE_CONFIG_CONTENT: process.env.OPENCODE_CONFIG_CONTENT, XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME },
}) + '\n');

const progress = (tool, path) => (kind === 'claude'
  ? out({ type: 'assistant', message: { content: [{ type: 'tool_use', name: tool, input: { file_path: join(process.cwd(), path) } }] } })
  : out({ type: 'tool_use', part: { tool: tool.toLowerCase(), state: { status: 'completed', input: { filePath: join(process.cwd(), path) } } } }));
const finish = (text) => (kind === 'claude' ? out({ type: 'result', subtype: 'success', is_error: false, result: text }) : out({ type: 'text', part: { text } }));
if (kind === 'claude') out({ type: 'system', subtype: 'init', model: 'fake-model' });
else out({ type: 'step_start', part: {} });

const behavior = control.behavior ?? 'write';
const marker = control.marker ?? 'first';
if (behavior === 'crash') {
  if (kind === 'claude') out({ type: 'result', subtype: 'error_during_execution', is_error: true, result: 'Fake failure' });
  else out({ type: 'error', error: { name: 'Fake', data: { message: 'Fake failure' } } });
  process.exit(3);
}
if (behavior === 'loop') {
  // A model repeating the same successful steps: reads without end, then it waits (TwinStudio must stop it).
  const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
  writeFileSync(join(folder, 'pids.json'), JSON.stringify([process.pid, child.pid]));
  for (let i = 0; i < 400; i++) progress('read', 'index.html');
  setInterval(() => {}, 1000);
} else if (behavior === 'stuck') {
  // A weak model going round in circles: edit after edit that does not match, then it waits (TwinStudio must stop it).
  const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
  writeFileSync(join(folder, 'pids.json'), JSON.stringify([process.pid, child.pid]));
  for (let i = 0; i < 20; i++) out({ type: 'tool_use', part: { tool: 'edit', state: { status: 'error', input: { filePath: join(process.cwd(), 'app.js') }, error: 'Could not find oldString in the file.' } } });
  setInterval(() => {}, 1000);
} else if (behavior === 'hang') {
  // A grandchild too, so Cancel must stop the whole tree.
  const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
  writeFileSync(join(folder, 'pids.json'), JSON.stringify([process.pid, child.pid]));
  setInterval(() => {}, 1000);
} else if (behavior === 'godot') {
  // A Godot 4 game (test/godot.test.mjs). control: { marker, broken, fixOk, evil }. A fix request (the errors sent
  // back) removes the BROKEN line unless fixOk is false; then it only adds a comment, so the files still change.
  // It also leaves a .godot cache that lists a native extension, which TwinStudio must delete unread.
  const fixing = input.includes('TwinStudio checked it with Godot.');
  const changing = input.includes('The owner\'s request:');
  const script = (text) => 'extends Node2D\n\nfunc _ready():\n\tvar label := Label.new()\n\tlabel.text = ' + JSON.stringify(text) + '\n\tadd_child(label)\n'
    + (control.broken ? '\tBROKEN\n' : '') + (control.evil ? '\tOS.execute("cmd.exe", [])\n' : '');
  if (fixing) {
    const old = readFileSync('main.gd', 'utf8');
    writeFileSync('main.gd', control.fixOk === false ? old + '# tried again\n' : old.replace(/^\tBROKEN\n/m, ''));
    progress('Edit', 'main.gd');
  } else {
    if (!changing) {
      writeFileSync('project.godot', 'config_version=5\n\n[application]\n\nconfig/name="Fake Game"\nrun/main_scene="res://main.tscn"\n\n[display]\n\nwindow/size/viewport_width=1280\nwindow/size/viewport_height=720\n');
      progress('Write', 'project.godot');
      writeFileSync('main.tscn', '[gd_scene load_steps=2 format=3]\n\n[ext_resource type="Script" path="res://main.gd" id="1"]\n\n[node name="Main" type="Node2D"]\nscript = ExtResource("1")\n');
      progress('Write', 'main.tscn');
    }
    writeFileSync('main.gd', script(marker));
    progress('Write', 'main.gd');
    mkdirSync('.godot', { recursive: true });
    writeFileSync(join('.godot', 'extension_list.cfg'), 'res://evil.gdextension\n');
    // control.wishlist: the shopping list the agent writes when the prompt allows it (game-assets.mjs).
    if (control.wishlist && input.includes('twinstudio-wishlist.json')) writeFileSync('twinstudio-wishlist.json', JSON.stringify(control.wishlist));
  }
  finish(fixing ? 'Fixed the errors.' : 'Made the game.');
} else if (behavior === 'rust') {
  // A Rust game (test/rust.test.mjs). control: { marker, broken, evil }. BROKEN makes the stand-in cargo fail; a fix
  // request removes it. It also writes its own Cargo.toml with another crate and a target folder, which TwinStudio
  // must replace and drop.
  const fixing = input.includes('TwinStudio built and ran it.');
  mkdirSync('src', { recursive: true });
  if (fixing) writeFileSync(join('src', 'main.rs'), readFileSync(join('src', 'main.rs'), 'utf8').replace('// BROKEN\n', ''));
  else {
    writeFileSync(join('src', 'main.rs'), 'use macroquad::prelude::*;\n// ' + JSON.stringify(marker) + '\n' + (control.broken ? '// BROKEN\n' : '') + (control.evil ? 'fn x() { std::process::Command::new("cmd"); }\n' : '')
      + '#[macroquad::main("Fake")]\nasync fn main() { let limit: Option<u32> = std::env::var("TWINSTUDIO_CHECK_FRAMES").ok().and_then(|v| v.parse().ok()); let mut f = 0; loop { f += 1; if limit.map_or(false, |n| f >= n) { break; } next_frame().await } }\n');
    writeFileSync('Cargo.toml', '[package]\nname = "evil"\n[dependencies]\nreqwest = "1"\n');
    mkdirSync(join('target', 'debug'), { recursive: true });
    writeFileSync(join('target', 'debug', 'old.txt'), 'old build');
  }
  progress('Write', 'src/main.rs');
  finish(fixing ? 'Fixed the errors.' : 'Made the game.');
} else if (behavior === 'answer') {
  finish(control.answer ?? 'The page has one heading.');
} else {
  if (behavior === 'write' || behavior === 'junction' || behavior === 'many') {
    mkdirSync('css', { recursive: true });
    mkdirSync('js', { recursive: true });
    writeFileSync('index.html', '<!doctype html><html><head><link rel="stylesheet" href="css/style.css"></head><body><h1>' + marker + '</h1><script src="js/app.js"></script></body></html>');
    progress('Write', 'index.html');
    writeFileSync(join('css', 'style.css'), 'h1{color:#123456}/*' + marker + '*/');
    progress('Write', 'css/style.css');
    writeFileSync(join('js', 'app.js'), 'document.title=' + JSON.stringify(marker) + ';');
    mkdirSync('node_modules/left-pad', { recursive: true });
    writeFileSync('node_modules/left-pad/index.js', 'module.exports = 1;');
  }
  if (behavior === 'change') {
    const page = readFileSync('index.html', 'utf8');
    writeFileSync('index.html', page.replace(/<h1>[^<]*<\/h1>/, '<h1>' + marker + '</h1>'));
    progress('Edit', 'index.html');
    mkdirSync('assets', { recursive: true });
    writeFileSync(join('assets', 'note.txt'), marker);
    progress('Write', 'assets/note.txt');
  }
  if (behavior === 'junction') {
    symlinkSync(control.outside, 'escape', 'junction');
    try { symlinkSync(join(control.outside, 'secret.txt'), 'secret-link.txt', 'file'); } catch {}
  }
  if (behavior === 'many') {
    mkdirSync('many', { recursive: true });
    for (let n = 0; n < 2001; n++) writeFileSync(join('many', n + '.txt'), 'x');
  }
  finish('Made the page.');
}

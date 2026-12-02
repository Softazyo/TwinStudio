// A stand-in for the Godot console program in test/godot.test.mjs. It never runs a game.
// Started as: node fake-godot.mjs <folder of its control.json> ...Godot's own arguments (--headless --path <p> ...).
// control.json: { hang: 'import' | 'run', exitCode, noise }. Every run is written to calls.jsonl in that folder: the
// arguments, the working folder, the data folders it was given and whether a .godot cache was there when it started.
// --import makes a .godot folder in the project, as Godot does. The game run prints a Godot-style SCRIPT ERROR for
// every line of a .gd file that says BROKEN, so a test controls the errors through the project's own files.
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join, relative } from 'node:path';

const [home, ...args] = process.argv.slice(2);
// Run with no arguments (node --test lists every file under test/): nothing to do.
if (!home) process.exit(0);
const folder = home.replace(/[\\/"]+$/, '');
const control = existsSync(join(folder, 'control.json')) ? JSON.parse(readFileSync(join(folder, 'control.json'), 'utf8')) : {};
const project = args[args.indexOf('--path') + 1];
const stage = args.includes('--import') ? 'import' : args.includes('--quit-after') ? 'run' : args.includes('-e') ? 'editor' : 'play';
appendFileSync(join(folder, 'calls.jsonl'), JSON.stringify({
  args, stage, cwd: process.cwd(), cache: existsSync(join(project, '.godot')),
  env: { APPDATA: process.env.APPDATA, LOCALAPPDATA: process.env.LOCALAPPDATA, TEMP: process.env.TEMP },
}) + '\n');
// What Godot writes to its own data folder (APPDATA\Godot): the test checks it lands in the folder it was given.
try { mkdirSync(join(process.env.APPDATA, 'Godot'), { recursive: true }); writeFileSync(join(process.env.APPDATA, 'Godot', 'touched.txt'), stage); } catch {}
if (control.noise !== false) console.log('Godot Engine v4.7.2.stable.official.fake - https://godotengine.org');
if (control.hang === stage) {
  // A grandchild too, so the time limit and Cancel must stop the whole tree.
  const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
  writeFileSync(join(folder, 'pids.json'), JSON.stringify([process.pid, child.pid]));
  setInterval(() => {}, 1000);
} else {
  if (stage === 'import') mkdirSync(join(project, '.godot', 'imported'), { recursive: true });
  if (stage === 'run') {
    const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? (entry.name === '.godot' ? [] : walk(join(dir, entry.name))) : [join(dir, entry.name)]));
    for (const file of walk(project).filter((path) => path.endsWith('.gd'))) {
      readFileSync(file, 'utf8').split('\n').forEach((line, index) => {
        if (!line.includes('BROKEN')) return;
        console.error('SCRIPT ERROR: Parse Error: Identifier "BROKEN" not declared in the current scope.');
        console.error('          at: GDScript::reload (res://' + relative(project, file).replace(/\\/g, '/') + ':' + (index + 1) + ')');
      });
    }
    console.log('WARNING: this line is not an error');
  }
  // exitCode, not exit(): exit() can cut off output still on its way through the pipe.
  process.exitCode = control.exitCode ?? 0;
}

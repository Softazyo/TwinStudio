// Makes the release download from the packaged build: release/TwinStudio-<version>-win-x64.zip, plus its SHA-256
// in release/TwinStudio-<version>-win-x64.zip.sha256.txt to paste into the GitHub release notes.
// Run `npm run package:windows` first. Uses Windows' own tar (bsdtar), which writes zip files with -a.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const build = join(root, 'release', 'TwinStudio-win-x64');
if (!existsSync(join(build, 'TwinStudio.exe'))) throw new Error('Run npm run package:windows first.');
if (!existsSync(join(build, 'resources', 'app', 'sandbox', 'twinstudio-sandbox.exe'))) throw new Error('The build has no safety box. Run npm run package:windows again.');
const name = 'TwinStudio-' + version + '-win-x64.zip';
const zip = join(root, 'release', name);
rmSync(zip, { force: true });
const tar = join(process.env.WINDIR ?? 'C:\\Windows', 'System32', 'tar.exe');
execFileSync(tar, ['-a', '-c', '-f', zip, '-C', join(root, 'release'), 'TwinStudio-win-x64'], { stdio: 'inherit' });
const hash = createHash('sha256').update(readFileSync(zip)).digest('hex').toUpperCase();
writeFileSync(zip + '.sha256.txt', hash + '  ' + name + '\n');
console.log(name);
console.log('SHA-256: ' + hash);

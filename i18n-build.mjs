// Writes assets/i18n/<code>.js from assets/i18n/<code>.json. The window loads the .js files, because the page's
// content policy (default-src 'none') does not allow fetching the JSON. Run with `npm run i18n`; packaging runs it too.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const i18nFolder = fileURLToPath(new URL('./assets/i18n/', import.meta.url));

export function catalogueScript(code, catalogue) {
  return '// Generated from ' + code + '.json by i18n-build.mjs. Edit the JSON file, then run npm run i18n.\n'
    + '(window.TWINSTUDIO_I18N = window.TWINSTUDIO_I18N || {})[' + JSON.stringify(code) + '] = ' + JSON.stringify(catalogue, null, 1) + ';\n';
}

export function buildCatalogues() {
  const written = [];
  for (const file of readdirSync(i18nFolder).filter((name) => name.endsWith('.json')).sort()) {
    const code = file.slice(0, -'.json'.length);
    const catalogue = JSON.parse(readFileSync(join(i18nFolder, file), 'utf8'));
    writeFileSync(join(i18nFolder, code + '.js'), catalogueScript(code, catalogue));
    written.push(code);
  }
  return written;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) console.log('Catalogues: ' + buildCatalogues().join(', '));

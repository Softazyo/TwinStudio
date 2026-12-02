// The two website-study modes (Skimmed and Full in English) must use the same names in every text of a language.
// They were once renamed in English only, and the other 17 languages kept the old names for months; this catches that.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { languageCodes } from '../languages.mjs';

const read = async (code) => JSON.parse(await readFile(new URL(`../assets/i18n/${code}.json`, import.meta.url), 'utf8'));
// A name may take endings in sentences (Russian беглом, Arabic السطحي), so look for its stem.
const stem = (label) => label.toLocaleLowerCase().slice(0, Math.max(3, [...label].length - 2));

// The names each language used before Skimmed/Full reached it (Clean room / Deep). They must not come back.
const retired = {"ar": ["الغرفة النظيفة", "عميق"], "de": ["Reinraum", "Gründlich"], "ka": ["სუფთა ოთახი", "ღრმა"], "fr": ["Salle blanche", "Approfondi"], "it": ["Camera bianca", "Approfondito"], "ja": ["クリーンルーム", "ディープ"], "zh-CN": ["净室", "深度"], "zh-TW": ["淨室", "深度"], "ru": ["Чистая комната", "Глубокий"], "ko": ["클린룸", "심층"], "cs": ["Čistá místnost", "Hloubkový"], "es": ["Sala limpia", "Profundo"], "vi": ["Phòng sạch", "Chuyên sâu"], "pt": ["Sala limpa", "Profundo"], "tr": ["Temiz oda", "Derin"], "th": ["คลีนรูม", "เชิงลึก"], "et": ["Puhas ruum", "Sügav"]};

test('every language names the Skimmed and Full study modes the same way in every text', async () => {
  const en = await read('en');
  // If you rename a mode in English, rename it in all 17 other languages too, then update these two lines.
  assert.equal(en['study.clean'], 'Skimmed', 'the English mode name changed: rename it in all 17 other languages too');
  assert.equal(en['study.deep'], 'Full', 'the English mode name changed: rename it in all 17 other languages too');
  const skimmedKeys = Object.keys(en).filter((key) => /\bSkimmed\b/.test(en[key]));
  const fullKeys = Object.keys(en).filter((key) => /\bFull\b(?! log)/.test(en[key]));
  assert.ok(skimmedKeys.length >= 10 && fullKeys.length >= 15);
  for (const code of languageCodes.filter((c) => c !== 'en')) {
    const texts = await read(code);
    const skimmed = texts['study.clean'];
    const full = texts['study.deep'];
    assert.ok(skimmed && full && skimmed !== full, `${code}: two different mode names`);
    for (const old of retired[code] ?? []) {
      const stale = Object.keys(texts).filter((key) => key !== 'pp.details.fullLog' && texts[key].includes(old));
      assert.deepEqual(stale, [], `${code}: the retired mode name "${old}" is back`);
    }
    for (const key of skimmedKeys) assert.ok(texts[key].toLocaleLowerCase().includes(stem(skimmed)), `${code} ${key} should name the mode "${skimmed}": ${texts[key]}`);
    for (const key of fullKeys) assert.ok(texts[key].toLocaleLowerCase().includes(stem(full)), `${code} ${key} should name the mode "${full}": ${texts[key]}`);
  }
});

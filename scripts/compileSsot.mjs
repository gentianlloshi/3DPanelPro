#!/usr/bin/env node
/**
 * Compiles modular SSOT chapters (docs/ssot/00_*.md .. 19_*.md)
 * into a single unified document at docs/SSOT_UNIFIED.md.
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = process.cwd();
const SSOT_DIR = path.join(ROOT_DIR, 'docs', 'ssot');
const OUTPUT_FILE = path.join(ROOT_DIR, 'docs', 'SSOT_UNIFIED.md');

const CHAPTER_FILES = [
  '00_produkti.md',
  '01_arkitektura.md',
  '02_harta_e_kodit.md',
  '03_modeli_i_te_dhenave.md',
  '04_konstantet_e_prodhimit.md',
  '05_rregullat_e_biznesit.md',
  '06_bom_dhe_lista_e_prerjes.md',
  '07_pamjet_2d_3d.md',
  '08_ura_me_3dsmax.md',
  '09_sistemi_ui_ux.md',
  '10_katalogu_i_vecorive.md',
  '11_recetat_e_zgjerimit.md',
  '12_testimi_dhe_cilesia.md',
  '13_konventat.md',
  '14_ceshtjet_e_njohura.md',
  '15_tabela_e_hendeqeve.md',
  '16_regjistri_i_vendimeve.md',
  '17_roadmap.md',
  '18_shtojca.md',
  '19_faq.md',
];

function slugify(id) {
  return id
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const sections = [];
const tocLines = [];

for (const filename of CHAPTER_FILES) {
  const fullPath = path.join(SSOT_DIR, filename);
  if (!fs.existsSync(fullPath)) {
    console.warn(`[compileSsot] Paralajmërim: mungon kapitulli ${filename}`);
    continue;
  }
  const content = fs.readFileSync(fullPath, 'utf8').trim();
  const firstHeadingMatch = content.match(/^#\s+(.+)$/m);
  const title = firstHeadingMatch ? firstHeadingMatch[1].trim() : filename;
  const anchor = `ssot-${slugify(filename.replace(/\.md$/, ''))}`;

  tocLines.push(`- [${title}](#${anchor}) (\`docs/ssot/${filename}\`)`);
  sections.push(`<a id="${anchor}"></a>\n\n${content}`);
}

const header = [
  '# 3DPanel Studio — Dokumentacioni i Unifikuar SSOT (v2.13.0)',
  '',
  '> **Shënim:** Ky skedar gjenerohet automatikisht nga kapitujt modularë në `docs/ssot/` përmes komandës `npm run build:docs` (`scripts/compileSsot.mjs`). Mos e editoni direkt këtë skedar — editoni kapitujt përkatës në `docs/ssot/`.',
  '',
  `- **Versioni:** \`v2.13.0\``,
  `- **Data e Kompilimit:** ${new Date().toISOString().slice(0, 10)}`,
  `- **Kapituj të Përfshirë:** ${sections.length}`,
  '',
  '## Tabela e Përmbajtjes',
  '',
  ...tocLines,
  '',
  '---',
  '',
].join('\n');

const output = `${header}${sections.join('\n\n---\n\n')}\n`;
fs.writeFileSync(OUTPUT_FILE, output, 'utf8');
console.log(`[compileSsot] U gjenerua me sukses: docs/SSOT_UNIFIED.md (${sections.length} kapituj, ${output.length} karaktere).`);

import fs from 'node:fs';
import path from 'node:path';

const STYLE_DIRS = ['src/app', 'src/components', 'src/domain'];
const COPY_DIRS = ['src/app', 'src/components', 'src/lib'];
const FILE_EXTS = new Set(['.ts', '.tsx']);
const IGNORE_MARKER = 'conventions-ignore';

const ARBITRARY_HEX_CLASS_RE =
  /\b(?:bg|text|border|ring|from|via|to|fill|stroke|outline|decoration|divide|placeholder|accent|caret|shadow)-\[#[0-9a-fA-F]{3,8}(?:\/[0-9.]+)?\]/g;
const RAW_HEX_LITERAL_RE =
  /['"`](#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8}))['"`]/g;
const TYPOGRAPHY_TOKEN_RE = /\btext-((?:display|headline|title|body|label|metric)-[a-z0-9-]+)\b/g;
const DEPRECATED_ALIAS_CLASS_RE =
  /\b(?:bg|text|border|ring|from|via|to|fill|stroke|outline|divide|placeholder|accent|caret|hover:bg|hover:text|hover:border|focus:border|dark:bg|dark:text|dark:border)-(?:nocturne-[a-z0-9-]+|bento-surface|midnight-accent)\b/g;

// Retired v1.0 fonts replaced by Mulish + Radio Canada Big + Spline Sans Mono in v1.1.
const RETIRED_FONTS_RE = /\b(?:Crimson\+Pro|Crimson Pro|crimson-pro|family=Lato|font-lato)\b/g;
const FONT_CHECK_FILES = ['tailwind.config.ts', 'src/app/layout.tsx', 'src/app/globals.css'];

// Direct usage of Google Fonts' unlayered `.material-symbols-outlined` class forces `font-size: 24px`
// over Tailwind size utilities; components must use `<MaterialIcon>` / `.material-icon` instead.
const DIRECT_MATERIAL_SYMBOLS_CLASS_RE = /\bmaterial-symbols-outlined\b/g;

// Hardcoded app version strings in UI copy drift from package.json; use useReleases().currentVersion + formatarVersaoCurta.
const HARDCODED_UI_VERSION_RE = /\bv\d+\.\d+(?:\.\d+)?\b/g;

const CHANGELOG_TOP_VERSION_RE =
  /^##\s+(?:\[v?([^\]]+)\]\([^)]+\)|v?(\d+\.\d+\.\d+[^\s]*))\s+\(\d{4}-\d{2}-\d{2}\)\s*$/m;

// High-precision avoided terms from GLOSSARY.md for user-facing UI copy.
const AVOIDED_GLOSSARY_TERMS = [
  { term: 'ementa', preferred: 'Matriz Curricular', re: /\bementas?\b/i },
  { term: 'fluxograma', preferred: 'Matriz Curricular', re: /\bfluxogramas?\b/i },
  { term: 'grade de curso', preferred: 'Matriz Curricular', re: /\bgrade de curso\b/i },
  { term: 'prova final', preferred: 'VS', re: /\bprova final\b/i },
  { term: 'exame final', preferred: 'VS', re: /\bexame final\b/i },
  { term: 'segunda chamada', preferred: 'VR', re: /\bsegunda chamada\b/i },
  { term: 'próximas entregas', preferred: 'Próximos trabalhos', re: /\bpr[oó]ximas entregas\b/i },
  { term: 'quadro de horários', preferred: 'Grade Semanal', re: /\bquadro de hor[aá]rios\b/i },
  { term: 'cronograma semanal', preferred: 'Grade Semanal', re: /\bcronograma semanal\b/i },
  { term: 'template de matéria', preferred: 'Item da Matriz', re: /\btemplate de mat[eé]ria\b/i },
  { term: 'disciplina base', preferred: 'Item da Matriz', re: /\bdisciplina base\b/i },
  { term: 'semestre curricular', preferred: 'Período', re: /\bsemestre curricular\b/i },
  { term: 'hora complementar avulsa', preferred: 'Atividade Complementar', re: /\bhora complementar avulsa\b/i },
  { term: 'atividade extracurricular', preferred: 'Atividade Complementar', re: /\batividade extracurricular\b/i },
];

function extractRegisteredFontSizeTokens() {
  const configSource = fs.readFileSync('tailwind.config.ts', 'utf8');
  const startIdx = configSource.indexOf('fontSize:');
  if (startIdx === -1) {
    throw new Error('Could not locate fontSize section in tailwind.config.ts');
  }
  const openBrace = configSource.indexOf('{', startIdx);
  let depth = 0;
  let endIdx = -1;
  for (let i = openBrace; i < configSource.length; i++) {
    if (configSource[i] === '{') depth++;
    else if (configSource[i] === '}') {
      depth--;
      if (depth === 0) {
        endIdx = i;
        break;
      }
    }
  }
  if (endIdx === -1) {
    throw new Error('Could not parse fontSize block in tailwind.config.ts');
  }

  const block = configSource.slice(openBrace + 1, endIdx);
  const tokens = new Set();
  for (const match of block.matchAll(/['"]?([a-z0-9-]+)['"]?\s*:\s*\[/g)) {
    tokens.add(match[1]);
  }
  return tokens;
}

function collectFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full));
    } else if (
      entry.isFile() &&
      FILE_EXTS.has(path.extname(entry.name)) &&
      !entry.name.includes('.test.')
    ) {
      results.push(full);
    }
  }
  return results;
}

const registeredFontSizeTokens = extractRegisteredFontSizeTokens();
const violations = [];

for (const dir of STYLE_DIRS) {
  for (const file of collectFiles(dir)) {
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, index) => {
      if (line.includes(IGNORE_MARKER)) return;
      const lineNumber = index + 1;

      const hexMatches = line.match(ARBITRARY_HEX_CLASS_RE);
      if (hexMatches) {
        for (const match of hexMatches) {
          violations.push(
            `${file}:${lineNumber} — hardcoded Tailwind hex class "${match}" (register a semantic token in tailwind.config.ts)`,
          );
        }
      }

      const trimmed = line.trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) {
        return;
      }

      const rawHexMatches = [...line.matchAll(RAW_HEX_LITERAL_RE)];
      if (rawHexMatches.length > 0) {
        for (const match of rawHexMatches) {
          violations.push(
            `${file}:${lineNumber} — hardcoded hex color literal "${match[1]}" (use a semantic Tailwind token in tailwind.config.ts)`,
          );
        }
      }

      for (const match of line.matchAll(TYPOGRAPHY_TOKEN_RE)) {
        const token = match[1];
        if (!registeredFontSizeTokens.has(token)) {
          violations.push(
            `${file}:${lineNumber} — undefined typography token "text-${token}" (not registered in tailwind.config.ts fontSize)`,
          );
        }
      }

      const deprecatedMatches = line.match(DEPRECATED_ALIAS_CLASS_RE);
      if (deprecatedMatches) {
        for (const match of deprecatedMatches) {
          violations.push(
            `${file}:${lineNumber} — deprecated alias token "${match}" (use v1.1.1 semantic tokens in tailwind.config.ts)`,
          );
        }
      }

      const materialClassMatches = line.match(DIRECT_MATERIAL_SYMBOLS_CLASS_RE);
      if (materialClassMatches) {
        for (const match of materialClassMatches) {
          violations.push(
            `${file}:${lineNumber} — direct "${match}" class (use <MaterialIcon> / .material-icon so Tailwind icon sizes are not overridden by Google Fonts' 24px rule)`,
          );
        }
      }
    });
  }
}

if (fs.existsSync('src/app/globals.css')) {
  const lines = fs.readFileSync('src/app/globals.css', 'utf8').split('\n');
  lines.forEach((line, index) => {
    if (line.includes(IGNORE_MARKER)) return;
    if (DIRECT_MATERIAL_SYMBOLS_CLASS_RE.test(line)) {
      violations.push(
        `src/app/globals.css:${index + 1} — direct "material-symbols-outlined" rule (use ".material-icon" inside @layer components to avoid colliding with Google Fonts' unlayered 24px rule)`,
      );
    }
    DIRECT_MATERIAL_SYMBOLS_CLASS_RE.lastIndex = 0;
  });
}

for (const dir of COPY_DIRS) {
  for (const file of collectFiles(dir)) {
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, index) => {
      if (line.includes(IGNORE_MARKER)) return;
      const trimmed = line.trim();
      if (
        trimmed.startsWith('//') ||
        trimmed.startsWith('*') ||
        trimmed.startsWith('/*') ||
        trimmed.startsWith('{/*')
      ) {
        return;
      }
      const lineNumber = index + 1;

      for (const { term, preferred, re } of AVOIDED_GLOSSARY_TERMS) {
        if (re.test(line)) {
          violations.push(
            `${file}:${lineNumber} — avoided GLOSSARY.md term "${term}" (use "${preferred}")`,
          );
        }
      }

      if (!trimmed.startsWith('import ')) {
        const versionMatches = line.match(HARDCODED_UI_VERSION_RE);
        if (versionMatches) {
          for (const match of versionMatches) {
            violations.push(
              `${file}:${lineNumber} — hardcoded app version "${match}" in UI code (derive dynamically from useReleases().currentVersion and formatarVersaoCurta)`,
            );
          }
        }
      }
    });
  }
}

for (const file of FONT_CHECK_FILES) {
  if (!fs.existsSync(file)) continue;
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, index) => {
    if (line.includes(IGNORE_MARKER)) return;
    const matches = line.match(RETIRED_FONTS_RE);
    if (matches) {
      for (const match of matches) {
        violations.push(
          `${file}:${index + 1} — retired v1.0 font "${match}" (v1.1 uses Mulish, Radio Canada Big, and Spline Sans Mono)`,
        );
      }
    }
  });
}

let syncedReleaseVersion = null;
if (
  fs.existsSync('package.json') &&
  fs.existsSync('.release-please-manifest.json') &&
  fs.existsSync('CHANGELOG.md')
) {
  const pkgVersion = JSON.parse(fs.readFileSync('package.json', 'utf8')).version;
  const manifestVersion = JSON.parse(
    fs.readFileSync('.release-please-manifest.json', 'utf8'),
  )['.'];
  const changelogSource = fs.readFileSync('CHANGELOG.md', 'utf8');
  const changelogMatch = changelogSource.match(CHANGELOG_TOP_VERSION_RE);
  const changelogVersion = changelogMatch ? changelogMatch[1] ?? changelogMatch[2] : null;

  if (pkgVersion !== manifestVersion) {
    violations.push(
      `package.json (${pkgVersion}) vs .release-please-manifest.json (${manifestVersion}) — release versions out of sync`,
    );
  }
  if (changelogVersion && pkgVersion !== changelogVersion) {
    violations.push(
      `package.json (${pkgVersion}) vs CHANGELOG.md top entry (${changelogVersion}) — release versions out of sync`,
    );
  }
  if (!changelogVersion) {
    violations.push('CHANGELOG.md — could not parse top release version heading');
  }
  syncedReleaseVersion = pkgVersion;
}

if (violations.length > 0) {
  console.error('Convention check failed:\n');
  for (const v of violations) {
    console.error(`  - ${v}`);
  }
  console.error(`\nFound ${violations.length} violation(s).`);
  process.exit(1);
}

console.log(
  `Convention check passed (0 arbitrary Tailwind hex classes, 0 raw hex literals, 0 undefined typography tokens [${registeredFontSizeTokens.size} registered], 0 deprecated alias tokens, 0 direct material-symbols-outlined classes, 0 avoided GLOSSARY.md terms, 0 retired v1.0 fonts, 0 hardcoded UI versions, release metadata synced [v${syncedReleaseVersion}]).`,
);

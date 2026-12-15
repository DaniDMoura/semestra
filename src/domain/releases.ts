export interface ReleaseSection {
  title: string;
  items: string[];
}

export interface ReleaseEntry {
  version: string;
  date: string;
  sections: ReleaseSection[];
}

export const GITHUB_RELEASES_URL = 'https://github.com/DaniDMoura/semestra/releases';

const RELEASE_HEADING_WITH_LINK = /^##\s+\[v?([^\]]+)\]\(([^)]+)\)\s+\((\d{4}-\d{2}-\d{2})\)\s*$/;
const RELEASE_HEADING_PLAIN = /^##\s+v?(\d+\.\d+\.\d+[^\s]*)\s+\((\d{4}-\d{2}-\d{2})\)\s*$/;
const SECTION_HEADING = /^###\s+(.+?)\s*$/;
const BULLET_LINE = /^[-*]\s+(.+?)\s*$/;

function limparTextoItem(raw: string): string {
  return raw
    // Remove trailing PR and commit references in parentheses, e.g. ([#42](...)) ([abc1234](...))
    .replace(/(?:\s*\(\[(?:[0-9a-f]{7,40}|#\d+)\]\([^)]+\)\))+\s*$/gi, '')
    // Replace remaining inline markdown links [label](url) with label
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    // Strip bold/italic/code markdown markers
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

function parseReleaseHeading(line: string): Pick<ReleaseEntry, 'version' | 'date'> | null {
  const linkedMatch = line.match(RELEASE_HEADING_WITH_LINK);
  if (linkedMatch) {
    return { version: linkedMatch[1], date: linkedMatch[3] };
  }

  const plainMatch = line.match(RELEASE_HEADING_PLAIN);
  if (plainMatch) {
    return { version: plainMatch[1], date: plainMatch[2] };
  }

  return null;
}

export function parseChangelog(markdown: string): ReleaseEntry[] {
  const lines = markdown.split(/\r?\n/);
  const releases: ReleaseEntry[] = [];
  let currentRelease: ReleaseEntry | null = null;
  let currentSection: ReleaseSection | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const heading = parseReleaseHeading(trimmed);
    if (heading) {
      currentRelease = {
        ...heading,
        sections: [],
      };
      releases.push(currentRelease);
      currentSection = null;
      continue;
    }

    if (!currentRelease) continue;

    const sectionMatch = trimmed.match(SECTION_HEADING);
    if (sectionMatch) {
      currentSection = {
        title: sectionMatch[1],
        items: [],
      };
      currentRelease.sections.push(currentSection);
      continue;
    }

    const bulletMatch = trimmed.match(BULLET_LINE);
    if (bulletMatch && currentSection) {
      const cleaned = limparTextoItem(bulletMatch[1]);
      if (cleaned) {
        currentSection.items.push(cleaned);
      }
    }
  }

  return releases.map((release) => ({
    ...release,
    sections: release.sections.filter((section) => section.items.length > 0),
  }));
}

function parseSemVerParts(version: string): [number, number, number] {
  const normalized = version.trim().replace(/^v/i, '').split('-')[0];
  const [major = 0, minor = 0, patch = 0] = normalized.split('.').map((part) => Number(part) || 0);
  return [major, minor, patch];
}

export function compararSemVer(a: string, b: string): number {
  const [aMaj, aMin, aPatch] = parseSemVerParts(a);
  const [bMaj, bMin, bPatch] = parseSemVerParts(b);

  if (aMaj !== bMaj) return aMaj - bMaj;
  if (aMin !== bMin) return aMin - bMin;
  return aPatch - bPatch;
}

export function formatarVersaoCurta(version: string): string {
  const [major, minor] = parseSemVerParts(version);
  return `v${major}.${minor}`;
}

export function obterReleasesNaoVistas(
  releases: ReleaseEntry[],
  versaoAtual: string,
  ultimaVersaoVista: string | null,
): ReleaseEntry[] {
  if (!ultimaVersaoVista) return [];
  if (compararSemVer(versaoAtual, ultimaVersaoVista) <= 0) return [];

  return releases
    .filter(
      (release) =>
        compararSemVer(release.version, ultimaVersaoVista) > 0 &&
        compararSemVer(release.version, versaoAtual) <= 0,
    )
    .sort((a, b) => compararSemVer(b.version, a.version));
}

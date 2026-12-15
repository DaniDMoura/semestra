import { describe, it, expect } from 'vitest';
import {
  compararSemVer,
  formatarVersaoCurta,
  obterReleasesNaoVistas,
  parseChangelog,
  type ReleaseEntry,
} from './releases';

const SAMPLE_CHANGELOG = `# Changelog

## [1.2.0](https://github.com/DaniDMoura/semestra/compare/v1.1.0...v1.2.0) (2026-12-20)

### Features

* add dark mode toggle ([a1b2c3d](https://github.com/DaniDMoura/semestra/commit/a1b2c3d))

### Bug Fixes

* fix **CR** rounding for [weighted averages](https://example.com) ([#42](https://github.com/DaniDMoura/semestra/issues/42)) ([d4e5f6a](https://github.com/DaniDMoura/semestra/commit/d4e5f6a))

## [1.1.0](https://github.com/DaniDMoura/semestra/compare/v1.0.0...v1.1.0) (2026-12-10)

### Performance Improvements

* speed up agenda rendering

## [1.0.0](https://github.com/DaniDMoura/semestra/releases/tag/v1.0.0) (2026-12-07)

### Features

* initial release
`;

describe('parseChangelog', () => {
  it('parses Release Please versions, dates, sections, and cleans commit/PR links', () => {
    const releases = parseChangelog(SAMPLE_CHANGELOG);

    expect(releases).toEqual<ReleaseEntry[]>([
      {
        version: '1.2.0',
        date: '2026-12-20',
        sections: [
          {
            title: 'Features',
            items: ['add dark mode toggle'],
          },
          {
            title: 'Bug Fixes',
            items: ['fix CR rounding for weighted averages'],
          },
        ],
      },
      {
        version: '1.1.0',
        date: '2026-12-10',
        sections: [
          {
            title: 'Performance Improvements',
            items: ['speed up agenda rendering'],
          },
        ],
      },
      {
        version: '1.0.0',
        date: '2026-12-07',
        sections: [
          {
            title: 'Features',
            items: ['initial release'],
          },
        ],
      },
    ]);
  });

  it('supports plain headings without links and ignores empty sections', () => {
    const markdown = `# Changelog

## 1.0.1 (2026-12-08)

### Bug Fixes

- handle empty state
`;

    expect(parseChangelog(markdown)).toEqual<ReleaseEntry[]>([
      {
        version: '1.0.1',
        date: '2026-12-08',
        sections: [
          {
            title: 'Bug Fixes',
            items: ['handle empty state'],
          },
        ],
      },
    ]);
  });
});

describe('compararSemVer', () => {
  it('compares major, minor, and patch numerically and ignores leading v', () => {
    expect(compararSemVer('1.10.0', '1.2.0')).toBeGreaterThan(0);
    expect(compararSemVer('v1.0.0', '1.0.0')).toBe(0);
    expect(compararSemVer('1.0.1', '1.1.0')).toBeLessThan(0);
    expect(compararSemVer('2.0.0', '1.9.9')).toBeGreaterThan(0);
  });
});

describe('obterReleasesNaoVistas', () => {
  const releases = parseChangelog(SAMPLE_CHANGELOG);

  it('returns empty when no previous version was seen yet (first visit / onboarding)', () => {
    expect(obterReleasesNaoVistas(releases, '1.2.0', null)).toEqual([]);
  });

  it('returns empty when current version matches last seen version', () => {
    expect(obterReleasesNaoVistas(releases, '1.2.0', '1.2.0')).toEqual([]);
  });

  it('returns all missed versions between last seen and current version, newest first', () => {
    const unseen = obterReleasesNaoVistas(releases, '1.2.0', '1.0.0');
    expect(unseen.map((r) => r.version)).toEqual(['1.2.0', '1.1.0']);
  });

  it('excludes versions newer than currentVersion', () => {
    const unseen = obterReleasesNaoVistas(releases, '1.1.0', '1.0.0');
    expect(unseen.map((r) => r.version)).toEqual(['1.1.0']);
  });
});

describe('formatarVersaoCurta', () => {
  it('formats major.minor with leading v and strips patch or prerelease suffixes', () => {
    expect(formatarVersaoCurta('1.2.0')).toBe('v1.2');
    expect(formatarVersaoCurta('v1.10.3')).toBe('v1.10');
    expect(formatarVersaoCurta('2.0.0-rc.1')).toBe('v2.0');
  });
});

import fs from 'node:fs';
import path from 'node:path';
import packageJson from '../../package.json';
import { parseChangelog, type ReleaseEntry } from '@/domain/releases';

export interface ReleasesData {
  currentVersion: string;
  releases: ReleaseEntry[];
}

export function loadReleasesData(): ReleasesData {
  const currentVersion = packageJson.version;
  try {
    const changelogPath = path.join(process.cwd(), 'CHANGELOG.md');
    const markdown = fs.readFileSync(changelogPath, 'utf-8');
    return {
      currentVersion,
      releases: parseChangelog(markdown),
    };
  } catch {
    return {
      currentVersion,
      releases: [],
    };
  }
}

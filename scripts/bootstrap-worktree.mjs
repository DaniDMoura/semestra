import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SHARED_ENTRIES = ['node_modules', '.stitch-ref'];

function resolveMainWorktreeRoot() {
  const output = execFileSync('git', ['worktree', 'list', '--porcelain'], {
    encoding: 'utf8',
  });
  for (const line of output.split('\n')) {
    if (line.startsWith('worktree ')) {
      return path.resolve(line.slice('worktree '.length).trim());
    }
  }
  throw new Error('Could not resolve main git worktree root.');
}

function main() {
  const currentRoot = path.resolve(process.cwd());
  const mainRoot = resolveMainWorktreeRoot();

  if (currentRoot === mainRoot) {
    console.log('Already in main worktree; nothing to symlink.');
    return;
  }

  for (const entry of SHARED_ENTRIES) {
    const source = path.join(mainRoot, entry);
    const target = path.join(currentRoot, entry);

    if (!fs.existsSync(source)) {
      console.log(`Skipping ${entry} (not present in main worktree).`);
      continue;
    }

    try {
      fs.lstatSync(target);
      console.log(`Keeping existing ${entry} in current worktree.`);
      continue;
    } catch {
      // Target does not exist yet — create symlink.
    }

    fs.symlinkSync(source, target, 'dir');
    console.log(`Linked ${entry} -> ${source}`);
  }
}

main();

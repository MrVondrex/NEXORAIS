import { spawnSync } from 'node:child_process';
import { rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'packages/shared/.test-build');
const compilerArgs = [
  '--target', 'ES2022',
  '--module', 'NodeNext',
  '--moduleResolution', 'NodeNext',
  '--strict',
  '--skipLibCheck',
  '--rootDir', path.join(root, 'packages/shared/src'),
  '--outDir', outDir,
  path.join(root, 'packages/shared/src/index.ts'),
];

await rm(outDir, { recursive: true, force: true });
const compile = spawnSync('tsc', compilerArgs, { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' });
if (compile.error || compile.status !== 0) {
  await rm(outDir, { recursive: true, force: true });
  process.exit(compile.status ?? 1);
}

const tests = [
  'packages/shared/test-runtime/combat.test.mjs',
  'packages/shared/test-runtime/economy.test.mjs',
  'packages/shared/test-runtime/match.test.mjs',
  'packages/shared/test-runtime/movement.test.mjs',
  'packages/shared/test-runtime/bot-ai.test.mjs',
  'packages/shared/test-runtime/profile.test.mjs',
].map((file) => path.join(root, file));

const run = spawnSync(process.execPath, ['--test', ...tests], { cwd: root, stdio: 'inherit' });
await rm(outDir, { recursive: true, force: true });
if (run.error || run.status !== 0) process.exit(run.status ?? 1);

import { rm } from 'node:fs/promises';

for (const target of ['dist', 'dist-server', 'apps/client/dist', 'apps/server/dist', 'coverage', 'packages/shared/.test-build']) {
  await rm(new URL(`../${target}`, import.meta.url), { recursive: true, force: true });
}

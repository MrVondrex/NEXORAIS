import { mkdir, writeFile } from 'node:fs/promises';

// The server compiler emits ESM files into a mirrored dist tree. Recreate the
// original package boundaries so Node interprets those .js files as ESM at runtime.
for (const packagePath of ['dist-server/apps/server', 'dist-server/packages/shared']) {
  const dir = new URL(`../${packagePath}/`, import.meta.url);
  await mkdir(dir, { recursive: true });
  await writeFile(new URL('package.json', dir), '{"type":"module"}\n', 'utf8');
}
console.info('[NEXORA] Runtime ESM package boundaries written.');

import { mkdir, writeFile } from 'node:fs/promises';

// The server compiler emits ESM files into a mirrored dist tree. Recreate the
// original package boundaries so Node interprets those .js files as ESM at runtime.
for (const packagePath of ['dist-server/apps/server', 'dist-server/packages/shared']) {
  await mkdir(packagePath, { recursive: true });
  await writeFile(`${packagePath}/package.json`, '{"type":"module"}\n', 'utf8');
}
console.info('[NEXORA] Runtime ESM package boundaries written.');

// Build a self-contained study for file:// and static hosting.
import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const src = new URL('src/origins/', root);
const text = name => readFile(new URL(name, src), 'utf8');
async function bundle(entry, define = {}) {
  const { outputFiles } = await build({
    absWorkingDir: fileURLToPath(root), entryPoints: ['src/origins/' + entry],
    bundle: true, write: false, platform: 'browser', target: 'es2022',
    define, loader: { '.wgsl': 'text' }, legalComments: 'none',
  });
  return outputFiles[0].text;
}
const worker = await bundle('worker.mjs');
const js = await bundle('app.mjs', { WORKER_SOURCE: JSON.stringify(worker) });
const css = await text('styles.css');
const html = (await text('page.html'))
  .replace('/* STYLES */', () => css)
  .replace('/* SCRIPT */', () => js)
  .replaceAll('\r\n', '\n');
const out = new URL('origins.html', root);
if (process.argv.includes('--check')) {
  if ((await readFile(out, 'utf8')).replaceAll('\r\n', '\n') !== html)
    throw Error('origins.html is stale. Run npm run build.');
} else {
  await writeFile(out, html);
}

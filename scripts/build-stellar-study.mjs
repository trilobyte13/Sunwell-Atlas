import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { controls } from './stellar-controls.mjs';

const root = new URL('../',import.meta.url);
const src = 'src/origins/evolution/';
async function bundle(entry, define={}) {
  const result = await build({
    absWorkingDir:fileURLToPath(root), entryPoints:[src+entry], platform:'browser',
    target:'es2022', write:false, bundle:true, define, legalComments:'none',
  });
  return result.outputFiles[0].text.replaceAll('</script', '<\\/script');
}
async function study(name, entry, workerEntry, templateName) {
  const worker = await bundle(workerEntry);
  const report = await bundle(entry, {STUDY_WORKER:JSON.stringify(worker)});
  const template = await readFile(new URL(src+templateName,root),'utf8');
  const html = template.replace('/* STUDY */',()=>report).replaceAll('\r\n','\n');
  const out = new URL('studies/'+name+'.html', root);
  if (process.argv.includes('--check')) {
    if ((await readFile(out,'utf8')).replaceAll('\r\n','\n')!==html)
      throw Error(name+' is stale. Rebuild with npm run build:stellar');
  } else {
    await writeFile(out, html);
  }
}
await study('stellar-geology','study.mjs','study-worker.mjs','study.html');
await study('third-generation','third-view.mjs','third-worker.mjs','third.html');

// Keep the expensive legacy controls out of repeated UI builds.
if (!process.argv.includes('--check') && process.argv.includes('--controls')) {
  await writeFile(new URL('docs/stellar-controls.json',root),JSON.stringify(controls(),null,2)+'\n');
}

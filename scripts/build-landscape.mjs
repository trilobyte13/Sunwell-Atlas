import { build } from 'esbuild';
import { readFile,writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const dir=new URL('../src/landscape/',import.meta.url);
async function bundle(entry,define={}) {
  const {outputFiles}=await build({absWorkingDir:fileURLToPath(dir),entryPoints:[entry],
    define,write:false,bundle:true,target:'es2022',platform:'browser',legalComments:'none'});
  return outputFiles[0].text.replaceAll('</script','<\\/script');
}
async function study(name,prefix,samples) {
  const worker=await bundle(prefix+'worker.mjs');
  const app=await bundle(prefix+'view.mjs',{LANDSCAPE_WORKER:JSON.stringify(worker)});
  const reference=samples ? await readFile(new URL('reference.json.gz',dir),'base64') : '';
  const page=(await readFile(new URL(prefix+'page.html',dir),'utf8'))
    .replace('/* APP */',()=>app).replace('/* SAMPLES */',()=>reference).replaceAll('\r\n','\n');
  const out=new URL('../studies/'+name+'.html',import.meta.url);
  if(process.argv.includes('--check')){
    if((await readFile(out,'utf8')).replaceAll('\r\n','\n')!==page)
      throw Error('Run npm run build:landscape to rebuild '+name+'.html');
  } else await writeFile(out,page);
}
await study('landscape','',true);
await study('rift','rift/',false);
await study('thermal','thermal/',false);
await study('conduit','conduit/',false);
await study('magma','magma/',false);
await study('descent','descent/',false);
await study('season','season/',false);
await study('climate','climate/',false);

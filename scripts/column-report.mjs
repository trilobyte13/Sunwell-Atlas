import { readFile,writeFile } from 'node:fs/promises';
import { record } from '../src/landscape/column/source.mjs';
import { evolve } from '../src/landscape/column/study.mjs';
import { sensitivity,fractions } from '../src/landscape/column/light.mjs';

const file=path=>new URL('../'+path,import.meta.url);
const audit=JSON.parse(await readFile(file('docs/column-audit.json'),'utf8'));
audit.fractions=fractions;
for(const [key,item] of Object.entries(audit.runs)) {
  const f=record(item.site);
  for(const [name,q] of Object.entries(item.results)) {
    const input=name==='fine'?record(item.site,2):f;
    const {clouds,summary}=evolve(input,q.options);
    if(Math.abs(summary.light.mid.scatter-q.light.mid.scatter)>1e-8)
      throw Error('Regenerate the column audit before the report.');
    q.interval=sensitivity(input,clouds);
    if(Math.abs(q.interval[0]-q.light.days.screen)>1e-8||Math.abs(q.interval.at(-1)-q.light.days.scatter)>1e-8)
      throw Error('Inconsistent optical bounds');
    if(name==='reference'||name==='fine')console.log(key,name,q.interval.map(d=>+d.toFixed(2)));
  }
}
const template=await readFile(file('src/landscape/column/report.html'),'utf8');
const html=template.replace('/* DATA */',()=>JSON.stringify(audit));
await writeFile(file('studies/column.html'),html);

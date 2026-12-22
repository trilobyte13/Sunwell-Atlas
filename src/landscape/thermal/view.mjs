import { examples, defaults, bounds } from './forcing.mjs';
import { draw, reading, locate } from './sections.mjs';
import { mile, year } from './physics.mjs';

const $=id=>document.getElementById(id);
const fmt=(x,d=1)=>x.toLocaleString('en-US',{maximumFractionDigits:d});
const pct=x=>x>0&&x<0.00001?'<0.001%':fmt(100*x,3)+'%';
const number=x=>x===0?'0':Math.abs(x)<0.01||Math.abs(x)>=1e6?x.toExponential(2):fmt(x,3);
const energy=x=>number(x/1e21)+' ZJ';
const url=URL.createObjectURL(new Blob([LANDSCAPE_WORKER],{type:'text/javascript'}));
let result,job;
for(const [key,[min,max]] of Object.entries(bounds)) {
  Object.assign($(key),{type:'number',step:'any',min,max,required:true});
}
function set(input) {
  for(const [key,v] of Object.entries(input)) if($(key)) $(key).value=v;
}
function settings() {
  const values={};
  for(const [key,d] of Object.entries(defaults)) {
    if(!$(key)) continue;
    values[key]=typeof d==='boolean'?$(key).value==='true':Number($(key).value);
  }
  return values;
}
function example() {
  const key=$('example').value;
  if(key==='custom') return;
  const {diameterMi,kelvin,lifetime,heightMi,formationYr,transitYr,wallPct}=defaults;
  const reference={diameterMi,kelvin,lifetime,heightMi,formationYr,transitYr,wallPct,
    dwellYr:defaults.dwellYr,buriedPct:defaults.buriedPct};
  const brief={...examples.G,formationYr:0.04,transitYr:0.01,wallPct:0.001};
  const scenarios={...examples,one:{diameterMi:1,uniform:true},rapid:brief,
    faint:{dwellYr:1000,buriedPct:1},bright:{dwellYr:1000}};
  set({...reference,uniform:false,...scenarios[key]});
}

function frameIndex() {
  return (Number($('generation').value)-1)*6+Number($('stage').value);
}
function extent() {
  return Number($('range').value)*mile || result.grid.edges.at(-1);
}
function inspect(event) {
  if(!result) return;
  const f=result.frames[frameIndex()],g=result.grid;
  const i=event && locate(event,g,extent());
  if(i==null) {
    $('details').textContent='At this stage the warmest rock reaches '+fmt(f.peak*1.8-459.67,0)+
      '°F. Mantle melt accounts for '+number(f.mantle)+' km³ of '+number(f.liquid)+' km³ in total.';
    return;
  }
  const col=i%g.w;
  const distance=(g.edges[col]+g.edges[col+1])/(2*mile);
  $('details').textContent='Radius '+fmt(distance)+' mi · Depth '+fmt((Math.floor(i/g.w)+0.5)*g.dz/mile)+
    ' mi · '+fmt(reading(f,'t',i))+'°F · Change '+fmt(reading(f,'dT',i))+'°F · Liquid '+
    pct(f.map.melt[i])+' · Viscosity 10^'+fmt(f.map.eta[i])+' Pa·s';
}
function render() {
  if(!result) return;
  const {frames,grid}=result;
  const index=frameIndex(),f=frames[index],layer=$('layer').value;
  draw($('absolute'),f,grid,'t',extent());
  draw($('relative'),f,grid,layer,extent());
  $('rightTitle').textContent=({dT:'Warming from the star',melt:'Liquid rock by volume',eta:'Effective viscosity'})[layer];
  inspect();
  const start=(Number($('generation').value)-1)*6;
  $('history').innerHTML=frames.slice(start+1,start+7).map((v,j)=>{
    const prev=frames[start+j];
    const cells=[energy(v.budget.input-prev.budget.input),fmt((v.deepK-v.baseK)*1.8)+'°F',
      fmt(v.reachKm*1000/mile)+' mi',number(v.liquid)+' km³',energy(v.budget.excess-prev.budget.excess)];
    return '<tr class="'+(start+j+1===index?'active':'')+'"><td><button data-stage="'+(j+1)+'">'+
      v.name+'</button></td>'+cells.map(x=>'<td>'+x+'</td>').join('')+'</tr>';
  }).join('');
  const last=frames[start+6];
  $('summary').textContent='At '+fmt(last.years/1e6)+' million years the deep rock near the shaft averages '+
    fmt(last.deepK*1.8-459.67,0)+'°F. The same depth without stellar heating averages '+fmt(last.baseK*1.8-459.67,0)+'°F.';
}
function show(r) {
  result=r;
  const {s,scale,stages,frames}=r;
  const e=frames.at(-1).budget;
  const metric=[['Stellar power',number(scale.watts/1e12)+' TW'],['Rock input per cycle',energy(scale.offeredJ)],
    ['Mean input over region',number(scale.meanMWm2)+' mW/m²'],['Unresolved energy',pct(r.unresolved)]];
  $('metrics').innerHTML=metric.map(([label,v])=>'<article><span>'+label+'</span><b>'+v+'</b></article>').join('');
  $('warning').hidden=!e.excess;
  $('warning').textContent='Beyond the rock model. '+pct(r.unresolved)+' of the stellar heat delivered to rock exceeds the 2,600 K limit. The sections show capped temperatures. Vapor, erupting material and further heat transfer are unresolved.';
  $('generation').replaceChildren(...Array.from({length:s.cycles},(_,i)=>new Option(i+1,i+1)));
  $('generation').value=s.cycles;
  $('stage').replaceChildren(...frames.slice(1,7).map((f,i)=>new Option(f.name,i+1)));
  $('stage').value=4;
  const total=k=>stages.reduce((n,p)=>n+p[k],0)*s.cycles;
  $('budget').innerHTML='<h3>All '+s.cycles+' five-million-year '+(s.cycles===1?'cycle':'cycles')+'</h3>'+
    '<p>The star emits <b>'+energy(total('emitted'))+'</b>. Rock receives '+energy(e.input)+
    ', surface water absorbs '+energy(total('surfaceJ'))+' directly and '+energy(total('escapedJ'))+
    ' leaves the survey or escapes through the shaft.</p><p>The interior supplies another <b>'+energy(e.background)+
    '</b>. Rock transfers '+energy(e.ocean)+' to surface water. Stored heat changes by '+energy(e.stored)+
    ', including latent heat. Unresolved energy totals '+energy(e.excess)+'.</p>'+
    '<p>Averaged over the whole territory and the time between births, the star supplies <b>'+
    number(scale.meanMWm2)+' mW/m²</b> to rock before any overflow. Background sources supply '+
    number(s.background)+' mW/m². The ocean receives '+number(e.ocean*1000/(scale.area*frames.at(-1).years*year))+
    ' mW/m² from the rock.</p>'+
    '<p>At this luminosity, the earlier rift study’s gross input per feeder equals <b>'+number(scale.riftYears)+
    ' years</b> at full power. This scenario delivers '+number(scale.offeredJ/(scale.watts*year))+
    ' equivalent years to rock per birth.</p><p class="note">1 ZJ = 10²¹ joules. Relative energy residual '+
    e.error.toExponential(2)+'. The budget includes every generation and the final cooling interval.</p>';
  render();
  $('results').hidden=false;
}

function stop(message) {
  job?.terminate();job=null;
  $('stop').disabled=true;$('status').textContent=message;
}
function run() {
  stop('Solving thermal history…');
  $('results').hidden=true;
  const worker=new Worker(url);
  job=worker;$('stop').disabled=false;
  worker.onerror=e=>{if(worker===job) stop(e.message);};
  worker.onmessage=({data})=>{
    if(worker!==job) return;
    if(data.error) return stop(data.error);
    if(data.cycle) {
      $('status').textContent='Completed cycle '+data.cycle+' of '+data.total+'…';
      return;
    }
    const s=data.result.s;
    stop(s.diameterMi+' mi · '+fmt(s.kelvin)+' K · '+fmt(s.lifetime)+' yr life · '+fmt(s.spacingMi)+
      ' mi spacing · '+s.dwellYr+' yr buried at '+s.buriedPct+'% · '+s.belowPct+'% below · '+s.wallPct+'% wall uptake · '+(s.convection?'conduction and mixing':'conduction only'));
    show(data.result);
  };
  worker.postMessage(settings());
}
$('controls').oninput=e=>{
  stop('Settings changed. Run the study to recalculate.');
  $('results').hidden=true;
  if(e.target.id==='example') example();
  else if(['diameterMi','kelvin','lifetime','heightMi','formationYr','dwellYr','buriedPct','transitYr','wallPct','uniform'].includes(e.target.id))
    $('example').value='custom';
};
$('controls').onsubmit=e=>{e.preventDefault();run();};
$('stop').onclick=()=>stop('Stopped. Run the study to restart.');
$('reset').onclick=()=>{set(defaults);$('example').value='ten';run();};
for(const el of ['generation','stage','layer','range']) $(el).onchange=render;
$('history').onclick=e=>{if(e.target.dataset.stage){$('stage').value=e.target.dataset.stage;render();}};
for(const el of ['absolute','relative']) {
  $(el).onpointermove=inspect;$(el).onpointerleave=()=>inspect();
}
set(defaults);
run();

import { defaults, coordinates, clamp } from './geology.mjs';
import { maps, raster, overlay } from './map.mjs';

const el = id => document.getElementById(id);
const canvas = el('map');
const base = document.createElement('canvas');
base.width = canvas.width;
base.height = canvas.height;
const workerURL = URL.createObjectURL(new Blob([WORKER_SOURCE], { type: 'text/javascript' }));
const fmt = (n, digits=0) => n.toLocaleString('en-US',{ maximumFractionDigits: digits });
const pct = n => fmt(n*100,1) + '%';
const f = t => fmt(1.8*t-459.67,1) + '°F';
const waterText = mm => (mm>0 && mm<0.001 ? '&lt;0.001' : fmt(mm,3))+' mm';
let playing=false, playTimer;
let model, selected, worker, busy=false, serial=0, timer, mode='surface';

function config() {
  return { ...defaults, age: +el('age').value, ratio: +el('ratio').value,
    separation: +el('separation').value, seed: +el('seed').value };
}
function showSettings() {
  const s=config();
  el('year').value=fmt(s.age*1000);
  el('distance').value=s.separation+' mi';
  el('power').value=s.ratio.toFixed(2)+'×';
  el('back').disabled=!s.age;
  el('next').disabled=s.age===350;
  document.querySelectorAll('[data-age]').forEach(b =>
    b.setAttribute('aria-pressed', String(+b.dataset.age===s.age)));
}

function play(enabled) {
  clearTimeout(playTimer);
  playing=enabled;
  const button=el('play');
  button.textContent=playing?'Pause':'Play';
  button.title=playing?'Pause at this year':'Play in 5,000-year steps';
  button.setAttribute('aria-pressed',String(playing));
  if (!playing) return;
  const slider=el('age');
  if (+slider.value>=+slider.max) setAge(+slider.min,true);
  else scheduleNext();
}

// Arm exactly one timer after a result is drawn. Manual requests cancel it.
function scheduleNext() {
  if (!playing || !el('busy').hidden) return;
  const slider=el('age');
  if (+slider.value>=+slider.max) return play(false);
  playTimer=setTimeout(()=>setAge(+slider.value + +slider.step,true),500);
}
function setAge(age,automatic=false) {
  el('age').value=age;
  request(0,automatic);
}
function request(delay=150,automatic=false) {
  if (!automatic) play(false);
  clearTimeout(timer);
  const id=++serial;
  showSettings();
  el('busy').hidden=false;
  el('busy').textContent='Calculating…';
  timer=setTimeout(() => {
    if (busy) { worker.terminate(); worker=null; }
    if (!worker) {
      worker=new Worker(workerURL);
      worker.onmessage=({ data }) => {
        busy=false;
        if (data.id!==serial) return;
        if (data.error) { showError(data.error); return; }
        model=data.model;
        el('busy').hidden=true;
        const backend=model.sky.gasFraction ? model.backend : 'No atmosphere';
        el('compute').textContent=backend+' · '+fmt(data.ms)+' ms'+(model.fallback?' · CPU fallback':'');
        el('compute').title=model.fallback || 'Weather backend and full calculation time';
        showResults();
        scheduleNext();
      };
      worker.onerror=e=>showError(e.message || 'Unable to start model worker');
    }
    busy=true;
    worker.postMessage({ id,config:config(),gpu:el('gpu').checked });
  },delay);
}
function showError(message) {
  play(false);
  el('busy').hidden=false;
  el('busy').textContent=message;
  if(worker)worker.terminate();
  worker=null;
  busy=false;
}

function showResults() {
  const { s,ground:g,sky:a }=model;
  const count=g.z.length;
  let land=0,open=0,under=0;
  for(let k=0;k<count;k++) {
    if (g.z[k]>=0) land++;
    else if (a.ice[k]>0 && a.ice[k]*0.917<g.depth[k]-0.01) under++;
    else if (!a.ice[k] && !a.boiling[k]) open++;
  }
  const [stage,story]=s.age<=5 ?
    ['The frozen sea','A buried ocean lies beneath the ice. Both wells are dark. Choose First thaw to wake the western plume.'] :
    s.age<=65 ? ['The first opening','The west well heats the ocean from below the surface and releases carbon dioxide from the ice.'] :
    s.age<255 ? ['Two rising plumes','Compare surface wind with upper wind. Change eastern power to move the boundary between the plumes.'] :
    ['A cooling shore','The western well has gone dark. Its crust loses thermal support while volcanic rock remains.'];
  el('stage').textContent=stage;
  el('story').textContent=story;
  el('stats').innerHTML=[
    ['Mean pressure',fmt(a.totalPressure/1000,1)+' kPa'],['CO₂ in gas',pct(a.gasFraction)],
    ['Exposed land',pct(land/count)],['Open water',pct(open/count)],
    ['Ice over liquid',pct(under/count)],['Boil at mean',a.totalPressure>611.66?f(a.boilingK):'—'],
  ].map(([label,value])=>'<span><b>'+value+'</b>'+label+'</span>').join('');
  selected ??= Math.floor(s.height/2)*s.width+Math.floor(s.width/2);
  draw();
}
function draw() {
  for(const b of el('modes').children)b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
  const [,colors,hint]=maps[mode];
  el('key').innerHTML=colors.map(([color,label])=>
    '<span><i style="background:'+color+'"></i>'+label+'</span>').join('');
  el('caption').textContent=model && !model.sky.gasFraction && ['high','low','rain','ocean'].includes(mode)
    ? 'All CO₂ is frozen. Advance to First thaw to see air and moisture move.' : hint;
  if(!model)return;
  raster(base,model,mode);
  inspect(selected);
}
function inspect(k) {
  if (!model)return;
  selected=k;
  const { s,sky:a,ground:g,velocity:v,state }=model;
  overlay(canvas,base,model,mode,k);
  const [x,y]=coordinates(s,k);
  el('coords').textContent=fmt(Math.abs(x))+(x<0?' W':' E')+' · '+fmt(Math.abs(y))+(y<0?' N':' S')+' mi';
  const speed=i=>fmt(Math.hypot(v[i],v[i+1]),1)+' mph';
  const liquid=Math.max(0,g.depth[k]-0.917*a.ice[k]);
  const rows=[
    ['Temperature',f(a.temperature[k])],
    ['Local pressure',fmt(a.local[k]/1000,2)+' kPa'],
    ['Bed elevation',fmt(g.z[k])+' m'],
    ['Water ice',fmt(a.ice[k])+' m'],
    ['Liquid equivalent',fmt(liquid)+' m'],
  ];
  if(mode==='rock')rows.push(['Mantle support',fmt(1850*g.heat[k])+' m'],
    ['Support lost',fmt(g.sinking[k])+' m'],['Extension index',fmt(g.extension[k],2)]);
  else if(mode==='frost')rows.push(['CO₂ frost',fmt(a.frost[k])+' kg/m²']);
  else if(mode==='ocean')rows.push(
    ['Surface current',fmt(Math.hypot(model.ocean.velocity[2*k],model.ocean.velocity[2*k+1]),3)+' mph'],
    ['Heat from currents',fmt(model.ocean.heat[k],1)+' W/m²']);
  else if(mode==='low'||mode==='high')rows.push(['Lower air',speed(4*k)],['Upper air',speed(4*k+2)],
    ['Airborne water',fmt(state[4*k]+state[4*k+1]+state[4*k+2],3)+' mm']);
  else rows.push(['Evaporation',waterText(a.evaporation[k])],
    ['Rain · 24 h',waterText(a.rain[k])],['Snow · water equivalent',waterText(a.snow[k])],
    ['Total · 24 h',waterText(state[4*k+3])]);
  el('sample').innerHTML=rows.map(([name,value])=>'<dt>'+name+'</dt><dd>'+value+'</dd>').join('');
}

for(const [key,[name]] of Object.entries(maps)){
  const button=document.createElement('button');
  button.dataset.mode=key;
  button.textContent=name;
  button.onclick=()=>{mode=key;draw();};
  el('modes').append(button);
}
for(const id of ['age','ratio','separation'])el(id).oninput=()=>request();
el('seed').onchange=()=>{
  if(el('seed').value===''||!el('seed').validity.valid)el('seed').value=model?.s.seed??defaults.seed;
  request(0);
};
el('gpu').onchange=()=>request(0);
el('reset').onclick=()=>{
  for(const id of ['seed','separation','ratio'])el(id).value=defaults[id];
  selected=undefined;
  mode='surface';
  setAge(0);
};
el('play').onclick=()=>play(!playing);
document.addEventListener('visibilitychange',()=>{ if (document.hidden) play(false); });
el('guide').onclick=()=>{ play(false); el('notes').showModal(); };
el('back').onclick=()=>setAge(config().age-5);
el('next').onclick=()=>setAge(config().age+5);
document.querySelectorAll('[data-age]').forEach(b=>b.onclick=()=>setAge(+b.dataset.age));
canvas.onclick=e=>{
  if(!model)return;
  const r=canvas.getBoundingClientRect(), {width,height}=model.s;
  const x=clamp(Math.floor(width*(e.clientX-r.left)/r.width),0,width-1);
  const y=clamp(Math.floor(height*(e.clientY-r.top)/r.height),0,height-1);
  inspect(y*width+x);
};
canvas.onkeydown=e=>{
  if(!model)return;
  const { width,height }=model.s;
  const offset={ArrowUp:-width,ArrowDown:width,ArrowLeft:-1,ArrowRight:1}[e.key];
  if(!offset)return;
  e.preventDefault();
  if(offset===1&&selected%width===width-1||offset===-1&&selected%width===0)return;
  inspect(clamp(selected+offset,0,width*height-1));
};
draw();
request(0);

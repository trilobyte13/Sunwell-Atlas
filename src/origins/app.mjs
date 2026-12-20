import { defaults, coordinates, clamp, nearestWell } from './region.mjs';
import { waterLayers, waterView, sampleWater, paintWater, waterOverlay } from './rivermap.mjs';
import { maps, raster, overlay } from './map.mjs';

import { historyDefaults } from './generations.mjs';
import { historyMaps, setupHistory, historySummary, historySample } from './history-map.mjs';

const deep=location.hash==='#history';
window.addEventListener('hashchange',()=>{
  if ((location.hash==='#history')!==deep) location.reload();
});
if (deep) setupHistory();
const layers=deep?{...historyMaps,...Object.fromEntries(Object.entries(maps).filter(([key])=>key!=='rock'))}:maps;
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
let playing=false, playTimer, period='last';
const hasRecord=()=>mode==='rain' || mode==='cloud';
const useAverage=()=>hasRecord() && period==='mean';
let waterWindow;
let model, selected, worker, busy=false, serial=0, timer, mode=deep?'relief':'surface';

function config() {
  return { ...(deep?{history:true,detail:+el('detail').value,weather:el('weather').checked}:{}), count: +el('count').value, age: +el('age').value, days: +el('days').value, ratio: +el('ratio').value,
    separation: +el('separation').value, seed: +el('seed').value };
}
function showSettings() {
  const s=config();
  el('pairControls').hidden=s.count!==2;
  el('separation').disabled=!deep && s.count===1;
  el('spacingLabel').textContent=deep && s.count===1?'Nominal spacing':'Well spacing';
  el('runDays').hidden=deep && !s.weather;
  el('gpu').parentElement.hidden=deep && !s.weather;
  document.querySelectorAll('[data-count]').forEach(b=>
    b.setAttribute('aria-pressed',String(+b.dataset.count===s.count)));
  if (!deep) {
    document.querySelector('[data-age="160"]').textContent=s.count===2?'Twin suns':'Full light';
    document.querySelector('[data-age="295"]').textContent=s.count===2?'West cools':'Late era';
  }
  el('year').value=fmt(s.age*1000);
  el('distance').value=!deep && s.count===1?'—':fmt(s.separation)+' mi';
  el('power').value=s.ratio.toFixed(2)+'×';
  el('back').disabled=!s.age;
  el('next').disabled=s.age===+el('age').max;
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
        if (data.id!==serial) return;
        if (data.progress) {
          el('busy').textContent=data.progress.stage==='geology'?'Year '+fmt(1000*data.progress.day)+'…':'Weather day '+data.progress.day+' of '+data.progress.days+'…';
          return;
        }
        busy=false;
        if (data.error) { showError(data.error); return; }
        if (!model || ['count','separation','width','height'].some(k=>model.s[k]!==data.model.s[k])) {
          selected=undefined;
          setAreas(data.model);
        }
        model=data.model;
        el('busy').hidden=true;
        const {geology,ocean,atmosphere}=model.engines;
        const air=model.sky.gasFraction?atmosphere.split(' · ')[0]:'Inactive';
        el('compute').textContent=deep && !model.s.weather?'Geological history · CPU · '+fmt(data.ms)+' ms':'Rock '+geology+' · Sea '+ocean+' · Air '+air+
          ' · '+fmt(data.ms)+' ms'+(model.fallback?' · CPU fallback':'');
        el('compute').title=model.fallback || Object.entries(model.timings)
          .map(([name,duration])=>name+' '+fmt(duration)+' ms').join(' · ');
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

function setAreas(m) {
  const select=el('focusWater');
  select.replaceChildren();
  if (deep || m.s.count!==2) select.add(new Option('Full region','all'));
  for (const w of m.sky.wells) {
    select.add(!deep && m.s.count===2?new Option(w.name+' · 3×',w.name.toLowerCase()):new Option(w.name,w.id));
  }
  if (!deep && m.s.count===2) select.add(new Option('Both wells','all'));
  select.selectedIndex=0;
}

function showResults() {
  const { s,ground:g,sky:a }=model;
  if (deep) {
    if (!s.weather && !historyMaps[mode]) mode='relief';
    el('survey').textContent=fmt(s.miles)+' × '+fmt(s.miles*s.height/s.width)+' mi · '+fmt(s.miles/s.width,2)+' mi/cell';
    historySummary(model);
    el('recordDay').max=s.days;
    el('recordDay').value=s.days;
    el('lastDay').textContent='Day '+s.days;
    return draw();
  }
  const count=g.z.length;
  let land=0,open=0,under=0;
  for(let k=0;k<count;k++) {
    if (g.z[k]>=0) land++;
    else if (a.ice[k]>0 && a.ice[k]*0.917<g.depth[k]-0.01) under++;
    else if (!a.ice[k] && !a.boiling[k] && !a.sublimating[k]) open++;
  }
  const active=a.wells.filter(w=>w.power>0).length;
  const extinct=a.wells.filter(w=>w.death<=s.age).length;
  el('survey').textContent=fmt(s.miles)+' × '+fmt(s.miles*s.height/s.width)+' mi · '+fmt(s.miles/s.width,2)+' mi/cell';
  const [stage,story]=s.count!==2?
    [active+' of '+s.count+' shining',s.age<=5?'A buried ocean lies beneath the ice. Choose First thaw to watch the first openings.':
      (extinct?extinct+' dark after cooling. ':'')+(s.count-active-extinct?(s.count-active-extinct)+' awaiting ignition. ':'')+
      'Gold centers mark shining wells. Select a point to inspect its nearest well.']:
    s.age<=5 ?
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
  el('recordDay').max=s.days;
  el('recordDay').value=s.days;
  el('lastDay').textContent='Day '+s.days;
  draw();
}
function draw() {
  for(const b of el('modes').children) {
    b.hidden=deep && !historyMaps[b.dataset.mode] && !model?.s.weather;
    b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
  }
  const hydro=mode==='water', layer=el('waterLayer').value;
  const regional=deep || model && model.s.count!==2;
  el('waterBar').hidden=!hydro && !regional;
  el('waterType').hidden=!hydro;
  el('near').hidden=!regional;
  el('waterReport').hidden=!hydro;
  const [colors,hint]=hydro?waterLayers[layer]:layers[mode].slice(1);
  el('key').innerHTML=colors.map(([color,label])=>
    '<span><i style="background:'+color+'"></i>'+label+'</span>').join('');
  el('caption').textContent=model && !model.sky.gasFraction && ['high','low','rain','ocean','pressure','cloud'].includes(mode)
    ? 'All CO₂ is frozen. Advance the timeline to see air and moisture move.' : hint;
  el('summaryMode').hidden=!hasRecord();
  for (const b of el('summaryMode').children)
    b.setAttribute('aria-pressed',String(b.dataset.period===period));
  if(!model)return;
  el('periodLabel').textContent=deep && !model.s.weather?'':useAverage() ? 'Mean of '+model.s.days+' days' : 'Day '+model.s.days+' of '+model.s.days;
  const area=(hydro||regional)?el('focusWater').value:'all';
  waterWindow=waterView(model,area);
  el('near').textContent=area==='all'?'Nearest well':'Full region';
  if (!waterWindow.visible(selected)) selected=waterWindow.center;
  if (hydro) {
    selected=sampleWater(model,waterWindow,selected);
    paintWater(base,model,waterWindow,layer);
    const b=model.hydrology.budget;
    el('waterSpan').textContent=model.s.days+' days · Entire region';
    el('waterTotals').innerHTML=[['Rain + snow',b.rainfall],['Evaporated',b.evaporated],
      ['Held on land',b.stored],['Returned to sea',b.returned]].map(([name,num])=>
      '<span><b>'+fmt(num*b.volumeFactor)+' m³</b>'+name+'</span>').join('');
    if (!model.ground.z.some(z=>z>=0))
      el('caption').textContent='The survey is submerged. Advance the timeline to explore changes in relief.';
  } else raster(base,model,mode,useAverage(),waterWindow);
  inspect(selected);
}
function inspect(k) {
  if (!model)return;
  selected=k;
  const { s,sky:a,ground:g,velocity:v,state }=model;
  if (mode==='water') waterOverlay(canvas,base,model,waterWindow,k,el('waterLayer').value);
  else overlay(canvas,base,model,mode,k,waterWindow);
  const w=nearestWell(s,a.wells,k);
  el('wellReadout').textContent=w.name+' · '+(w.power?fmt(w.power,2)+'× power':s.age>=w.death?'Cooled':'Dormant')+
    ' · '+fmt(w.birth)+'–'+fmt(w.death)+' kyr';
  el('wellReadout').title='Nearest well · relative power · lifetime in thousands of years';
  const [x,y]=coordinates(s,k);
  el('coords').textContent=fmt(Math.abs(x))+(x<0?' W':' E')+' · '+fmt(Math.abs(y))+(y<0?' N':' S')+' mi';
  if (deep) {
    el('life').textContent='Generation '+w.generation+' · '+
      (s.age<=w.birth?'Ignition at year '+fmt(w.birth*1000):w.nextBirth?'Next ignition at year '+fmt(w.nextBirth*1000):'Last cycle in this study');
    if (historyMaps[mode]) {
      el('record').hidden=true;
      el('sample').innerHTML=historySample(model,k).map(([name,value])=>'<dt>'+name+'</dt><dd>'+value+'</dd>').join('');
      return;
    }
  }
  const speed=i=>fmt(Math.hypot(v[i],v[i+1]),1)+' mph';
  const liquid=Math.max(0,g.depth[k]-0.917*a.ice[k]);
  const daily=useAverage()?model.weather.mean:a;
  const interval=useAverage()?'daily mean':'24 h';
  const rows=[
    ['Mean temperature',f(daily.temperature[k])],
    ['Day / night',f(daily.daylight[k])+' / '+f(daily.night[k])],
    ['Final pressure',fmt(a.local[k]/1000,2)+' kPa'],
    ['Bed elevation',fmt(g.z[k])+' m'],
    ['Water ice',fmt(a.ice[k])+' m'],
    ['Liquid equivalent',fmt(liquid)+' m'],
  ];
  if(mode==='water') {
    const h=model.hydrology;
    rows.splice(3);
    rows.push(['Bed elevation',fmt(g.z[k])+' m']);
    if (g.z[k]>=0) rows.push(
      ['Soil water',waterText(h.soil[k])+' · '+pct(h.soil[k]/h.capacity[k])],
      ['Groundwater',waterText(h.groundWater[k])],
      ['Pond depth',waterText(h.lake[k])],
      ['Runoff · whole run',waterText(h.runoff[k])],
      ['Channel flow',fmt(h.discharge[k],4)+' m³/s'],
      ['Snow · water equivalent',waterText(h.snow[k])],
      ['30-year ice potential',fmt(h.ice[k],2)+' m']);
    else rows.push(['Ocean depth',fmt(g.depth[k])+' m']);
    rows.push(['All outlets · last day',fmt(h.budget.seaReturn,3)+' m³/s']);
  }
  else if(mode==='rock')rows.push(['Mantle support',fmt(1850*g.heat[k])+' m'],
    ['Support lost',fmt(g.sinking[k])+' m'],['Extension index',fmt(g.extension[k],2)]);
  else if(mode==='frost')rows.push(['CO₂ frost',fmt(a.frost[k])+' kg/m²']);
  else if(mode==='ocean')rows.push(
    ['Surface current',fmt(Math.hypot(model.ocean.velocity[2*k],model.ocean.velocity[2*k+1]),3)+' mph'],
    ['Heat from currents',fmt(model.ocean.heat[k],1)+' W/m²']);
  else if(mode==='low'||mode==='high'||mode==='pressure')rows.push(
    ['Thermal anomaly',fmt(a.anomaly[k]/100,2)+' hPa'],
    ['Vertical exchange',model.vertical[k]>0.01?'Rising':model.vertical[k]<-0.01?'Sinking':'Weak'],
    ['Lower air',speed(4*k)],['Upper air',speed(4*k+2)],
    ['Airborne water',fmt(state[4*k]+state[4*k+1]+state[4*k+2],3)+' mm']);
  else rows.push(['Cloud cover',pct(daily.cloud[k])],
    ['Evaporation',waterText(daily.evaporation[k])],
    ['Virga',waterText(daily.virga[k])],
    ['Rain · '+interval,waterText(daily.rain[k])],['Snow · water equivalent',waterText(daily.snow[k])],
    ['Total · '+interval,waterText(daily.rain[k]+daily.snow[k])]);
  if (a.sublimating[k]) rows.push(['Surface phase','Sublimating ice']);
  el('record').hidden=!hasRecord();
  if(hasRecord()) drawRecord();
  el('sample').innerHTML=rows.map(([name,value])=>'<dt>'+name+'</dt><dd>'+value+'</dd>').join('');
}

function drawRecord() {
  if (!model) return;
  const {days}=model.s, count=model.ground.z.length;
  const values=Array.from({length:days},(_,d)=>model.weather.daily[d*count+selected]);
  const peak=Math.max(...values), sum=values.reduce((a,b)=>a+b,0);
  const index=+el('recordDay').value-1;
  el('total').innerHTML=waterText(sum)+' total · '+waterText(peak)+' peak';
  el('reading').innerHTML='Day '+(index+1)+' · '+waterText(values[index]);
  el('recordDay').setAttribute('aria-valuetext',el('reading').textContent);
  const graph=el('bars'), ctx=graph.getContext('2d');
  const step=graph.width/days, bar=Math.min(65,0.82*step);
  ctx.clearRect(0,0,graph.width,graph.height);
  for (let i=0;i<days;i++) {
    const h=peak ? (graph.height-3)*values[i]/peak : 0;
    ctx.fillStyle=i===index?'#f5ca82':'#69c8be';
    ctx.fillRect((i+0.5)*step-bar/2,graph.height-h,bar,h);
  }
}
el('bars').onclick=e=>{
  const r=e.currentTarget.getBoundingClientRect();
  el('recordDay').value=1+Math.floor((e.clientX-r.left)*model.s.days/r.width);
  drawRecord();
};
el('recordDay').oninput=drawRecord;
for(const id of ['days','weather','detail']) el(id).onchange=()=>request(0);
el('focusWater').onchange=()=>{selected=undefined; draw();};
el('near').onclick=()=>{
  const select=el('focusWater');
  select.value=select.value==='all'?nearestWell(model.s,model.sky.wells,selected).id:'all';
  draw();
};
el('waterLayer').onchange=draw;
for (const b of el('summaryMode').children) b.onclick=()=>{period=b.dataset.period;draw();};

for(const [key,[name]] of Object.entries(layers)){
  const button=document.createElement('button');
  button.dataset.mode=key;
  button.textContent=name;
  button.onclick=()=>{mode=key;draw();};
  el('modes').append(button);
}
for(const id of ['age','ratio','separation'])el(id).oninput=()=>request();
for(const key of ['seed','count']) el(key).onchange=()=>{
  if (!el(key).value || !el(key).validity.valid) el(key).value=model?.s[key]??(deep?historyDefaults:defaults)[key];
  request(0);
};
document.querySelectorAll('[data-count]').forEach(b=>b.onclick=()=>{
  el('count').value=b.dataset.count;
  request(0);
});
el('gpu').onchange=()=>request(0);
el('reset').onclick=()=>{
  for(const id of ['seed','count','separation','ratio','days','detail'])
    el(id).value=(deep?historyDefaults:defaults)[id]??384;
  el('weather').checked=false;
  period='last';
  el('focusWater').value=deep?'all':'west';
  el('waterLayer').value='rivers';
  selected=undefined;
  mode=deep?'relief':'surface';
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
  const {left,top,scale}=waterWindow;
  const x=clamp(Math.floor(left+width*(e.clientX-r.left)/(scale*r.width)),0,width-1);
  const y=clamp(Math.floor(top+height*(e.clientY-r.top)/(scale*r.height)),0,height-1);
  inspect(y*width+x);
};
canvas.onkeydown=e=>{
  if(!model)return;
  const { width,height }=model.s;
  const offset={ArrowUp:-width,ArrowDown:width,ArrowLeft:-1,ArrowRight:1}[e.key];
  if(!offset)return;
  e.preventDefault();
  if(offset===1&&selected%width===width-1||offset===-1&&selected%width===0)return;
  const next=clamp(selected+offset,0,width*height-1);
  if(waterWindow.visible(next)) inspect(next);
};
draw();
request(0);

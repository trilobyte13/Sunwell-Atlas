import { defaults, limits, types } from './tracks.mjs';
import { mile } from '../thermal/physics.mjs';
import { profile, historyChart } from './graphics.mjs';

const $=id=>document.getElementById(id);
const fmt=(v,d=1)=>v.toLocaleString('en-US',{maximumFractionDigits:d});
const pct=v=>v==null?'—':fmt(v*100,2)+'%';
const mi=m=>fmt(m/mile)+' mi';
const km3=v=>fmt(v/1e9,0)+' km³';
const zJ=v=>fmt(v/1e21,3)+' ZJ';
const url=URL.createObjectURL(new Blob([LANDSCAPE_WORKER],{type:'text/javascript'}));
let output,selected,worker,playing;
for(const [key,[min,max]] of Object.entries(limits))
  Object.assign($(key),{type:'number',min,max,step:'any',required:true});
function reset() {
  for(const [key,value] of Object.entries(defaults)) if($(key)) $(key).value=value;
}
function pause() {
  clearInterval(playing);playing=null;$('play').textContent='Play';
}
function stop(message) {
  pause();worker?.terminate();worker=null;$('stop').disabled=true;$('status').textContent=message;
}

function run() {
  stop('Starting…');
  const options={};
  for(const k of Object.keys(defaults)) if($(k)) options[k]=k==='fixed'?$(k).value==='true':Number($(k).value);
  $('results').hidden=true;
  const task=new Worker(url);worker=task;$('stop').disabled=false;
  task.onerror=e=>{if(worker===task) stop(e.message);};
  task.onmessage=({data})=>{
    if(worker!==task) return;
    if(data.error) return stop(data.error);
    if(data.done) {
      $('status').textContent='Calculated '+data.done+' of '+data.total+' classes…';
      return;
    }
    output=data.result;
    const {s}=output;
    stop('G reference 10 mi at '+fmt(s.solarK)+' K · '+fmt(s.spacingMi)+' mi spacing · '+s.turnKm+
      ' km turn depth · '+s.transitYr+' yr ascent · '+s.emergencePct+'% ascent power · '+s.ventPct+'% vented');
    $('results').hidden=false;
    select('G',s.fixed?0.5:0.41);
  };
  task.postMessage(options);
}

function nearIndex(r,age) {
  let lo=0,hi=r.frames.length-1;
  while(hi-lo>1) {
    const mid=(hi+lo)>>1;
    if(r.frames[mid].age>age) hi=mid;else lo=mid;
  }
  return Math.abs(r.frames[lo].age-age)<Math.abs(r.frames[hi].age-age)?lo:hi;
}

function select(type,age) {
  pause();
  selected=output.results.find(v=>v.type===type);
  $('age').max=selected.frames.length-1;
  $('age').value=nearIndex(selected,age);
  $('phases').replaceChildren();
  for(const i of selected.milestones) {
    const b=document.createElement('button');
    b.textContent=i===0&&output.s.fixed?'Start':selected.frames[i].phase;
    b.dataset.index=i;
    b.onclick=()=>seek(i);
    $('phases').append(b);
  }
  lifetime();
  render();
}
function seek(index) {pause();$('age').value=index;render();}

function lifetime() {
  const {s,results}=output;
  const {summary:q,budget:b,type,lifetime}=selected;
  $('focus').textContent=type+' class · '+fmt(lifetime,0)+' years';
  const possible=q.headJ>=q.openingJ;
  const rise=q.minRiseYr===null?'There is no forward heating.':'The minimum ascent time is '+fmt(q.minRiseYr,3)+' yr at the chosen power.';
  const plug=q.firstPlug===null?'The cooled remnant fits the full path.':
    'The first plug lies '+mi(q.firstPlug)+' below the rim. Clearing all plugs costs about '+
    fmt(q.plugJ/1e18,2)+' EJ. The descending remnant could direct '+fmt(q.returnJ/1e18,2)+' EJ ahead of it.';
  $('passage').innerHTML='<p><b>'+(possible?'Enough energy in principle.':'Opening requires additional energy.')+
    '</b> The initial '+mi(2*q.initial)+' shaft costs '+zJ(q.openingJ)+' to open. The forward hemisphere supplies '+zJ(q.headJ)+
    '. '+rise+'</p><p>'+plug+' The return test uses the compact remnant even in the fixed control.</p>';
  const total=q.initialM3+q.removedM3;
  $('debris').innerHTML='<p>The opening removes '+km3(q.initialM3)+'. Later heating removes '+km3(q.removedM3)+
    '. Inward creep fills '+km3(q.closedM3)+', leaving '+km3(q.volume)+' of passage.</p><p>At the assumed split, '+
    km3(q.ventedM3)+' reaches the surface and '+km3(total-q.ventedM3)+' intrudes underground. These are gross source volumes. Rock can be reworked.</p>';
  $('escape').innerHTML='<p>'+(b.below?'<b>'+pct(b.upFromWell/b.below)+'</b> of light emitted below the surface escapes directly upward.':
    'No underground exposure occurred.')+' Across the entire life, '+pct(b.incident/b.emitted)+' of light hits walls, '+
    pct(b.ground/b.emitted)+' hits the surrounding plane, '+pct(b.sky/b.emitted)+' goes skyward and '+
    pct(b.base/b.emitted)+' reaches the deep boundary.</p><p>Only '+s.workPct+
    '% of wall light heats rock here. The fate of the rest, including reflection, vapor and secondary radiation, remains open.</p>';
  $('stress').innerHTML='<p>'+ (q.risk?'<b>Failure risk.</b> The stress screen flags '+mi(q.risk)+' of cool wall.':
    'No cool wall crosses the strength threshold.')+' The estimate assumes '+s.supportPct+
    '% pressure support and a 150 MPa strength threshold. Collapse could interrupt a geometrically clear descent.</p><p>'+
    (q.excessJ?'The wall reached the spacing boundary. '+zJ(q.excessJ)+' cannot be assigned within this territory.':
      'Wall heating supplies '+zJ(q.usedJ)+'. Melting consumes '+zJ(q.meltJ)+' and lifting material consumes '+zJ(q.liftJ)+'.')+'</p>';
  $('summary').innerHTML=results.map(v=>{
    const {summary:q,budget:b}=v;
    const cells=[fmt(q.peakDiameter)+' mi',mi(2*v.frames.at(-1).mouth),b.below?pct(b.upFromWell/b.below):'—',
      s.belowPct?pct(q.blocked):'No dips',km3(q.removedM3),q.firstPlug===null?'—':mi(q.firstPlug)];
    return '<tr class="'+(v===selected?'current':'')+'"><td><button data-type="'+v.type+'">'+v.type+
      (q.headJ<q.openingJ?' *':'')+'</button></td>'+cells.map(t=>'<td>'+t+'</td>').join('')+'</tr>';
  }).join('');
}

function chart() {
  if(!selected || $('results').hidden) return;
  const field=$('quantity').value, start=Number($('late').value);
  const age=selected.frames[Number($('age').value)].age;
  historyChart($('chart'),output.results,selected,age,field,start);
  if(field==='deposition') {
    $('chartNote').textContent=selected.type+' class · Wall heat per meter of depth, averaged over a cycle. The scale is logarithmic. Dark areas include shadowed rock. Select a time to inspect it above.';
    return;
  }
  $('chartNote').textContent=(field==='kelvin'?'Linear scale. ':'Logarithmic scale with a 0.01 display floor. ')+
    'Select the chart to move through time. '+(field==='hotRadius'?'The 212°F radius uses daily mean light and 65% absorption on an airless plane. It is a heating screen outside the mouth.':'Use the last 2.5% window to inspect the giant peaks and contraction.');
}
function render() {
  const {s,results}=output;
  const f=selected.frames[Number($('age').value)];
  $('fraction').textContent=fmt(100*f.age,3)+'%';
  $('lead').textContent=selected.type+' · '+f.phase+' · '+fmt(f.years,0)+' years · '+fmt(f.power/1e12)+' TW';
  for(const b of $('phases').children) b.setAttribute('aria-pressed',b.dataset.index===$('age').value);
  for(const r of results) {
    const a=r.frames[nearIndex(r,f.age)], id=r.type;
    const state=!s.belowPct?'Above rim':a.enters?'Fits':'Too wide';
    $(id).setAttribute('aria-pressed',r===selected);
    $(id+'State').textContent=state;
    profile($(id+'Map'),r,a,s,Number($('zoom').value));
    $(id+'Stats').innerHTML=[['Age (yr)',fmt(a.years,0)],['Star width',fmt(a.diameterMi,2)+' mi'],
      ['Temperature',fmt(a.kelvin,0)+' K'],['Mouth width',mi(a.mouth*2)]].map(([k,v])=>'<small>'+k+'<b>'+v+'</b></small>').join('');
  }
  const warnings=results.filter(r=>r.summary.headJ<r.summary.openingJ).map(r=>r.type);
  const hot=f.hotRadius>f.mouth?'The airless 212°F threshold reaches '+mi(f.hotRadius)+' from the center.':'The airless 212°F threshold lies inside the mouth.';
  $('callout').textContent=(warnings.length?'* '+warnings.join(', ')+' need an inherited route or extra opening energy. ':'')+
    (s.belowPct && f.gap<0?'The '+selected.type+' star cannot complete a full dip at this size. ':'')+hot+
    (f.hotRadius>s.spacingMi*mile/2?' It passes the midpoint to the next well. ':' ')+
    (f.overflowJ>0?'Heating reached the edge of this territory. Wider openings are unresolved. ':'')+
    (f.diameterMi>s.spacingMi?'The star itself exceeds the spacing. Treat this phase as outside the single-well model.':'');
  chart();
}
for(const type of types) {
  const b=document.createElement('button');
  b.id=type;
  b.innerHTML='<span class="bar"><b>'+type+' class</b><strong id="'+type+'State"></strong></span>'+
    '<canvas width="600" height="520" id="'+type+'Map"></canvas><span class="stats" id="'+type+'Stats"></span>';
  b.onclick=()=>select(type,selected.frames[Number($('age').value)].age);
  $('cards').append(b);
}
$('summary').onclick=e=>{if(e.target.dataset.type) $(e.target.dataset.type).click();};
$('age').oninput=()=>{pause();render();};
$('play').onclick=()=>{
  if(playing) return pause();
  if($('age').value===$('age').max) $('age').value=0;
  $('play').textContent='Pause';
  playing=setInterval(()=>{
    $('age').stepUp();render();
    if($('age').value===$('age').max) pause();
  },85);
};
$('chart').addEventListener('seek',e=>seek(nearIndex(selected,e.detail)));
$('zoom').onchange=render;
$('late').onchange=$('quantity').onchange=chart;
window.addEventListener('resize',chart);
$('controls').oninput=()=>{stop('Settings changed. Run comparison to update.');$('results').hidden=true;};
$('controls').onsubmit=e=>{e.preventDefault();run();};
$('stop').onclick=()=>stop('Stopped. Run comparison to restart.');
$('reset').onclick=()=>{reset();run();};
reset();run();

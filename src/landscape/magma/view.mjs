import { defaults,limits } from './parameters.mjs';
import { boiling,saturation } from './surface.mjs';
import { density } from './feeder.mjs';
import { year,gravity } from '../thermal/physics.mjs';
import { fmt,diagram,pulse,evolution,fahrenheit } from './graphics.mjs';

const $=id=>document.getElementById(id);
const script=URL.createObjectURL(new Blob([LANDSCAPE_WORKER],{type:'text/javascript'}));
const presets={baseline:{},close:{clearanceKm:1},high:{clearanceKm:100},slow:{motion:'slow'},
  fallback:{returnPct:90},inherited:{initialKm:32}};
const percent=x=>fmt(x*100,1)+'%';
const temp=t=>fmt(fahrenheit(t),0)+'°F';
const amount=v=>fmt(v,1)+' km³';
const figures=list=>list.map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join('');
let current,selected,task,clock;
for(const [key,[min,max]] of Object.entries(limits)) {
  Object.assign($(key),{type:'number',step:'any',min,max,required:true});
}
function preset(name) {
  $('preset').value=name;
  for(const [k,v] of Object.entries({...defaults,...presets[name]})) $(k).value=v;
}
function pause() {
  clearInterval(clock);clock=null;$('play').textContent='Play';
}
function stop(status) {
  pause();task?.terminate();task=null;$('status').textContent=status;$('stop').disabled=true;
}
function run() {
  stop('Computing the four histories…');
  $('results').hidden=true;
  const options={};
  for(const [k,v] of Object.entries(defaults)) options[k]=typeof v==='number'?Number($(k).value):$(k).value;
  const worker=new Worker(script);
  task=worker;$('stop').disabled=false;
  worker.onerror=e=>{if(task===worker)stop(e.message);};
  worker.onmessage=({data})=>{
    if(task!==worker)return;
    if(data.error)return stop(data.error);
    if(data.done) {
      $('status').textContent='Computed '+data.done+' of '+data.total+' classes…';
      return;
    }
    const type=selected?.type??'G',age=selected?frame().star.age:0.41;
    current=data.result;
    const {s}=current;
    stop(s.clearanceKm+' km minimum clearance · '+s.periodHr+' h day · '+s.depthKm+
      ' km feeder · '+s.meltPct+'% mobile melt · '+s.returnPct+'% local fallout');
    $('results').hidden=false;
    select(type,age);
  };
  worker.postMessage(options);
}
function frame() {return selected.frames[Number($('age').value)];}
function closest(age) {
  let best=0;
  selected.frames.forEach((f,i)=>{
    if(Math.abs(f.star.age-age)<Math.abs(selected.frames[best].star.age-age)) best=i;
  });
  return best;
}
function seek(i) {pause();$('age').value=i;render();}
function select(type,age) {
  pause();
  selected=current.results.find(r=>r.type===type);
  $('age').max=selected.frames.length-1;
  $('age').value=closest(age);
  $('classes').replaceChildren();
  $('summary').innerHTML=current.results.map(r=>{
    const b=document.createElement('button');
    const q=r.summary,v=q.volume;
    b.id=r.type;
    b.innerHTML='<b>'+r.type+' class</b><small>'+fmt(r.years,0)+' yr · '+fmt(q.diameterMi,2)+' mi basin</small>';
    b.setAttribute('aria-pressed',r===selected);
    b.onclick=()=>select(r.type,frame().star.age);
    $('classes').append(b);
    return '<tr class="'+(r===selected?'current':'')+'"><td><button data-type="'+r.type+'">'+
      r.type+(q.firstLoss===null?'':' *')+'</button></td>'+
      ['feed','circulated','vapor','fallout','slump','overflow','liquidExport'].map(k=>'<td>'+fmt(v[k])+'</td>').join('')+'</tr>';
  }).join('');
  $('phases').replaceChildren();
  for(const i of selected.milestones) {
    const b=document.createElement('button');
    b.textContent=selected.frames[i].star.phase;
    b.dataset.index=i;b.onclick=()=>seek(i);
    $('phases').append(b);
  }
  const {summary:q,ledger:l,geometry:g}=selected;
  $('ledger').innerHTML='<h3>'+type+' class · lifetime totals</h3><p>The finite feeder supplies '+
    amount(q.volume.feed)+'. Its return flow brings '+fmt(l.carried/1e21,2)+' ZJ of heat to the surface. The model sends '+
    fmt(l.plume/1e21,2)+' ZJ into vapor and '+fmt(l.conducted/1e21,2)+' ZJ into cooler rock.</p><p>'+
    (q.volume.slump?'Supplying the calculated infill from a ring of rock '+fmt(g.limit/1000,2)+
    ' km deep would require material out to '+fmt(q.retreatRadius/1000)+' km from the center.':
    'The surface stays within the estimated wall strength limit.')+'</p><p class="note">One ZJ = 10²¹ joules. Maximum relative daily heat residual '+
    q.maxError.toExponential(1)+'. Lifetime mass residual '+q.massError.toExponential(1)+'.</p>';
  render();
}

function charts() {
  if(!selected||$('results').hidden)return;
  const d=frame().day,field=$('field').value;
  pulse($('pulse'),d,field,Number($('window').value),current.s.periodHr);
  $('description').textContent='Zero marks closest approach. '+({
    temperature:'The surface layer stores heat and can stay molten after the star rises.',
    column:'Airborne silicate includes vapor and droplets drifting out of the basin.',
    flux:'Light received per square meter of the opening before vapor absorption.',
    vapor:'Evaporation continues below the boiling point.'})[field];
  $('legend').innerHTML=evolution($('history'),selected,frame(),$('quantity').value,t=>seek(closest(t)));
}
function render() {
  const {s}=current;
  const f=frame(),{star,day:d,state:a}=f;
  const {geometry:b,type,summary:q}=selected;
  $('stamp').textContent=fmt(star.years,0)+' yr · '+fmt(100*star.age,2)+'%';
  for(const button of $('phases').children) button.setAttribute('aria-pressed',button.dataset.index===$('age').value);
  diagram($('diagram'),selected,f,s);
  charts();
  $('facts').innerHTML=figures([['Daily peak',temp(d.peak)],['Melting per cycle',fmt(d.meltTime*s.periodHr*60,1)+' min'],
    ['Boiling per cycle',fmt(d.boilTime*s.periodHr*60,1)+' min']]);
  const net=(f.feed-d.vapor*(1-s.returnPct/100))*year/density;
  const fate=net<0?(a.gap>=b.limit?'Wall infill is needed.':'The surface is falling.'):
    net>0?(a.gap<=0?'Excess material reaches the rim.':'The basin is filling.'):'The material supply balances loss.';
  $('message').textContent=type+' · '+star.phase+' · '+fate+' Fresh supply '+
    fmt(f.feed*year*1000/density,2)+' mm/yr. Net vapor loss '+fmt(d.vapor*(1-s.returnPct/100)*year*1000/density,2)+
    ' mm/yr after local fallout.';
  const alerts=[];
  if(q.peak>boiling-20 && q.boilYears/selected.years<0.0001)
    alerts.push('The peak approaches the boiling point. A brief crossing can depend on the cycle resolution.');
  if(q.firstLoss!==null) alerts.push('By about year '+fmt(q.firstLoss,0)+
    ', cumulative wall infill reaches one feeder volume. Later values show the demand if the opening stayed the same size. The basin would likely change shape.');
  if(b.initial>b.limit)alerts.push('The initial void exceeds the strength limit. The model fills the unsupported portion with local rock before the first pass.');
  if(q.peakColumn*gravity>10132.5) alerts.push('Plume weight exceeds 10% of ambient pressure during this history. Fixed-pressure boiling is uncertain.');
  $('warning').hidden=!alerts.length;$('warning').textContent=alerts.join(' ');
  $('pressure').innerHTML='<p>At '+s.depthKm+' km the surrounding rock exerts <b>'+fmt(b.lithostatic/1e6)+
    ' MPa</b>. A continuous melt column to the rim supplies '+fmt(b.liquid/1e6)+' MPa. The '+fmt(b.head/1e6)+
    ' MPa difference drives seepage through a load-bearing rock matrix.</p><p>The estimated limit for an open vertical wall is <b>'+
    fmt(b.limit/1000,2)+' km</b>. At 3,000 K silicate vapor supplies only '+fmt(saturation(3000)/1000,1)+
    ' kPa of partial pressure. Vapor alone cannot hold this deep passage open.</p>';
  const plume=d.plume,loss=d.conducted+Math.max(0,-d.recharge),sky=Math.max(0,d.outgoing);
  const sum=sky+plume+loss;
  $('heat').innerHTML='<p>The opening receives <b>'+fmt(d.light/1000,2)+' kW/m²</b> on average. The plume intercepts '+
    percent(d.blocked/d.light)+' of incoming light before re-emitting in both directions.</p><div class="bar">'+
    [[sky,'#0d796c'],[plume,'#b14f2b'],[loss,'#856833']].map(([v,c])=>
      '<span style="width:'+100*v/sum+'%;background:'+c+'"></span>').join('')+
    '</div><p>Outgoing radiation '+percent(sky/sum)+' · Vapor '+percent(plume/sum)+' · Rock '+percent(loss/sum)+
    '</p><p class="note">Heat leaving the surface includes input from magma. The one-atmosphere boiling estimate is '+temp(boiling)+'.</p>';
  const vol=k=>amount(a[k]*b.area/1e9);
  $('now').innerHTML=figures([['New melt supplied',vol('feed')],['Wall infill',vol('slump')],['Net vapor removed',amount((a.vapor-a.fallout)*b.area/1e9)]]);
}
$('summary').onclick=e=>{if(e.target.dataset.type) select(e.target.dataset.type,frame().star.age);};
$('controls').oninput=e=>{
  stop('Settings changed. Run comparison to update.');$('results').hidden=true;
  if(e.target.id==='preset' && e.target.value!=='custom') preset(e.target.value);
  else $('preset').value='custom';
};
$('controls').onsubmit=e=>{e.preventDefault();run();};
$('reset').onclick=()=>{preset('baseline');run();};
$('stop').onclick=()=>stop('Stopped. Run comparison to restart.');
$('age').oninput=()=>{pause();render();};
$('play').onclick=()=>{
  if(clock)return pause();
  if($('age').value===$('age').max)$('age').value=0;
  $('play').textContent='Pause';
  clock=setInterval(()=>{
    $('age').stepUp();render();
    if($('age').value===$('age').max)pause();
  },125);
};
for(const id of ['window','field','quantity']) $(id).onchange=charts;
window.addEventListener('resize',charts);
preset('baseline');run();

import { defaults, limits } from './motion.mjs';
import { history } from '../magma/parameters.mjs';
import { presets } from './cases.mjs';
import { chart,fmt,hours,well,lux } from './graphics.mjs';

const $=id=>document.getElementById(id);
const workerURL=URL.createObjectURL(new Blob([LANDSCAPE_WORKER],{type:'text/javascript'}));
const volume=x=>fmt(x/1e9,1)+' km³';
const energy=v=>fmt(v/1e21,3)+' ZJ';
const kelvin=t=>fmt(t*1.8-459.67,0)+'°F';
let current,task,timer;
for(const [key,[min,max]] of Object.entries(limits))
  Object.assign($(key),{type:'number',step:'any',min,max,required:true});
function stages(index=1) {
  const life=history($('type').value,defaults);
  $('stage').replaceChildren(...life.knots.map((k,i)=>new Option(k[3],i)));
  $('stage').value=index;
}
function preset(name,reset=false) {
  $('preset').value=name;
  if(reset){$('type').value='G';stages();}
  for(const [k,v] of Object.entries({...defaults,...presets[name]}))
    if(k!=='type' && k!=='stage') $(k).value=v;
  $('lakeK').disabled=$('thermal').value!=='fixed';
}
function pause() {clearInterval(timer);timer=null;$('play').textContent='Play cycle';}
function stop(status) {
  pause();task?.terminate();task=null;$('status').textContent=status;$('stop').disabled=true;
}
function run() {
  stop('Computing light paths and liquid displacement…');
  $('results').hidden=true;
  const options={};
  for(const [k,v] of Object.entries(defaults))options[k]=typeof v==='number'?Number($(k).value):$(k).value;
  const worker=new Worker(workerURL);
  task=worker;$('stop').disabled=false;
  worker.onerror=e=>{if(task===worker)stop(e.message);};
  worker.onmessage=({data})=>{
    if(task!==worker)return;
    if(data.error)return stop(data.error);
    current=data.result;
    const {s,main:b}=current;
    stop(s.type+' · '+b.star.phase+' · '+fmt(b.star.years,0)+' yr · '+s.periodHr+' h cycle · '+
      fmt(2*s.radiusKm)+' km diameter · observer '+fmt(s.distanceMi)+' mi away · limit '+lux(s.threshold));
    show();
  };
  worker.postMessage(options);
}
const stat=(name,v)=>'<span><small>'+name+'</small><b>'+v+'</b></span>';
function show() {
  const {s,main:b,classes}=current;
  $('results').hidden=false;
  $('summary').innerHTML=classes.map(v=>{
    const first='<tr class="'+(s.type===v.type&&s.stage===1?'current':'')+'"><td><button data-star="'+v.type+'">'+v.type+'</button></td>';
    if(v.reason)return first+'<td colspan="6">'+v.reason+'</td></tr>';
    return first+[hours(2*v.hidden),hours(2*v.covered),hours(v.flood.dark),hours(v.open.dark),
      v.hidden?fmt(v.flood.center.lux,3):'Visible',fmt(v.first/1e9,1)].map(t=>'<td>'+t+'</td>').join('')+'</tr>';
  }).join('');
  $('blocked').hidden=!b.reason;
  $('experiment').hidden=!!b.reason;
  if(b.reason) {
    $('blocked').textContent=b.reason+'. This '+fmt(2*b.star.radius/1000)+' km star would need a radius above '+
      fmt(b.star.radius/1000)+' km and a bed at least '+fmt(s.turnKm+b.star.radius/1000)+' km down. The collision is outside this calculation.';
    return;
  }
  const v=b.flood,m=b.mechanical;
  $('metrics').innerHTML=[['Disk below rim',hours(2*b.hidden)],['Magma closed overhead',hours(2*b.sealed)],
    ['Night with closure',hours(v.dark)],['Night if left open',hours(b.open.dark)]].map(([k,t])=>
      '<div class="panel">'+stat(k,t)+'</div>').join('');
  $('verdict').textContent=b.hidden?
    'At the bottom of the dip, the plain receives '+lux(v.center.lux)+' in the closure model and '+
    lux(b.open.center.lux)+' with an open channel. '+(v.dark?'The longest stretch under the selected limit lasts '+hours(v.longest)+'.':
    'The sky stays above the selected limit throughout the occultation.'):'The top of the star remains visible at the lower turn. Increase the depth to hide the whole disk.';
  const alerts=[];
  if(!b.covered)alerts.push('The star never passes completely beneath the liquid.');
  else if(!b.sealed)alerts.push('The wake stays open throughout this passage.');
  if(v.lakeK<1253)alerts.push('This heat budget favors a solid lid. Closure assumes that liquid is available below it.');
  if(v.excessJ>0)alerts.push('The assumed surface cannot radiate all the captured heat. Another outlet must carry '+energy(v.excessJ)+' per cycle.');
  if(v.excessJ<0)alerts.push('Maintaining the assumed lake temperature needs another '+energy(-v.excessJ)+' per cycle from other sources.');
  if(m.peakBypass>100)alerts.push('Fast liquid flow through the gap makes the hydrostatic estimate especially uncertain.');
  if(s.background>=s.threshold)alerts.push('Background light alone reaches the night limit.');
  $('alert').hidden=!alerts.length;$('alert').textContent=alerts.join(' ');
  $('movement').innerHTML='<p>The sphere displaces up to <b>'+volume(Math.max(...b.frames.map(f=>f.volume)))+
    '</b>. The first plunge spills '+volume(b.first)+'. With '+fmt(b.refill)+' m of refill, the next spills '+volume(b.spill)+
    '. The drawing shows the second passage.</p><p>At the bottom the center feels about '+fmt(m.peakPressure/1e6,0)+
    ' MPa. Pushing down against buoyancy takes '+energy(m.work)+'. Ascent can return '+energy(m.returned)+
    '. Estimated drag dissipates '+energy(m.drag)+' per cycle.</p><p class="note">Displaced liquid can flow back. Only overflow leaves the basin in this calculation. Waves could move considerably more.</p>';
  $('energy').innerHTML='<p>While the disk is hidden, '+energy(v.captured)+' of stellar radiation stays in the well. The surface radiates at an effective <b>'+
    kelvin(v.lakeK)+'</b> across '+fmt(s.areaPct)+'% of the opening. A '+fmt(s.plumeK,0)+' K plume receives '+fmt(s.plumePct,3)+
    '% of the captured energy.</p><p>The lake alone contributes '+lux(v.glow)+' on the plain. With the channel left open, '+
    energy(b.open.escaping)+' escapes directly into the sky per cycle.</p><p>Buffering this pulse with a 100 K temperature swing takes about '+
    fmt(v.bufferM,1)+' m of thoroughly mixed magma across the radiating area.</p><p class="note">1 ZJ = 10²¹ joules. The heat budget excludes light before full occultation. The scattering estimate applies to the hidden interval only.</p>';
  $('time').max=b.frames.length-1;
  $('view').querySelector('[value=night]').disabled=!b.hidden;
  $('view').value=b.hidden?'night':'wet';
  $('jumps').replaceChildren();
  for(const [title,t] of [['High sun',-b.period/2],['Rim crossing ↓',-b.trackTime],['Last light',-b.hidden],
    ['Low turn',0],['First light',b.hidden],['Rim crossing ↑',b.trackTime]]) {
    if(!b.hidden&&title.includes('light'))continue;
    const button=document.createElement('button');
    button.textContent=title;
    button.onclick=()=>{$('view').value=t===0&&b.hidden?'night':title.includes('Rim')?'wet':'day';seek(t);};
    $('jumps').append(button);
  }
  seek(0);
}
function seek(t) {
  pause();
  const frames=current.main.frames;
  let best=0;
  for(let i=1;i<frames.length;i++)if(Math.abs(frames[i].t-t)<=Math.abs(frames[best].t-t))best=i;
  $('time').value=best;
  render();
}
function render() {
  if(!current||$('results').hidden||current.main.reason)return;
  const {main:b,s}=current,f=b.frames[Number($('time').value)];
  let mode=$('view').value;
  if(mode==='night'&&!f.hidden){mode='day';$('view').value=mode;}
  if(mode==='wet'&&Math.abs(f.t)>1.6*b.trackTime){mode='day';$('view').value=mode;}
  well($('well'),b,f,s);
  chart($('chart'),b,s,f,mode,seek);
  const before=f.t<0;
  $('readout').textContent=(Math.abs(f.t)<1?'Low turn':fmt(Math.abs(f.t)/60,1)+' min '+(before?'before':'after')+' low turn')+' · '+fmt(Math.abs(f.v),1)+' m/s';
  const night=mode==='night',wet=mode==='wet';
  $('legend').innerHTML=night?'<b class="sea">● With closure</b> &nbsp; <b class="warm">● Open channel</b> &nbsp; Lux, logarithmic scale':
    wet?'<b class="sea">● Surface immersed</b> &nbsp; <b class="warm">● Volume immersed</b>':'Direct stellar light only · Lux, logarithmic scale';
  $('sources').innerHTML=night?stat('Shaft scatter',lux(f.flood.beam))+stat('Lake',lux(f.flood.lake))+stat('Plume',lux(f.flood.plume))+stat('With background',lux(f.flood.lux)):
    wet?stat('Displaced',volume(f.volume))+stat('Spilled',volume(f.spill))+stat('Gap at rim',fmt(f.gap,0)+' m'):
    stat('Direct light',lux(f.disk))+stat('Disk',f.hidden?'Hidden':'Visible')+stat('Star center',fmt(f.z/1000,1)+' km');
  $('chartNote').textContent=night?'Zero marks the low turn. Shading shows night with closure. The dashed line is the selected limit. Values below 0.0001 lux share the graph floor.':
    wet?'Zero marks the low turn. The fraction below the liquid changes as the surface rises and falls.':
    'Select a time on the graph. The horizontal axis runs from high sun to high sun. The graph floor represents 0.0001 lux or less.';
}
$('settings').oninput=e=>{
  stop('Settings changed. Run the study to update.');$('results').hidden=true;
  if(e.target.id==='preset'&&e.target.value!=='custom')preset(e.target.value);
  else if(e.target.id==='type')stages();
  else if(e.target.id!=='stage')$('preset').value='custom';
  $('lakeK').disabled=$('thermal').value!=='fixed';
};
$('settings').onsubmit=e=>{e.preventDefault();run();};
$('stop').onclick=()=>stop('Stopped.');
$('reset').onclick=()=>{preset('reference',true);run();};
$('summary').onclick=e=>{
  if(e.target.dataset.star){$('type').value=e.target.dataset.star;stages();run();}
};
$('time').oninput=()=>{pause();render();};
$('view').onchange=()=>{
  pause();
  const b=current.main,f=b.frames[Number($('time').value)];
  if(($('view').value==='night'&&!f.hidden)||($('view').value==='wet'&&Math.abs(f.t)>1.6*b.trackTime)) seek(0);
  else render();
};
$('play').onclick=()=>{
  if(timer)return pause();
  const b=current.main;
  let i=Number($('time').value);
  if(i===b.frames.length-1||b.frames[i].t===0)i=-1;
  $('play').textContent='Pause';
  timer=setInterval(()=>{
    const frame=b.frames[++i];
    $('view').value=frame.hidden?'night':Math.abs(frame.t)<1.6*b.trackTime?'wet':'day';
    $('time').value=i;render();
    if(i===b.frames.length-1)pause();
  },28);
};
window.addEventListener('resize',render);
preset('reference',true);run();

import { defaults,limits,experiments,neighborDefaults,day } from './clocks.mjs';
import { density } from '../magma/feeder.mjs';
import { fmt,duration,temperature,chart,basinMap } from './graphics.mjs';

const $=id=>document.getElementById(id);
const url=URL.createObjectURL(new Blob([LANDSCAPE_WORKER],{type:'text/javascript'}));
const lux=v=>fmt(v,4)+' lx';
const zJ=v=>fmt(v/1e21,2)+' ZJ';
const vol=v=>fmt(v,2)+' km³';
let worker,clock,current,shown;
const fields=['type','periodHr','yearDays','swing','offset','phase','distanceMi','ridge'];
const labels=['Star','Day (h)','Year (days)','Swing (%)','Winter offset (°)','Noon offset (°)','Range (mi)','Horizon (°)'];
function bounds(el,k) {
  if(!limits[k])return;
  const [min,max]=limits[k];
  Object.assign(el,{type:'number',min,max,step:['periodHr','yearDays'].includes(k)?1:'any',required:true});
}
for(const k of Object.keys(defaults))if($(k))bounds($(k),k);
for(let i=0;i<2;i++) {
  const row=document.createElement('div');row.className='row';row.id='other'+i;
  row.innerHTML='<b>#'+(i+1)+'</b>';
  fields.forEach((k,j)=>{
    const label=document.createElement('label');
    label.textContent=labels[j];
    const control=k==='type'?$('type').cloneNode(true):document.createElement('input');
    control.id=k+i;
    bounds(control,k);label.append(control);row.append(label);
  });
  $('others').append(row);
}
function count() {
  const n=Number($('count').value);
  $('neighborsHeading').textContent='Neighboring suns ('+n+')';
  for(let i=0;i<2;i++) {
    $('other'+i).style.display=i<n?'flex':'none';
    for(const k of fields)$(k+i).disabled=i>=n;
  }
}
function preset(key) {
  $('preset').value=key;
  const s={...defaults,...experiments[key]};
  for(const k of Object.keys(defaults))if(k!=='neighbors')$(k).value=s[k];
  $('count').value=s.neighbors.length;
  for(let i=0;i<2;i++) {
    const v={...neighborDefaults,...s.neighbors[i]};
    for(const k of fields)$(k+i).value=v[k];
  }
  count();
}
function read(k,id=k) {return k==='type'?$(id).value:Number($(id).value);}
function pause(){clearInterval(clock);clock=null;$('play').textContent='Play';}
function stop(status) {
  pause();worker?.terminate();worker=null;$('stop').disabled=true;$('status').textContent=status;
}
function run() {
  stop('Preparing clocks and light paths…');
  $('results').hidden=true;
  const opts={neighbors:[]};
  for(const k of Object.keys(defaults))if(k!=='neighbors')opts[k]=read(k);
  for(let i=0;i<Number($('count').value);i++)
    opts.neighbors.push(Object.fromEntries(fields.map(k=>[k,read(k,k+i)])));
  const task=new Worker(url);worker=task;
  $('stop').disabled=false;
  task.onerror=e=>{if(worker===task)stop(e.message);};
  task.onmessage=({data})=>{
    if(worker!==task)return;
    if(data.error)return stop(data.error);
    if('percent' in data){$('status').textContent='Following heat and light through the seasons · '+data.percent+'%';return;}
    current=data.result;
    const {s,summary:q}=current;
    stop(s.type+' star · '+s.periodHr+' h day · '+s.yearDays+' d year · '+s.swing+'% swing · '+s.distanceMi+' mi from observer · '+s.neighbors.length+
      ' neighboring suns · '+fmt(q.steps,0)+' intervals');
    $('results').hidden=false;
    show();
  };
  task.postMessage(opts);
}
const stat=(k,v)=>'<span><small>'+k+'</small><b>'+v+'</b></span>';
function show() {
  const {summary:q,s,budgets}=current;
  const w=q.winter,b=budgets[0],h=q.spans;
  $('metrics').innerHTML=[['Local disk hidden',duration(h.hidden.longest)],['All disks out of sight',duration(h.all.longest)],
    ['Dark during burial',duration(w?.longest??0)],['Midwinter light',lux(q.mid.lux)]].map(([k,v])=>'<div class="panel">'+stat(k,v)+'</div>').join('');
  $('message').textContent='The longest continuous night anywhere in this year lasts '+duration(h.dark.longest)+'. '+
    (w?'During the longest local burial, light falls to '+lux(w.minimum)+'. '+(w.longest?
      'The longest uninterrupted night within that burial lasts '+duration(w.longest)+'.':
      'There is no qualifying night within that burial.'):'The disk stays visible throughout the year.')+
    ' Night requires every disk to be out of sight and light at or below '+lux(s.threshold)+'.';
  const alerts=[];
  if(q.peakLoss*1e-3>=s.turnKm*.5)alerts.push('The modeled surface retreats substantially. Fixed geometry is unreliable this far into drawdown.');
  if(q.peakLoss>s.mixDepth)alerts.push('The model replaces more than a mixed layer of depth or starts with a deeper gap. Deep resupply needs checking.');
  if(h.hidden.longest>day && h.sealed.longest<h.hidden.longest*.8)alerts.push('A clear vent persists through part of the burial. The melt supply or depth is insufficient for steady closure.');
  if(q.mid.melt<.2)alerts.push('Much of the surface has crusted over. Repeated passage through solid rock is outside this model.');
  if(s.neighbors.length)alerts.push('The clocks keep running independently. The next local year can have a different overlap.');
  $('warning').hidden=!alerts.length;$('warning').textContent=alerts.join(' ');
  $('heat').innerHTML='<p>During the longest burial the basin captures <b>'+zJ(w?.hit??0)+'</b> of light. '+
    'Over the entire year the lake radiates '+zJ(b.emission)+' and the plume radiates '+zJ(b.plumeLight)+
    '. Stored heat changes by '+zJ(b.stock)+'.</p><p>At midwinter the inner ring reaches '+temperature(q.mid.peak)+
    ' and the rim reaches '+temperature(q.mid.edge)+'. The two exchange heat through '+q.mid.rings.length+
    ' radial rings.</p><p class="note">One ZJ = 10²¹ joules. Combined annual energy residual '+b.error.toExponential(1)+'.</p>';
  $('rock').innerHTML='<p>Over the displayed year, <b>'+vol(q.vaporKm3)+'</b> of dense rock equivalent enters the plume. '+
    'Estimated overflow is '+vol(q.overflowKm3)+', including '+vol(q.moltenKm3)+' of liquid equivalent.</p><p>The basin reaches the boiling limit for a combined '+
    duration(h.boiling.total)+'. The deepest drawdown below the rim is '+fmt(q.peakLoss)+' m.</p><p class="note">Overflow follows displacement and thermal expansion. Condensation outside the basin and subsequent deposits are untracked.</p>';
  $('window').value='full';$('window').querySelector('[value=winter]').disabled=!w;
  $('entry').disabled=$('exit').disabled=!w;
  windowChange();
}
function windowChange() {
  pause();
  const {frames,summary:q}=current;
  const w=q.winter;
  const mode=$('window').value;
  shown=mode==='full'?frames:frames.filter(f=>mode==='winter'?
    f.t>=w.begin && f.t<=w.begin+w.duration:Math.abs(f.t)<=3.5*day);
  if(shown.length<2)shown=frames;
  $('time').max=shown.length-1;
  seek(mode==='winter'?w.begin+w.duration/2:0);
}
function seek(t) {
  pause();
  let best=0;
  for(let i=1;i<shown.length;i++)if(Math.abs(shown[i].t-t)<Math.abs(shown[best].t-t))best=i;
  if(t===0&&shown.includes(current.summary.mid))best=shown.indexOf(current.summary.mid);
  $('time').value=best;
  render();
}
function render() {
  if(!current||$('results').hidden)return;
  const {s,budgets}=current,f=shown[Number($('time').value)],field=$('field').value;
  $('title').textContent=({lux:'Light on the plain',temp:'Magma temperature',height:'Local sun above the rim',plume:'Sky glow'})[field];
  $('legend').textContent=({lux:'Lux on a log scale. Pale bands show the sampled range. Dashed line marks night limit.',
    temp:'Inner ring in teal and outer rim in orange, both in °F.',
    height:'Center height in km. Negative values are below the rim.',
    plume:'Lake in teal and plume in orange. Lux on a log scale.'})[field]+' Time is relative to midwinter.';
  chart($('chart'),shown,field,f,s.threshold,seek);
  basinMap($('map'),f,s);
  $('caption').textContent='Plan view · '+fmt(100*f.melt,0)+'% liquid by volume · '+fmt(f.gap)+' m below rim';
  $('stamp').textContent=f===current.summary.mid?'Midwinter':duration(Math.abs(f.t))+' '+(f.t<0?'before':'after')+' midwinter';
  $('readings').innerHTML=stat('Local disk',f.hidden?'Hidden':'Visible')+stat('Lake light',lux(f.lake))+
    stat('Plume light',lux(f.cloud))+stat('Total light',lux(f.lux));
  $('table').innerHTML=[s,...s.neighbors].map((v,i)=>{
    const info=i?f.neighbors[i-1]:{z:f.z,lux:f.local};
    const cells=[(i?'Neighbor '+i:'Local')+' · '+v.type,v.periodHr,v.yearDays,v.distanceMi,fmt(info.z/1000),fmt(info.lux,4),fmt(budgets[i].vaporKg/density/1e9,2)];
    return '<tr>'+cells.map(n=>'<td>'+n+'</td>').join('')+'</tr>';
  }).join('');
}
$('settings').oninput=e=>{
  stop('Settings changed. Run the season to update.');$('results').hidden=true;
  if(e.target.id==='preset'&&e.target.value!=='custom')preset(e.target.value);
  else $('preset').value='custom';
  count();
};
$('settings').onsubmit=e=>{e.preventDefault();run();};
$('reset').onclick=()=>{preset('winter');run();};
$('stop').onclick=()=>stop('Stopped.');
$('field').onchange=render;$('window').onchange=windowChange;
$('time').oninput=()=>{pause();render();};
$('play').onclick=()=>{
  if(clock)return pause();
  if($('time').value===$('time').max)$('time').value=0;
  $('play').textContent='Pause';
  clock=setInterval(()=>{
    $('time').stepUp(Math.max(1,Math.ceil(shown.length/480)));
    render();
    if($('time').value===$('time').max)pause();
  },50);
};
function jump(t) {
  if(t<shown[0].t||t>shown.at(-1).t){$('window').value='full';windowChange();}
  seek(t);
}
$('entry').onclick=()=>jump(current.summary.winter.begin);
$('mid').onclick=()=>jump(0);
$('exit').onclick=()=>jump(current.summary.winter.begin+current.summary.winter.duration);
window.addEventListener('resize',render);
preset('winter');run();

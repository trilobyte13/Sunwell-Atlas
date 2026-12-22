import { day,limits } from '../season/clocks.mjs';
import { fmt,temperature,duration } from '../season/graphics.mjs';
import { ranges,defaults,presets } from './parameters.mjs';
import { matches } from './study.mjs';
import { timeline,profile } from './charts.mjs';

const $=id=>document.getElementById(id);
const url=URL.createObjectURL(new Blob([LANDSCAPE_WORKER],{type:'text/javascript'}));
const keys=Object.keys(defaults);
let active,model,index=0;
const number=k=>Number($(k).value);
const siteTemp=k=>k==null?'—':temperature(k);
const miles=d=>fmt(d,1)+' mi';
const inRange=q=>matches(q,number('days'),number('low'),number('high'));
const stat=(label,value)=>'<article><small>'+label+'</small><b>'+value+'</b></article>';
for(const key of keys) {
  const range=ranges[key]??limits[key];
  if(!range)continue;
  const [min,max]=range;
  Object.assign($(key),{type:'number',min,max,required:true,step:['periodHr','yearDays','cycles'].includes(key)?1:'any'});
}
function preset(key) {
  const star=$('type').value;
  const values={...defaults,...presets[key]};
  $('preset').value=key;
  for(const name of keys)$(name).value=values[name];
  $('type').value=presets[key].type??star;
}
function stop(status) {
  active?.terminate();active=null;
  $('stop').disabled=true;
  $('status').textContent=status;
}
function run() {
  stop('Computing light paths…');
  $('results').hidden=true;
  const opts=Object.fromEntries(keys.map(k=>[k,k==='type'?$(k).value:number(k)]));
  const task=new Worker(url);active=task;
  $('stop').disabled=false;
  task.onerror=e=>{if(active===task)stop(e.message);};
  task.onmessage=({data})=>{
    if(task!==active)return;
    if(data.error)return stop(data.error);
    if('percent' in data) {
      $('status').textContent=(data.percent<50?'Following the star and basin':'Balancing ocean and atmospheric heat')+' · '+data.percent+'%';
      return;
    }
    model=data.result;
    const {c,rows,winter,radius}=model;
    stop(c.type+' star · '+radius+' km basin radius · '+c.yearDays+' d year · local disk hidden for '+duration(winter.longest)+
      ' · '+rows.length+' sampled sites');
    $('site').innerHTML=rows.map((q,i)=>'<option value="'+i+'">'+miles(q.distance)+'</option>').join('');
    $('results').hidden=false;
    const desired=c.extra||({M:160,K:500,G:900,F:1061})[c.type];
    let at=rows.findIndex(q=>q.distance===desired);
    if(at<0)at=rows.findIndex(q=>q.dark.longest>0);
    choose(Math.max(0,at));
  };
  task.postMessage(opts);
}
function draw() {
  if(!model||$('results').hidden)return;
  timeline($('yearPlot'),model,model.rows[index]);
  profile($('profile'),model.rows,index,choose);
}
function choose(i) {
  const {c,rows,dt,rings,basin,budget,midMelt}=model;
  index=i;$('site').value=i;
  $('closer').disabled=i===0;$('farther').disabled=i===rows.length-1;
  const q=rows[i];
  $('heading').textContent=(c.sea?'Coast':'Inland')+' at '+miles(q.distance);
  $('stats').innerHTML=stat('Longest night during burial',duration(q.dark.longest))+
    stat('Low during that night',siteTemp(q.darkLow))+stat('Annual land range',temperature(q.min)+' to '+temperature(q.max))+
    stat(c.sea?'Peak sea ice':'Below freezing',c.sea?fmt(q.ice,2)+' m':duration(q.freeze));
  $('legend').innerHTML='<b>Land</b>'+(c.sea?' · <i>Water</i>':'')+' · Annual low marked with a dot · Dashed line at 32°F';
  const lag=q.coldTime-model.winter.end;
  const timing=lag>0?'The annual low comes '+duration(lag)+' after the sun returns.':
    q.coldTime>=model.winter.begin?'The annual low falls during burial.':'The annual low precedes burial.';
  const icing=c.sea?(q.iceDays?' Sea ice lasts about '+duration(q.iceDays)+'.':' The sea stays open.'):'';
  $('seasonText').textContent='Midwinter land temperature is '+temperature(q.mid)+'. '+timing+icing+
    ' Minimum light during burial is '+fmt(q.minimum,4)+' lux.';
  $('energy').textContent='Annual mean at this distance is '+fmt(q.solar)+' W/m² of incident starlight and '+fmt(q.basin,2)+
    ' W/m² of basin heat deposited locally. Air can carry additional heat here. The tallest dark bar represents '+
    duration(Math.max(...rows.map(r=>r.dark.longest)))+'.';
  const warn=[];
  if(q.boiled)warn.push('Water boils here. This calculation exports excess steam and assumes replacement water.');
  if(Math.max(Math.abs(q.drift),Math.abs(q.waterDrift))>=1||Math.abs(q.iceDelta)>=.1)
    warn.push('This site is still changing. Over the displayed year land changed by '+fmt(q.drift*1.8,2)+'°F'+
      (c.sea?', water by '+fmt(q.waterDrift*1.8,2)+'°F and ice by '+fmt(q.iceDelta,2)+' m':'')+'. Try more prior cycles.');
  if(midMelt<.4)warn.push('The inner basin crusts over at midwinter. Passage through solid rock remains uncertain.');
  $('warning').hidden=!warn.length;$('warning').textContent=warn.join(' ');
  $('audit').textContent=c.cycles+' prior climate cycles · '+rings+' rings · '+fmt(dt/3600,2)+' h thermal step · '+
    'relative energy imbalance of '+budget.residual.toExponential(1)+' in the climate and '+basin.error.toExponential(1)+' in the basin.';
  draw();filter();
}
function filter() {
  if(!model)return;
  const {rows}=model;
  const valid=['days','low','high'].every(k=>$(k).value!==''&&$(k).checkValidity())&&number('low')<=number('high');
  const ok=rows.map(q=>valid&&inRange(q));
  const buttons=rows.map((q,i)=>ok[i]?'<button data-i="'+i+'" aria-pressed="'+(i===index)+'">'+miles(q.distance)+'</button>':'').join('');
  $('choices').innerHTML=!valid?'Check your temperature range and duration.':buttons?'Matching sites &nbsp; '+buttons:
    'No sampled site meets all three limits and the stability checks.';
  $('table').innerHTML=rows.map((q,i)=>{
    const cells=[fmt(q.dark.longest/day,2),fmt(q.minimum,4),siteTemp(q.darkLow),temperature(q.min),temperature(q.mean),temperature(q.max),
      fmt(q.freeze/day,2),model.c.sea?fmt(q.ice,2):'—',fmt(q.drift*1.8,2),model.c.sea?fmt(q.iceDelta,2):'—',ok[i]?'Yes':'—'];
    return '<tr class="'+(index===i?'selected':'')+'"><td><button data-i="'+i+'">'+miles(q.distance)+'</button></td>'+
      cells.map(v=>'<td>'+v+'</td>').join('')+'</tr>';
  }).join('');
}
$('settings').oninput=e=>{
  stop('Settings changed. Run the climate to update.');$('results').hidden=true;
  if(e.target.id==='preset'&&e.target.value!=='custom')preset(e.target.value);
  else $('preset').value='custom';
};
$('settings').onsubmit=e=>{e.preventDefault();run();};
$('reset').onclick=()=>{$('type').value='G';preset('coast');$('days').value=30;$('low').value=0;$('high').value=104;run();};
$('stop').onclick=()=>stop('Stopped.');
$('site').onchange=()=>choose(number('site'));
$('closer').onclick=()=>choose(index-1);$('farther').onclick=()=>choose(index+1);
$('choices').onclick=$('table').onclick=e=>{if(e.target.dataset.i!==undefined)choose(Number(e.target.dataset.i));};
$('filters').oninput=filter;
window.addEventListener('resize',draw);
$('reset').click();

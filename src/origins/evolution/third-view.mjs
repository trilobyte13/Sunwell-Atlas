import { key,terrain,section } from './terrain.mjs';

const $=id=>document.getElementById(id), num=id=>Number($(id).value);
const fmt=(n,d=0)=>n==null?'—':n.toLocaleString('en-US',{maximumFractionDigits:d});
const pct=n=>n==null?'—':fmt(n*100,1)+'%';
const row=a=>'<tr>'+a.map(v=>'<td>'+v+'</td>').join('')+'</tr>';
const labels={quiet:'No third sun',normal:'Reheating',protected:'Stripping disabled'};
let plots=[],study;
const tasks=new Map();
const url=URL.createObjectURL(new Blob([STUDY_WORKER],{type:'text/javascript'}));

// Each pane has independent, replaceable work. Reuse the survey worker for
// the second map. Rendering and map controls need no new simulation steps.
function run(kind,options,done) {
  tasks.get(kind)?.terminate();
  const survey=kind==='province', worker=new Worker(url);
  const status=$(survey?'surveyStatus':'localStatus'), container=$(survey?'survey':'local');
  const queue=survey?[{...options,fabric:false},{...options,fabric:true}]:[options];
  const data=[];
  tasks.set(kind,worker);
  container.classList.add('pending');
  function fail(message) {
    if(tasks.get(kind)!==worker) return;
    status.textContent=message;
    worker.terminate();
  }
  function next() {
    status.textContent='Computing '+(survey?(data.length?'fractures…':'radial feeders…'):'old root and heating…');
    worker.postMessage({kind,options:queue.shift()});
  }
  worker.onerror=e=>fail(e.message);
  worker.onmessage=({data:message})=>{
    if(tasks.get(kind)!==worker) return;
    if(message.error) return fail(message.error);
    data.push(message.result);
    if(queue.length) return next();
    worker.terminate();
    container.classList.remove('pending');
    done(data);
    status.textContent='Seed '+options.seed+' · ready';
  };
  next();
}

function survey() {
  run('province',{seed:num('seed'),width:num('width')},pair=>{plots=pair;drawSurvey();});
}

function drawSurvey() {
  if(!plots.length) return;
  const field=$('field').value;
  key($('key'),field);
  plots.forEach(p=>{
    const id=p.s.fabric?'fabric':'radial';
    terrain($(id),p,field,p.s,num('window'),$('sites').checked?p.sites:[]);
    $(id+'Stats').innerHTML=[['Land (mi²)',fmt(p.landMi2)],['Elongation',fmt(p.shape.axisRatio,2)],
      ['Compactness',fmt(p.shape.compactness,2)],['High point',fmt(p.high/1000,1)+' km']]
      .map(([k,v])=>'<small>'+k+'<b>'+v+'</b></small>').join('');
  });
  const [a,b]=plots;
  $('shapeNote').textContent='The largest island holds '+pct(a.shape.largestFraction)+' of radial land and '+
    pct(b.shape.largestFraction)+' of fracture-guided land. The two surveys have '+a.shape.over250Mi2+' and '+
    b.shape.over250Mi2+' islands of at least 250 mi². Each cell spans '+fmt(1920/a.s.width)+' miles.';
}

function local() {
  run('core',{seed:num('localSeed'),offset:num('offset'),gap:num('gap'),fabric:$('delivery').value==='fabric',
    shortening:num('shortening')/100,absorption:num('absorption')/100,expansion:num('expansion'),
    peakYears:num('years')},([r])=>{study=r;drawLocal();});
}
function drawLocal() {
  if(!study) return;
  const {s,runs,thermal}=study;
  const run=runs.find(r=>r.forcing===$('compare').value && r.compressed===$('compressed').checked);
  const {before,final,peak}=run;
  const melt=$('pair').value==='melt' && peak.light;
  const field=$('pair').value==='melt'&&!melt?'bed':$('pair').value;
  const label=field==='bed'?'land':field==='old'?'old root':'all roots';
  $('leftTitle').textContent=melt?'Greatest melt depth':'Before · '+label;
  $('rightTitle').textContent=melt?'Cooled land':'After · '+label;
  const markers=[{x:0,y:0}];
  if(peak.light) markers.push({x:s.offset,y:0});
  terrain($('left'),melt?peak:before,field,s,720,markers);
  terrain($('right'),final,melt?'bed':field,s,720,markers);
  key($('localKey'),field);
  $('leftText').textContent=melt?'Dry land reaching partial melt · '+fmt(peak.light.moltenMi2)+' mi²':
    fmt(before.age)+' Myr · '+fmt(before.landMi2)+' mi² of land';
  $('rightText').textContent=fmt(final.age)+' Myr · '+fmt(final.landMi2)+' mi² of land';
  $('survival').textContent=pct(run.survival)+' of the old mantle mass survives. The largest connected strong root changes from '+
    fmt(before.blockMi2)+' to '+fmt(final.blockMi2)+' mi².';
  $('runs').innerHTML=runs.map(r=>row([labels[r.forcing],r.compressed?pct(s.shortening):'0%',pct(r.survival),
    fmt(r.before.blockMi2),fmt(r.final.blockMi2),fmt(r.final.landMi2)])).join('');
  $('runs').rows[runs.indexOf(run)].className='active';
  section($('section'),runs[0],run,s);
  const t=thermal.center;
  $('heatInfo').textContent=!thermal.radius ? 'No exposed basalt reaches the onset of melting under this light setting.' : peak.light?
    'At '+s.expansion+'× expansion and '+pct(s.absorption)+' absorption, exposed basalt could start melting within '+
    fmt(thermal.radius,1)+' miles. The deepest front on exposed land reaches '+fmt(peak.light.maxDepth,1)+
    ' m. The largest temporary lift at the last stage is '+fmt(peak.light.maxLift,1)+' m. '+
    (t.peakK>2500?'Extreme surface temperatures make vaporization a major uncertainty.':''):
    'The quiet comparison has no third sun. The table shows the same hypothetical star as in the reheating case.';
  $('phases').innerHTML=t.phases.map(p=>row([p.phase,fmt(p.years),fmt(p.absorbed),fmt(p.temperature*1.8-459.67),
    fmt(p.hot,1),fmt(p.melt,1),fmt(p.lift,1)])).join('');
}

$('regional').onsubmit=e=>{e.preventDefault();survey();};
$('challenge').onsubmit=e=>{e.preventDefault();local();};
for(const id of ['field','sites','window']) $(id).onchange=drawSurvey;
for(const id of ['pair','compare','compressed']) $(id).onchange=drawLocal;
survey();
local();

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { day,settings,source,experiments } from '../src/landscape/season/clocks.mjs';
import { timeline } from '../src/landscape/season/events.mjs';
import { basin } from '../src/landscape/season/basin.mjs';
import { well,budget,directLux } from '../src/landscape/season/sun.mjs';
import { study,streak } from '../src/landscape/season/study.mjs';

const {runs}=JSON.parse(readFileSync(new URL('../docs/season-audit.json',import.meta.url)));
function close(a,b,delta) {
  assert.ok(Math.abs(a-b)<=delta,`${a} differs from ${b} by more than ${delta}`);
}

test('each star must have a longer year than its day',()=>{
  assert.equal(settings({yearDays:1,periodHr:8}).yearDays,1);
  assert.equal(settings({yearDays:11,periodHr:256}).periodHr,256);
  for(const invalid of [{yearDays:1},{yearDays:10,periodHr:256},{yearDays:2923},
    {neighbors:[{yearDays:1}]},{neighbors:[{},{},{}]},{neighbors:[{distanceMi:100}]},
    {type:'Z'},{periodHr:7},{turnKm:NaN},{grid:3},{warmYears:-1}])
    assert.throws(()=>settings(invalid),RangeError);
});

test('the daily motion persists beneath the rim during winter and above it in summer',()=>{
  const s=settings(),src=source(s,s),r=src.star.radius;
  assert.ok(src.height(0)<-r && src.height(-day/2)<src.height(0));
  assert.ok(src.height(src.year/2-day/2)>r);
  const d=settings(experiments.daily),plain=source(d,d);
  close(plain.height(0),plain.high,1e-8);
  close(plain.height(day/4),0,1e-8);
  close(plain.height(day/2),-plain.depth,1e-8);
  close(plain.height(day),plain.height(0),1e-8);
});

test('even a brief sunrise that fits between regular steps interrupts a burial',()=>{
  const s=settings({swing:116.1}),src=source(s,s);
  const times=timeline([src],-1200,1200,1);
  const contacts=times.filter(t=>Math.abs(src.height(t)+src.star.radius)<1e-5);
  assert.equal(contacts.length,2);
  assert.ok(contacts[0]<0 && contacts[1]>0 && contacts[1]-contacts[0]<60);
  for(let i=1;i<times.length;i++)assert.ok(times[i]>times[i-1]);
  const c=streak();
  for(let i=1;i<times.length;i++) {
    const t=times[i-1],dt=times[i]-t;
    c.update(src.height(t+dt/2)<=-src.star.radius,t,dt);
  }
  close(c.read().longest,1200-contacts[1],1e-5);
  close(c.read().total,2*c.read().longest,1e-5);
});

test('lateral exchange, vapor and spill conserve heat relative to deep supply',()=>{
  const s=settings({gapM:0}),src=source(s,s);
  const b=basin(s,src),noFlow=basin({...s,speed:0},src);
  for(const item of [b,noFlow]) {
    const spill=item.advance(600,1e20,1e17,0,1e11);
    assert.ok(spill.overflowKg>0 && spill.gap===0);
    const pulse=item.advance(600,1e23,0,-src.depth,0);
    assert.ok(pulse.vaporJ>0 && item.led.vaporKg>0);
    const l=item.led;
    close(l.input,balance(item),l.input*1e-11);
  }
  function balance(item) {
    const l=item.led;
    return item.energy()+l.emission+l.vapor+l.ejecta;
  }
  assert.ok(b.temp[12]>noFlow.temp[12]);
});

test('the buried heat reservoir carries energy across successive daily cycles',()=>{
  const s=settings(),w=well(s,s);
  const a=w.audit(),dt=900;
  const start=w.advance(0,dt);
  assert.ok(start.hidden && start.hot>0);
  let v;
  for(let i=1;i<=day/dt;i++)v=w.advance(i*dt,dt);
  assert.ok(v.sealed && v.hot>start.hot && v.peak>start.peak);
  const b=budget(a,w.audit());
  assert.ok(b.error<1e-9 && b.plumeLight>0 && b.emission>0);
});

test('terrain removes direct light while diffuse light can remain',()=>{
  const s=settings(),src=source(s,s);
  assert.equal(directLux(src,-src.star.radius,0,1e18),0);
  assert.ok(directLux(src,0,0,1e18)>0);
  assert.equal(directLux({...src,ridge:.5},src.star.radius*2,0,1e18),0);
  assert.ok(runs.ridge.summary.mid.lux<runs.opposite.summary.mid.lux);
  assert.ok(runs.ridge.summary.mid.lux>runs.distant.summary.mid.lux);
});

test('multi-day winter live run matches the archive and retains both contacts in playback',()=>{
  const {summary:q,frames}=study(experiments.days,true);
  close(q.winter.duration,runs.days.summary.winter.duration,1e-6);
  close(q.mid.lux,runs.days.summary.mid.lux,1e-8);
  close(q.spans.hidden.longest,q.winter.duration,1e-6);
  assert.equal(q.winter.longest,0);
  assert.ok(frames.includes(q.mid) && frames.length<=q.steps);
  const inside=frames.filter(f=>f.t>=q.winter.begin && f.t<=q.winter.begin+q.winter.duration);
  assert.ok(inside.every(f=>f.hidden));
  close(inside[0].t,q.winter.begin,q.dt);
  close(inside.at(-1).t,q.winter.begin+q.winter.duration,q.dt);
});

test('audit covers hours, days, weeks, months and the 2922-day extreme',()=>{
  for(const [name,d] of Object.entries({daily:.419,days:3.824,weeks:9.994,severalWeeks:19.994,winter:79.994,months:157.998,longest:639.983}))
    close(runs[name].summary.winter.duration/day,d,.002);
  assert.equal(runs.longest.s.periodHr,256);
  assert.equal(runs.longest.s.yearDays,2922);
  assert.ok(runs.longest.summary.winter.longest>639*day);
  assert.ok(runs.winter.summary.spans.dark.longest>0 && runs.winter.summary.winter.longest===0);
  for(const {summary:q,budgets} of Object.values(runs)) {
    assert.ok(q.winter.longest<=q.winter.dark && q.winter.dark<=q.winter.duration);
    assert.ok(q.spans.dark.total<=q.spans.all.total && q.spans.all.total<=q.spans.hidden.total);
    for(const b of budgets)assert.ok(b.error<1e-8);
  }
});

test('asynchronous neighbors shorten night without changing the local burial',()=>{
  for(const name of ['distant','aligned','pair','group','opposite'])
    close(runs[name].summary.winter.duration,runs.winter.summary.winter.duration,.01);
  const dark=name=>runs[name].summary.winter.longest/day;
  close(dark('aligned'),dark('distant'),.01);
  close(dark('pair'),59.49,.01);
  close(dark('group'),2.203,.01);
  assert.equal(dark('opposite'),0);
});

test('double resolution gives similar midwinter light, annual vapor and continuous darkness',()=>{
  for(const [a,b] of [['winter','both'],['distant','distantFine'],['pair','pairFine'],['longest','longestFine']]) {
    const q=runs[a].summary,r=runs[b].summary;
    close(q.mid.lux,r.mid.lux,q.mid.lux*.03);
    close(q.vaporKm3,r.vaporKm3,q.vaporKm3*.03);
    close(q.winter.longest,r.winter.longest,q.dt);
  }
  assert.ok(runs.noMix.summary.vaporKm3>runs.winter.summary.vaporKm3);
  assert.equal(runs.fast.summary.vaporKm3,0);
  assert.ok(runs.spill.summary.overflowKm3>0);
});

'use strict';
const assert=require('node:assert/strict');
require('../js/reveal-flow.js');
require('../js/reveal-shockwaves.js');
require('../js/reveal-atmosphere.js');

const close=(actual,expected,label)=>assert.ok(Math.abs(actual-expected)<1e-8,`${label}: ${actual} vs ${expected}`);
function advance(flow,seconds){
  let left=seconds;
  while(left>1e-9){const dt=Math.min(.05,left);flow.step(dt);left-=dt;}
}
function tap(flow,id=1){assert.equal(flow.down(id,40+id*20,80),true);advance(flow,.1);assert.equal(flow.up(id),true);}
function flick(flow,distance=80,id=1){
  assert.equal(flow.down(id,20,40),true);advance(flow,.08);
  assert.equal(flow.move(id,20+distance,40),true);assert.equal(flow.up(id),true);
}
function draw(flow,id=1){
  assert.equal(flow.down(id,20,40),true);assert.equal(flow.move(id,60,40),true);
  for(let i=1;i<=6;i++){advance(flow,.1);assert.equal(flow.move(id,60+i*40,40),true);}
}
function hold(flow,seconds,id=1){assert.equal(flow.down(id,100,200),true);advance(flow,seconds);assert.equal(flow.up(id),true);}
function blocked(flow,label){
  assert.equal(flow.state,'WAITING',label+' remains interactive');
  assert.equal(flow.hasEnoughMagic,false,label+' has insufficient energy');
  const atmosphere=new RevealAtmosphere();
  for(let n=0;n<240;n++){
    flow.step(.05);
    assert.equal(flow.state,'WAITING',label+' cannot advance into gathering');
    assert.equal(flow.waitingElapsed,0,label+' does not run the contraction clock');
    assert.equal(RevealShockwaves.sample({state:flow.state,elapsed:flow.waitingElapsed,width:390,height:844}),null,label+' has no inward wave');
    atmosphere.step(.05,{state:flow.state,progress:flow.progress,elapsed:flow.waitingElapsed});
  }
  close(flow.elapsed,2,label+' freezes at the quiet deadline');
  assert.equal(flow.needsMoreMagic,true,label+' requests more magic');
  assert.equal(flow.materialFrame,null,label+' never reveals a material');
  assert.equal(atmosphere.compression,0,label+' does not contract the particle field');
  assert.equal(atmosphere.mistCompression,0,label+' does not contract the mist');
}
function completes(flow,label){
  assert.equal(flow.hasEnoughMagic,true,label+' reaches the threshold');
  assert.equal(flow.needsMoreMagic,false,label+' has no insufficient-input warning');
  advance(flow,1.99);assert.equal(flow.state,'WAITING');
  assert.equal(RevealShockwaves.sample({state:flow.state,elapsed:flow.waitingElapsed,width:390,height:844}),null,label+' keeps two seconds quiet');
  advance(flow,.02);
  assert.equal(RevealShockwaves.sample({state:flow.state,elapsed:flow.waitingElapsed,width:390,height:844}).id,1,label+' starts wave one after two seconds');
  advance(flow,.36);
  assert.equal(RevealShockwaves.sample({state:flow.state,elapsed:flow.waitingElapsed,width:390,height:844}).id,2,label+' follows with wave two');
  advance(flow,.85);assert.equal(flow.state,'GATHER',label+' gathers at 3.22 seconds');
}

const untouched=new RevealFlow();advance(untouched,30);
assert.equal(untouched.state,'DRAWING');assert.equal(untouched.energy,0);assert.equal(untouched.needsMoreMagic,false);
for(const count of [1,2]){
  const flow=new RevealFlow();for(let i=1;i<=count;i++)tap(flow,i);
  assert.equal(flow.tapCount,count);assert.equal(flow.energy,count);
  advance(flow,1.99);assert.equal(flow.needsMoreMagic,false,'no premature warning');
  advance(flow,.01);assert.equal(flow.needsMoreMagic,true,'warning starts after two quiet seconds');
  blocked(flow,count+' taps');
  for(let i=count+1;i<=3;i++){
    assert.equal(flow.down(i,100+i*20,80),true);
    assert.equal(flow.needsMoreMagic,false,'new contact immediately clears the warning');
    assert.equal(flow.elapsed,0,'new contact restarts the quiet period');flow.up(i);
  }
  assert.equal(flow.tapCount,3,'existing stars survive the insufficient-input wait');
  assert.equal(flow.energy,3);completes(flow,'three taps');
}

for(const distance of [24,80,480,2000]){
  const flow=new RevealFlow();flick(flow,distance);
  assert.equal(flow.completionSource,'draw');close(flow.energy,Math.min(1,distance/80),'one flick energy');
  blocked(flow,'single '+distance+' px flick');
}
const moving=new RevealFlow();draw(moving);
assert.equal(moving.state,'DRAWING');assert.equal(moving.hasEnoughMagic,true,'sustained drawing can qualify before lift');
assert.equal(moving.up(1),true);completes(moving,'sustained drawing');
const tooFast=new RevealFlow();tooFast.down(1,0,0);tooFast.move(1,80,0);
for(let i=1;i<=6;i++){advance(tooFast,.09);tooFast.move(1,80+i*80,0);}
tooFast.up(1);assert.ok(tooFast.energy<3,'plenty of distance without enough motion time stays below threshold');blocked(tooFast,'brief moving stroke');

for(const seconds of [.36,.8,1.2,1.84]){
  const flow=new RevealFlow();hold(flow,seconds);
  close(flow.energy,Math.max(0,seconds-.35)*2,'settled hold energy');blocked(flow,seconds+' second hold');
}
const sufficientHold=new RevealFlow();hold(sufficientHold,1.85);close(sufficientHold.energy,3,'hold threshold');completes(sufficientHold,'1.85 second hold');
const automatic=new RevealFlow();automatic.down(1,100,200);advance(automatic,3);
assert.equal(automatic.completionSource,'autoHold');assert.equal(automatic.hasEnoughMagic,true);assert.equal(automatic.committed,true);
advance(automatic,1.69);assert.equal(automatic.state,'WAITING');advance(automatic,.01);assert.equal(automatic.state,'GATHER','automatic hold keeps its original 1.7 second choreography');

const mixed=new RevealFlow();tap(mixed);flick(mixed,80,2);hold(mixed,.85,3);
close(mixed.energy,3,'tap, short stroke and partial hold sum together');assert.equal(mixed.tapCount,1);assert.equal(mixed.distance,80);completes(mixed,'mixed contacts');
const oneContact=new RevealFlow();oneContact.down(1,0,0);oneContact.move(1,80,0);advance(oneContact,1.35);oneContact.up(1);
close(oneContact.energy,3,'drawing and stationary hold contribute during the same contact');completes(oneContact,'draw then hold');
const waiting=new RevealFlow();flick(waiting,80);advance(waiting,1.5);close(waiting.energy,1,'idle waiting cannot manufacture magic');
blocked(waiting,'idle short stroke');

const cancelled=new RevealFlow();tap(cancelled);draw(cancelled,2);assert.equal(cancelled.hasEnoughMagic,true);
cancelled.up(2,{cancelled:true});assert.equal(cancelled.energy,1,'cancelled pending drawing is not credited');
assert.ok(cancelled.distance>240,'cancelled visual ink can remain without counting as finished energy');
tap(cancelled,3);blocked(cancelled,'one saved tap plus one tap after cancellation');
assert.equal(cancelled.up(3),false);assert.equal(cancelled.energy,2,'duplicate pointerup cannot add energy');
tap(cancelled,4);completes(cancelled,'completion after cancellation');
cancelled.reset('light');assert.equal(cancelled.energy,0);assert.equal(cancelled.hasEnoughMagic,false);assert.equal(cancelled.needsMoreMagic,false);
assert.equal(cancelled.tapCount,0);assert.equal(cancelled.distance,0);

const paused=new RevealFlow();paused.down(1,0,0,1000);paused.step(.5,1500);
close(paused.energy,.3,'active half-second hold energy');paused.paused=true;paused.step(30,31500);paused.paused=false;
paused.step(.05,31550);close(paused.energy,.3,'background wall time is excluded');
paused.step(.35,31900);paused.up(1,{nowMs:31900});close(paused.energy,1,'only resumed active time adds charge');blocked(paused,'paused hold');
const pauseDrawing=new RevealFlow();pauseDrawing.down(1,0,0,1000);pauseDrawing.move(1,240,0,1100);
pauseDrawing.paused=true;pauseDrawing.paused=false;pauseDrawing.move(1,480,0,31100);pauseDrawing.up(1,{nowMs:31100});
close(pauseDrawing.energy,1,'a paused gap is not meaningful drawing time');blocked(pauseDrawing,'paused flick');

const jitter=new RevealFlow();jitter.down(1,100,100,1000);
for(let i=1;i<=10;i++)jitter.move(1,100+(i%2?22:-22),100,1000+i*15);
jitter.up(1,{nowMs:1150});assert.equal(jitter.tapCount,1);assert.equal(jitter.distance,0);assert.equal(jitter.energy,1);
const capped=new RevealFlow();for(let i=1;i<=30;i++)tap(capped,i);assert.equal(capped.energy,3,'completed energy stays bounded');
console.log('Interaction energy: insufficient input, quiet warning, wave/atmosphere gating, draw/hold boundaries, mixed input, cancellation, pause, reset and automatic hold passed.');

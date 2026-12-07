'use strict';
const assert=require('node:assert/strict');
const {createCanvas}=require(process.env.MANA_CANVAS_MODULE||
  'C:/Users/ashy0/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
require('../js/tap-stars.js');
require('../js/reveal-flow.js');
require('../js/reveal-shockwaves.js');
require('../js/interaction-prompt.js');

function make(){
  const stars=new TapStars(()=>createCanvas(1,1));stars.resize(390,844);
  return {stars,flow:new RevealFlow()};
}
function advance(round,seconds){
  let left=seconds;
  while(left>1e-9){const dt=Math.min(.05,left);if(!round.flow.paused)round.stars.step(dt);round.flow.step(dt);left-=dt;}
}
// Match the host's release bridge: only a newly accepted tap can charge a star.
function release(round,id=1,cancelled=false){
  const {flow,stars}=round,previous=flow.lastTap,accepted=flow.up(id,{cancelled});
  if(!cancelled&&flow.lastTap&&flow.lastTap!==previous){
    const star=stars.add(flow.lastTap.x,flow.lastTap.y);
    if(star.charge>=stars.maxCharge)assert.equal(flow.commitTapCharge(),true);
  }
  return accepted;
}
function tap(round,x=150,y=350,id=1){
  assert.equal(round.flow.down(id,x,y),true);advance(round,.08);assert.equal(release(round,id),true);
}
const wave=flow=>RevealShockwaves.sample({state:flow.state,elapsed:flow.waitingElapsed,width:390,height:844});

const small=make();tap(small);tap(small,160,355);
assert.equal(small.stars.stars.length,1);assert.equal(small.stars.stars[0].charge,2);
assert.deepEqual([small.stars.stars[0].x,small.stars.stars[0].y],[150,350]);
assert.equal(small.flow.tapCount,2,'merged contacts still count as two discrete taps');
advance(small,4);assert.equal(small.flow.state,'WAITING');assert.equal(small.flow.needsMoreMagic,true);
assert.equal(small.flow.committed,false);assert.equal(wave(small.flow),null);
assert.equal(small.flow.commitTapCharge(),false,'insufficient mana cannot be force-committed');
small.flow.down(7,154,352);advance(small,.1);assert.equal(release(small,7,true),true);
assert.equal(small.stars.stars[0].charge,2,'cancelled near contact adds no charge');
assert.equal(release(small,7),false,'late pointerup is ignored');
tap(small,152,349);assert.equal(small.stars.stars[0].charge,3);
assert.equal(small.flow.completionSource,'tap');assert.equal(small.flow.committed,false);
advance(small,1.99);assert.equal(wave(small.flow),null);
advance(small,.02);assert.equal(wave(small.flow).id,1,'ordinary three-tap completion retains two quiet seconds');
advance(small,1.21);assert.equal(small.flow.state,'GATHER');

const full=make();tap(full,310,520);tap(full);
assert.equal(full.stars.stars.length,2);assert.equal(full.stars.linkCount,1);
for(let charge=2;charge<full.stars.maxCharge;charge++){
  tap(full,150+(charge%2?6:-5),350+(charge%2?3:-4));
  assert.equal(full.stars.stars[1].charge,charge);
  assert.equal(full.flow.committed,false,'an underfull cluster remains interactive');
}
assert.equal(full.stars.stars[0].charge,1,'near taps do not charge the distant star');
full.flow.paused=true;
const paused=JSON.stringify({flow:full.flow,stars:full.stars.stars,time:full.stars.time});
advance(full,5);assert.equal(full.flow.commitTapCharge(),false);
assert.equal(JSON.stringify({flow:full.flow,stars:full.stars.stars,time:full.stars.time}),paused);
full.flow.paused=false;tap(full,154,348);
assert.equal(full.stars.stars.length,2);assert.equal(full.stars.stars[1].charge,full.stars.maxCharge);
assert.equal(full.flow.completionSource,'autoTap');assert.equal(full.flow.committed,true);
assert.equal(full.flow.needsMoreMagic,false);assert.equal(full.flow.pointerId,null);
assert.equal(full.flow.elapsed,0);assert.equal(full.flow.waitingElapsed,0);assert.equal(full.flow.duration,1.7);
const charge=full.stars.stars[1].charge,count=full.flow.tapCount;
assert.equal(full.flow.down(2,150,350),false,'full charge locks later input immediately');
assert.equal(release(full,1),false);assert.equal(full.flow.commitTapCharge(),false,'commit is one-shot');
assert.equal(full.stars.stars[1].charge,charge);assert.equal(full.flow.tapCount,count);
const prompt=new InteractionPrompt.Model();prompt.start();for(let i=0;i<16;i++)prompt.step(.05,full.flow);
assert.equal(prompt.frame().text,'共鳴已建立','automatic completion announces resonance');
advance(full,.47);assert.equal(wave(full.flow),null);
advance(full,.02);assert.equal(wave(full.flow).id,1,'full tap charge uses the automatic first inward wave');
advance(full,.36);assert.equal(wave(full.flow).id,2);
const autoElapsed=full.flow.elapsed;full.flow.paused=true;advance(full,5);
full.flow.cancelPointer();assert.equal(full.flow.committed,true,'background capture cleanup cannot undo automatic completion');
assert.equal(full.flow.elapsed,autoElapsed,'paused automatic choreography keeps its position');
assert.equal(full.flow.completionSource,'autoTap');assert.equal(full.flow.tapCount,count);
assert.equal(full.stars.stars[1].charge,charge);full.flow.paused=false;
advance(full,.84);assert.equal(full.flow.state,'WAITING');
advance(full,.01);assert.equal(full.flow.state,'GATHER','full star automatically gathers after the two waves');
const particles=full.stars.captureParticles();
assert.ok(particles.length>full.stars.stars.length+3,'a merged star contributes expanded gather sources');
assert.ok(particles.length<=512);assert.ok(particles.every(p=>p.color==='#ffffff'&&Number.isFinite(p.x)&&Number.isFinite(p.y)));
for(const star of full.stars.stars)assert.ok(particles.some(p=>p.x===star.x&&p.y===star.y),'all star centres are captured');
full.flow.reset();full.stars.reset();
assert.equal(full.flow.state,'DRAWING');assert.equal(full.flow.tapCount,0);assert.equal(full.flow.energy,0);
assert.equal(full.flow.committed,false);assert.deepEqual(full.stars.stars,[]);assert.equal(full.stars.linkCount,0);
assert.equal(full.flow.commitTapCharge(),false);tap(full);assert.equal(full.stars.stars[0].charge,1);

const held=make();held.flow.down(1,100,100);advance(held,3);
assert.equal(held.flow.completionSource,'autoHold');assert.equal(held.flow.committed,true);
advance(held,1.7);assert.equal(held.flow.state,'GATHER','automatic hold retains its existing pacing');
console.log('PASS tap merge flow: low-input gate, accumulated contacts, cancellation, manual quiet timing, charged-star auto waves/gather, locked input, prompt, pause, capture and reset.');

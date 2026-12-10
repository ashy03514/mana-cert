'use strict';
const assert=require('node:assert/strict');
require('../js/reveal-flow.js');
require('../js/mana-orb-renderer.js');
require('../js/muggle-reveal.js');
const D=MuggleReveal.duration;
const close=(actual,expected,label)=>assert.ok(Math.abs(actual-expected)<1e-8,`${label}: ${actual} vs ${expected}`);
function advance(flow,seconds){
  let left=seconds;
  while(left>1e-9){const dt=Math.min(.05,left);flow.step(dt);left-=dt;}
}
function gather(flow){
  for(let id=1;id<=3;id++){assert.equal(flow.down(id,60+id*60,320),true);advance(flow,.08);assert.equal(flow.up(id),true);}
  advance(flow,3.22);assert.equal(flow.state,'GATHER');
}
const random=Math.random;Math.random=()=>{throw Error('Muggle presentation cannot consume result randomness');};
try{
  assert.equal(MuggleReveal.duration,8-2.2+2.2/3);
  for(const burstDuration of [1.2,2.1,4]){
    const flow=new RevealFlow({burstDuration},{holdAtReveal:true,lightAwakening:true,darkAwakening:true});flow.reset(null);
    assert.equal(flow.element,null);assert.equal(flow.awakeningEnabled,false);assert.equal(flow.awakeningDuration,0);
    assert.equal(flow.formationDuration,MuggleReveal.duration);
    assert.equal(flow.materialFrame,null);gather(flow);
    advance(flow,burstDuration-.01);assert.equal(flow.state,'GATHER');assert.equal(flow.materialFrame,null,'core cannot begin during orb collection');
    advance(flow,.01);assert.equal(flow.state,'FORM');close(flow.materialFrame.time,0,'core starts at the gather boundary');
    assert.equal(flow.down(9,10,10),false,'the outcome sequence cannot resume drawing');
    advance(flow,.65);close(flow.materialFrame.time,.65,'approaching orb use the shared active clock');
    const frame=JSON.stringify(flow.materialFrame),sample=JSON.stringify(MuggleReveal.sample(flow.materialFrame.time));
    flow.paused=true;advance(flow,30);flow.cancelPointer();
    assert.equal(flow.state,'FORM');assert.equal(JSON.stringify(flow.materialFrame),frame);
    assert.equal(JSON.stringify(MuggleReveal.sample(flow.materialFrame.time)),sample,'pause cannot replay or advance orb');
    flow.paused=false;advance(flow,.4);close(flow.materialFrame.time,1.05,'near assembly resumes on the same clock');
    advance(flow,D-1.06);assert.equal(flow.state,'FORM','the result stays withheld until all orb animation finish');
    advance(flow,.01);assert.equal(flow.state,'REVEAL');close(flow.elapsed,0,'result fade begins after the final reflection');
    close(flow.materialFrame.time,D,'effect does not reset on the result boundary');
    assert.equal(MuggleReveal.sample(flow.materialFrame.time).recovery,1,'portal has returned to rest');
    advance(flow,30);assert.equal(flow.state,'REVEAL');close(flow.materialFrame.time,30+D,'held result cannot restart the effect');
    flow.reset(null);assert.equal(flow.state,'DRAWING');assert.equal(flow.materialFrame,null);assert.equal(flow.tapCount,0);assert.equal(flow.energy,0);
    flow.down(2,150,300);flow.up(2,{cancelled:true});advance(flow,10);assert.equal(flow.state,'DRAWING','cancelled input cannot launch a muggle sequence');
  }
  const remainder=new RevealFlow({}, {holdAtReveal:true});remainder.reset(null);gather(remainder);
  advance(remainder,2.08);remainder.step(.05);assert.equal(remainder.state,'FORM');close(remainder.elapsed,.03,'gather remainder enters core once');
  advance(remainder,D-.06);remainder.step(.05);assert.equal(remainder.state,'REVEAL');close(remainder.elapsed,.02,'core remainder enters title once');
  close(remainder.materialFrame.time,D+.02,'continuous frame time crosses the handoff');
  for(const element of ['fire','water','wind','earth','light','dark','lightning']){
    const flow=new RevealFlow();flow.reset(element);const formation=element==='fire'||element==='water'?1.2:.8;
    assert.equal(flow.formationDuration,formation,'existing '+element+' duration is unchanged');
    gather(flow);advance(flow,flow.gatherDuration+formation);assert.equal(flow.state,'REVEAL');close(flow.materialFrame.time,formation,'normal material clock');
  }
  const preview=new RevealFlow();preview.reset(null);gather(preview);advance(preview,2.1+D+1.8+.8);
  assert.equal(preview.state,'DONE');close(preview.materialFrame.time,D+2.6,'non-held preview can still finish');
}finally{Math.random=random;}
console.log('PASS muggle flow: approved orb after gathering, no early result, shared pause/remainder clock, retry/cancel, held outcome and unchanged attribute timing.');

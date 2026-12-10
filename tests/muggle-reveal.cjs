'use strict';
const assert=require('node:assert/strict');
require('../js/mana-orb-renderer.js');require('../js/muggle-reveal.js');
const D=MuggleReveal.duration,S=MuggleReveal.sample;
assert.equal(D,ManaOrbRenderer.duration);
for(const t of [NaN,-1,0,.2,.7333333,1.3,4.1533333,4.2733333,D,100]){
 const s=S(t);for(const v of Object.values(s))if(typeof v==='number')assert.ok(Number.isFinite(v));
 assert.deepEqual(S(t),s);
}
assert.ok(Math.abs(S(.2).sceneTime-.6)<1e-9);
assert.equal(S(2.2/3).formation,1);
const burst=D-ManaOrbRenderer.sample(D).burstAge;
assert.ok(S(burst+.12).radius>4*S(burst).radius);
assert.equal(S(D).complete,true);assert.equal(S(D).opacity,0);assert.equal(S(100).phase,'未顯現屬性');
const q={x:80,y:90},target={x:195,y:422};
for(const kind of ['mist','dot','star'])for(const time of [0,.2,1.3,4.3,D,100]){
 assert.deepEqual(MuggleReveal.point(q,kind,390,844,target,time),{x:80,y:90,scale:1,alpha:0},kind+' stays hidden through the result');
}
assert.equal(MuggleReveal.draw(null,{width:390,height:844,elapsed:1}),false);
console.log('PASS formal orb: approved shared duration, 3x opening, impulsive dust burst, finite deterministic clock, clean held endpoint and portal recovery.');

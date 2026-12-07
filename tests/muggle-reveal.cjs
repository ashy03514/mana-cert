'use strict';
const assert=require('node:assert/strict');
const {createCanvas}=require(process.env.MANA_CANVAS_MODULE||'C:/Users/ashy0/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
require('../js/muggle-reveal.js');
const effect=MuggleReveal,close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8);
function render(time,width=390,height=844){
  const canvas=createCanvas(width,height),ctx=canvas.getContext('2d');
  effect.draw(ctx,{width,height,elapsed:time,createCanvas});
  return {canvas,pixels:ctx.getImageData(0,0,width,height).data};
}
const total=pixels=>{let sum=0;for(let i=3;i<pixels.length;i+=4)sum+=pixels[i];return sum;};
const original=Math.random;Math.random=()=>{throw Error('presentation cannot consume outcome randomness');};
try{
  assert.equal(effect.duration,2.6);
  assert.equal(effect.sample(1.15).phase,'共鳴探尋');
  assert.equal(effect.sample(1.15).release,0,'hold before losing attraction');
  assert.equal(effect.sample(2.6).complete,true);
  assert.equal(effect.sample(2.6).recovery,1);
  for(const t of [NaN,Infinity,-Infinity,-1,0,.1,.65,1.15,1.7,2.2,2.6,100]){
    const s=effect.sample(t);for(const v of Object.values(s))if(typeof v==='number')assert.ok(Number.isFinite(v));
    assert.deepEqual(effect.sample(t),s);
  }
  for(const [w,h] of [[390,844],[844,390],[256,256]]){
    const mesh=effect.geometry(1.15,w,h),image=render(1.15,w,h);
    assert.equal(mesh.length,7);
    const span=Math.max(...mesh.map(p=>p.bounds.right))-Math.min(...mesh.map(p=>p.bounds.left));
    assert.ok(span/Math.min(w,h)>.45&&span/Math.min(w,h)<.65,'assembly occupies about half the short viewport side');
    assert.ok(mesh.some(p=>p.depth<0)&&mesh.some(p=>p.depth>0),'pieces occupy both front and rear depths');
    assert.ok(new Set(mesh.map(p=>p.faces.find(f=>f.kind==='face')?.points.length)).size>1,'broken silhouettes are unequal');
    assert.ok(total(image.pixels)>20000,'glass is visible on a clear layer');
    for(const p of mesh){
      assert.ok(p.bounds.left>=0&&p.bounds.right<=w&&p.bounds.top>=0&&p.bounds.bottom<=h,'assembled glass fits viewport');
      assert.ok(p.faces.some(f=>f.kind==='bevel'),'thickness has a real projected face');
      for(const f of p.faces){
        close(Math.hypot(...f.normal),1);
        for(const q of f.points)assert.ok(Object.values(q).every(Number.isFinite));
      }
    }
    assert.deepEqual(render(1.15,w,h).pixels,image.pixels,'pause and replay reproduce exact pixels');
    for(let i=0;i<image.pixels.length;i+=4)if(image.pixels[i+3]>20){
      assert.ok(Math.abs(image.pixels[i]-image.pixels[i+1])<=1&&Math.abs(image.pixels[i+1]-image.pixels[i+2])<=1,'reflections have no elemental tint');
    }
    assert.equal(total(render(0,w,h).pixels),0);
    assert.equal(total(render(2.6,w,h).pixels),0,'no effect remains when result begins');
    assert.equal(total(render(100,w,h).pixels),0,'held result cannot restart shards');
    const arrived=mesh,release=effect.geometry(2.05,w,h);
    assert.ok(release.some(p=>p.blur>1)&&release.some(p=>p.blur<.3),'near glass defocuses while distant glass retains tiny reflections');
    const meanY=parts=>parts.reduce((n,p)=>n+p.centre.y,0)/parts.length;
    assert.ok(meanY(release)>meanY(arrived)+Math.min(w,h)*.035,'loss of attraction produces downward motion');
  }
  const q={x:70,y:200,seed:17},target={x:195,y:422};
  const start=effect.point(q,'mist',390,844,target,0);
  assert.equal(start.x,195);assert.equal(start.y,422);assert.equal(start.alpha,0);
  assert.deepEqual(effect.point(q,'mist',390,844,target,2.6),{x:70,y:200,scale:1,alpha:1});
  for(const kind of ['mist','dot','star'])for(const t of [0,.2,.65,1.15,1.7,2.6,100]){
    const p=effect.point(q,kind,390,844,target,t);assert.ok(Object.values(p).every(Number.isFinite));
    assert.ok(p.alpha>=0&&p.alpha<=1&&p.scale>=.15&&p.scale<=1);
  }
  const canvas=createCanvas(100,100),ctx=canvas.getContext('2d');
  ctx.globalAlpha=.4;ctx.globalCompositeOperation='xor';ctx.lineWidth=7;ctx.filter='blur(1px)';
  effect.draw(ctx,{width:100,height:100,elapsed:.7,createCanvas});
  assert.ok(Math.abs(ctx.globalAlpha-.4)<.01);assert.equal(ctx.globalCompositeOperation,'xor');assert.equal(ctx.lineWidth,7);assert.equal(ctx.filter,'blur(1px)');
  for(const size of [0,-1,NaN,Infinity])assert.equal(effect.draw(ctx,{width:size,height:100,elapsed:.5}),false);
}finally{Math.random=original;}
console.log('PASS muggle reveal: projected glass, unequal silhouettes, near/far depth, assembly pause, downward release, deterministic rendering, clean endpoint and restored canvas state.');

'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createCanvas}=require(process.env.MANA_CANVAS_MODULE||'C:/Users/ashy0/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
require('../js/muggle-reveal.js');
const effect=MuggleReveal;
function render(time,width=390,height=844){
  const canvas=createCanvas(width,height),ctx=canvas.getContext('2d');
  effect.draw(ctx,{width,height,elapsed:time,target:{x:width/2,y:height/2}});
  return {canvas,pixels:ctx.getImageData(0,0,width,height).data};
}
const alpha=(pixels,width,x,y)=>pixels[(y*width+x)*4+3];
const total=pixels=>{let sum=0;for(let i=3;i<pixels.length;i+=4)sum+=pixels[i];return sum;};
const original=Math.random;Math.random=()=>{throw Error('presentation cannot consume outcome randomness');};
try{
  assert.equal(effect.duration,1.8);
  assert.equal(effect.sample(.45).pulse,1);assert.equal(effect.sample(.85).pulse,1);
  assert.equal(effect.sample(.65).pulse,0,'the two responses have a clear quiet interval');
  assert.equal(effect.sample(1.8).complete,true);assert.equal(effect.sample(1.8).recovery,1);
  for(const t of [NaN,Infinity,-Infinity,-1,0,.1,.45,.85,1.2,1.6,1.8,100]){
    const s=effect.sample(t);for(const v of Object.values(s))if(typeof v==='number')assert.ok(Number.isFinite(v));
    assert.deepEqual(effect.sample(t),s,'sample is deterministic');
  }
  for(const [w,h] of [[390,844],[844,390],[256,256]]){
    const image=render(.45,w,h),cx=Math.floor(w/2),cy=Math.floor(h/2),radius=Math.min(w,h)*.105*1.045;
    assert.ok(total(image.pixels)>2000,'the narrow glass outline is visible');
    for(let y=cy-6;y<=cy+6;y++)for(let x=cx-6;x<=cx+6;x++)assert.equal(alpha(image.pixels,w,x,y),0,'the core remains hollow');
    let rim=0;for(let y=cy-Math.ceil(radius)-3;y<=cy+Math.ceil(radius)+3;y++)for(let x=cx-Math.ceil(radius)-3;x<=cx+Math.ceil(radius)+3;x++)rim=Math.max(rim,alpha(image.pixels,w,x,y));
    assert.ok(rim>70,'the silver rim and reflection separate from the empty centre');
    assert.deepEqual(render(.45,w,h).pixels,image.pixels,'replay and pause reproduce exact pixels');
    for(let i=0;i<image.pixels.length;i+=4)if(image.pixels[i+3])assert.ok(image.pixels[i]===image.pixels[i+1]&&image.pixels[i+1]===image.pixels[i+2],'silver light has no elemental colour');
    assert.equal(total(render(0,w,h).pixels),0,'entry is continuous with the collapsed portal');
    assert.equal(total(render(1.8,w,h).pixels),0,'the result space is clean at the endpoint');
    assert.equal(total(render(100,w,h).pixels),0,'the held result cannot restart the effect');
  }
  const dust=render(1.25),last=render(1.6);
  assert.ok(total(dust.pixels)>1000,'dissolving dust is visible');
  assert.ok(alpha(last.pixels,390,195,422)>50,'a final small central light remains briefly');
  assert.equal(alpha(dust.pixels,390,195,422),0,'dust comes from the hollow rim');
  const q={x:70,y:200,seed:17},target={x:195,y:422};
  assert.deepEqual(effect.point(q,'mist',390,844,target,0),{x:195,y:422,scale:.15,alpha:0});
  assert.deepEqual(effect.point(q,'mist',390,844,target,1.8),{x:70,y:200,scale:1,alpha:1});
  for(const kind of ['mist','particle'])for(const t of [0,.2,.45,.85,1.2,1.8,100]){
    const p=effect.point(q,kind,390,844,target,t);assert.ok(Object.values(p).every(Number.isFinite));
    assert.ok(p.alpha>=0&&p.alpha<=1&&p.scale>=.15&&p.scale<=1);
  }
  const canvas=createCanvas(100,100),ctx=canvas.getContext('2d');ctx.globalAlpha=.4;ctx.globalCompositeOperation='xor';ctx.lineWidth=7;
  effect.draw(ctx,{width:100,height:100,elapsed:.7});
  assert.ok(Math.abs(ctx.globalAlpha-.4)<.01);assert.equal(ctx.globalCompositeOperation,'xor');assert.equal(ctx.lineWidth,7);
  for(const size of [0,-1,NaN,Infinity])assert.equal(effect.draw(ctx,{width:size,height:100,elapsed:.5}),false);
}finally{Math.random=original;}
if(process.argv.includes('--preview')){
  const times=[.25,.45,.85,1.25,1.6],labels=['透明核心','第一次脈動','第二次脈動','銀白光塵','最後微光'];
  const canvas=createCanvas(1500,370),ctx=canvas.getContext('2d');ctx.fillStyle='#080915';ctx.fillRect(0,0,1500,370);
  ctx.font='20px Microsoft JhengHei';ctx.textAlign='center';ctx.fillStyle='#dce0e8';
  times.forEach((time,i)=>{
    effect.draw(ctx,{width:390,height:390,target:{x:150+i*300,y:165},elapsed:time});
    ctx.fillStyle='#dce0e8';ctx.fillText(labels[i],150+i*300,320);
  });
  const file=path.resolve(__dirname,'../artifacts/muggle-reveal-stages.png');fs.writeFileSync(file,canvas.toBuffer('image/png'));console.log(file);
}
console.log('PASS muggle reveal: hollow glass, two pulses, deterministic dust, last light, clean endpoint, canvas state, responsive layout and portal recovery.');

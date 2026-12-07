'use strict';
const assert=require('node:assert/strict');
const {createCanvas}=require(process.env.MANA_CANVAS_MODULE||
  'C:/Users/ashy0/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
require('../js/muggle-reveal.js');

// Coloured stripes make actual background displacement distinguishable from
// white reflection or brightness changes. This is a material probe, not artwork.
function background(ctx,width,height,invert=false){
  ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
  ctx.fillStyle='#05070c';ctx.fillRect(0,0,width,height);
  const stripe=Math.max(5,Math.round(Math.min(width,height)/48));
  for(let x=0;x<width;x+=stripe){
    ctx.fillStyle=(((x/stripe)|0)%2===0)!==invert?'#d82032':'#2434d8';
    ctx.fillRect(x,0,stripe,height);
  }
}
const read=ctx=>ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height).data;
function difference(a,b){let changed=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>18)changed++;return changed;}
function displaced(a,b){
  let moved=0;
  for(let i=0;i<a.length;i+=4){const oldHue=a[i]-a[i+2],newHue=b[i]-b[i+2];
    if(oldHue*newHue<0&&Math.abs(newHue)>24)moved++;
  }
  return moved;
}
let allocations=0;
const factory=()=>{allocations++;return createCanvas(1,1);};
for(const [width,height] of [[390,844],[844,390]]){
  const canvas=createCanvas(width,height),ctx=canvas.getContext('2d');
  const opts={width,height,target:{x:width/2,y:height/2},elapsed:1.12,createCanvas:factory};
  background(ctx,width,height);const base=read(ctx);
  assert.equal(MuggleReveal.draw(ctx,opts),true);const result=read(ctx);
  const moved=displaced(base,result),changed=difference(base,result);
  assert.ok(moved>40,`glass must displace actual background colour, not merely add white highlights (${moved} shifted pixels)`);
  assert.ok(changed>200,`projected glass has a visible material footprint (${changed} changed pixels)`);
  for(const [x,y] of [[2,2],[width-3,2],[2,height-3],[width-3,height-3]]){
    const p=(y*width+x)*4;
    assert.deepEqual(result.slice(p,p+4),base.slice(p,p+4),'material leaves distant background untouched');
  }
  const afterFirstFrame=allocations;
  background(ctx,width,height);MuggleReveal.draw(ctx,opts);
  assert.deepEqual(read(ctx),result,'repainting the same backdrop and clock reproduces the frame exactly');
  background(ctx,width,height,true);const reversed=read(ctx);MuggleReveal.draw(ctx,opts);const reversedResult=read(ctx);
  assert.ok(displaced(reversed,reversedResult)>40,'reused offscreen surfaces sample the current backdrop');
  assert.ok(difference(result,reversedResult)>width*height*.8,'background updates are not trapped in a stale snapshot');
  for(const elapsed of [.2,.5,.8,1.1,1.4,1.7,2,2.3,2.55]){
    background(ctx,width,height);MuggleReveal.draw(ctx,{...opts,elapsed});
  }
  assert.equal(allocations,afterFirstFrame,'a running animation reuses its offscreen surfaces');
  for(const elapsed of [0,MuggleReveal.duration,MuggleReveal.duration+100]){
    background(ctx,width,height);const before=read(ctx);MuggleReveal.draw(ctx,{...opts,elapsed});
    assert.deepEqual(read(ctx),before,'entry and completed effect do not leave glass over the result');
  }
  console.log(`PASS ${width}x${height} glass: ${moved} displaced background pixels, ${changed} material pixels, current-frame sampling and bounded reusable surfaces.`);
}

// The app renders in CSS coordinates on a higher-resolution backing store.
// Compare the same smooth, asymmetric scene at DPR 1 and DPR 2; this detects
// source crops accidentally using CSS pixels as backing-store coordinates.
function gradientFrame(dpr){
  const width=390,height=844,canvas=createCanvas(width*dpr,height*dpr),ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);
  const horizontal=ctx.createLinearGradient(0,0,width,height*.2);
  horizontal.addColorStop(0,'#123c91');horizontal.addColorStop(.46,'#a44b2c');horizontal.addColorStop(1,'#1a843d');
  ctx.fillStyle=horizontal;ctx.fillRect(0,0,width,height);
  const vertical=ctx.createLinearGradient(0,0,0,height);
  vertical.addColorStop(0,'rgba(255,255,255,.8)');vertical.addColorStop(.4,'rgba(255,255,255,0)');vertical.addColorStop(1,'rgba(0,0,0,.8)');
  ctx.fillStyle=vertical;ctx.fillRect(0,0,width,height);
  MuggleReveal.draw(ctx,{width,height,target:{x:width/2,y:height/2},elapsed:1.12,createCanvas:factory});
  const reduced=createCanvas(width,height);reduced.getContext('2d').drawImage(canvas,0,0,width,height);
  return read(reduced.getContext('2d'));
}
const normal=gradientFrame(1),retina=gradientFrame(2);let error=0,count=0;
for(let y=250;y<594;y++)for(let x=40;x<350;x++){
  const p=(y*390+x)*4;
  error+=Math.abs(normal[p]-retina[p])+Math.abs(normal[p+1]-retina[p+1])+Math.abs(normal[p+2]-retina[p+2]);count+=3;
}
assert.ok(error/count<5,`DPR 2 refraction samples the same backdrop region (${(error/count).toFixed(3)} mean channel error)`);
console.log(`PASS DPR 2 glass sampling: ${(error/count).toFixed(3)} mean channel error against DPR 1.`);

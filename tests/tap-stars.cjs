'use strict';
const assert=require('node:assert/strict');
const {createCanvas}=require(process.env.MANA_CANVAS_MODULE||
  'C:/Users/ashy0/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
require('../js/effect-settings.js');
require('../js/tap-stars.js');
const make=settings=>{const stars=new TapStars(()=>createCanvas(1,1),settings);stars.resize(390,844);return stars;};
const field=make({starEnabled:false});
const random=Math.random;
Math.random=()=>{throw Error('contact stars must not consume certification randomness');};
try {
  assert.equal(field.add(NaN,2),false);assert.equal(field.add(2,Infinity),false);
  assert.equal(field.stars.length,0);
  field.add(80,150);field.add(280,150);field.add(180,350);
  assert.equal(field.stars.length,3);assert.equal(field.linkCount,3);
  assert.deepEqual(field.stars.map(s=>[s.x,s.y]),[[80,150],[280,150],[180,350]],
    'each tap remains at its contact position');
  for(let i=0;i<1200;i++)field.step(.05);
  assert.equal(field.stars.length,3,'contact stars persist throughout mixed interaction');
  assert.deepEqual(field.stars.map(s=>[s.x,s.y]),[[80,150],[280,150],[180,350]]);
  const canvas=createCanvas(390,844),ctx=canvas.getContext('2d');
  ctx.globalAlpha=.57;ctx.globalCompositeOperation='xor';
  field.draw(ctx);
  assert.ok(Math.abs(ctx.globalAlpha-.57)<.01);
  assert.equal(ctx.globalCompositeOperation,'xor','render restores the caller composite');
  const alpha=(x,y)=>ctx.getImageData(x,y,1,1).data[3];
  assert.ok(alpha(80,150)>180,'tap star core is visible even with ambient stars disabled');
  assert.ok(alpha(180,150)>5,'the first pair has a visible connection');
  assert.ok(alpha(130,250)>5,'the first and third stars connect');
  assert.ok(alpha(230,250)>5,'the second and third stars connect');
  assert.ok(alpha(10,700)===0,'the field leaves unrelated canvas regions clear');
  const painted=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  for(let i=0;i<painted.length;i+=4)if(painted[i+3]){
    assert.equal(painted[i],painted[i+1],'stars and links contain no coloured fringe');
    assert.equal(painted[i+1],painted[i+2],'stars and links remain monochrome');
  }
  assert.equal(field.linksDirty,false,'connection geometry is cached between frames');
  const snapshot=field.captureParticles();
  assert.equal(snapshot.length,12,'three stars and nine connection samples feed the gather');
  assert.deepEqual(snapshot.slice(0,3).map(s=>[s.x,s.y]),[[80,150],[280,150],[180,350]]);
  field.resize(780,1688);
  assert.deepEqual(field.stars.map(s=>[s.x,s.y]),[[160,300],[560,300],[360,700]],
    'rotation/resizing scales the whole constellation');
  assert.deepEqual(snapshot.slice(0,3).map(s=>[s.x,s.y]),[[80,150],[280,150],[180,350]],
    'capture contains independent source particles');
  field.resize(NaN,1);assert.equal(field.width,780);
  field.reset();assert.equal(field.stars.length,0);assert.equal(field.linkCount,0);
  assert.deepEqual(field.captureParticles(),[]);
  assert.equal(field.time,0);
  field.resize(2000,2000);
  for(let i=0;i<1024;i++)field.add(20+(i%32)*50,20+Math.floor(i/32)*50);
  assert.equal(field.stars.length,256,'extreme continuous tapping stays bounded');
  assert.equal(field.linkCount,256*255/2,'all retained stars remain interconnected');
  assert.equal(field.stars.at(-1).x,1570,'latest distant taps always receive a star');
  assert.equal(field.captureParticles().length,512,'gather capture has a fixed source budget');
  field.resize(10000,8000);assert.ok(field.links.width<=2048&&field.links.height<=2048);
  field.draw(ctx);
  field.reset();field.configure({starPalette:['#ff0000']});field.add(100,100);
  field.add(150,100);
  assert.ok(field.stars.every(star=>star.color==='#ffffff'),
    'tap feedback stays white even when ambient sparkle colours are configured');
  assert.ok(field.captureParticles().every(particle=>particle.color==='#ffffff'),
    'white stars and their links retain monochrome sources when gathering');

  const merged=make(),left=merged.add(100,200),right=merged.add(151,200);
  assert.equal(merged.add(130,200),right,'overlapping merge radii choose the nearest existing star');
  assert.equal(left.charge,1);assert.equal(right.charge,2);assert.equal(merged.stars.length,2);
  assert.deepEqual([right.x,right.y],[151,200],'merged stars stay at the original contact anchor');
  const mergeCanvas=createCanvas(390,844);merged.draw(mergeCanvas.getContext('2d'));
  assert.equal(merged.linksDirty,false);
  merged.step(.05);const beforeHit=merged.time;
  assert.equal(merged.add(150,202),right);assert.equal(right.hitAt,beforeHit);
  assert.equal(merged.linksDirty,false,'growing an anchored star preserves cached connection geometry');
  assert.equal(merged.linkCount,1,'merged taps do not create duplicate links');
  const boundary=make(),anchor=boundary.add(100,100);
  assert.equal(boundary.add(132,100),anchor,'the merge radius includes its boundary');
  assert.notEqual(boundary.add(133,100),anchor,'nearby but separate contacts outside the radius remain independent');
  const charged=make(),source=charged.add(195,320);
  for(let n=0;n<40;n++)assert.equal(charged.add(195,320),source);
  assert.equal(charged.stars.length,1);assert.equal(source.charge,charged.maxCharge);
  assert.equal(charged.maxCharge,8,'eight local taps fill a star');
  assert.equal(charged.linkCount,0);assert.equal(charged.add(195+charged.mergeRadius+1,320).charge,1,
    'large charged stars never expand their interaction radius');
  const energyCapture=charged.captureParticles();
  assert.ok(energyCapture.length>20,'a charged star supplies a radial energy cloud for gathering');
  assert.deepEqual(energyCapture.slice(0,2).map(p=>[p.x,p.y]),charged.stars.map(s=>[s.x,s.y]));
  assert.ok(energyCapture.every(p=>p.color==='#ffffff'&&p.x>=0&&p.x<=390&&p.y>=0&&p.y<=844));
  const crowded=make();crowded.resize(1000,1000);
  for(let i=0;i<256;i++)for(let charge=0;charge<8;charge++)crowded.add(20+(i%16)*50,20+Math.floor(i/16)*50);
  assert.equal(crowded.stars.length,256);assert.equal(crowded.captureParticles().length,512,
    'many fully charged stars still respect the global capture budget');

  function isolated(size,charge=1){
    const stars=make({starSize:size,starPalette:['#ff0000','#00ff00']});
    for(let i=0;i<charge;i++)stars.add(195,320);
    for(let i=0;i<20;i++)stars.step(.05);
    const image=createCanvas(390,844),g=image.getContext('2d');stars.draw(g);
    return g.getImageData(0,0,390,844).data;
  }
  const large=isolated(200),small=isolated(50);
  const opacity=(pixels,x,y)=>pixels[(y*390+x)*4+3];
  assert.ok(opacity(large,195,320)>180,'the optical core stays bright');
  for(const [x,y] of [[207,320],[183,320],[195,332],[195,308]])
    assert.ok(opacity(large,x,y)>opacity(large,207,332)+10,
      'four extended light rays remain distinguishable from the diagonal halo');
  const feather=new Set();
  for(let x=196;x<235;x++){
    const a=opacity(large,x,320);if(a>0&&a<200)feather.add(a);
  }
  assert.ok(feather.size>=6,'the ray fades through multiple translucent levels instead of ending as a solid polygon');
  const extent=pixels=>{
    let lo=390,hi=-1;
    for(let x=0;x<390;x++)if(opacity(pixels,x,320)>8){lo=Math.min(lo,x);hi=Math.max(hi,x);}
    return hi-lo+1;
  };
  assert.ok(extent(large)>extent(small)*2.8,'the existing star size setting still changes optical extent');
  let previousExtent=0;
  for(const charge of [1,2,4,6,8]){
    const pixels=isolated(100,charge),width=extent(pixels);
    assert.ok(width>previousExtent,'each accumulated level increases the visible light footprint');previousExtent=width;
    for(let i=0;i<pixels.length;i+=4)if(pixels[i+3])assert.ok(pixels[i]===pixels[i+1]&&pixels[i+1]===pixels[i+2],
      'charged rays and glints stay monochrome');
  }
  const full=isolated(100,8),base=isolated(100,1);
  for(const [dx,dy] of [[56,0],[-56,0],[0,56],[0,-56],[40,40],[-40,40],[40,-40],[-40,-40]]){
    assert.ok(opacity(full,195+dx,320+dy)>15,'eight charged directions have visible extended light');
    assert.equal(opacity(base,195+dx,320+dy),0,'distant charged rays are absent from the original single-tap star');
  }
  for(let n=1;n<=100;n++)charged._sprite(n);
  assert.equal(charged.sprites.size,charged.maxCharge,'sprite caching is bounded by eight charge levels');
  charged.reset();assert.equal(charged.stars.length,0);assert.equal(charged.sequence,0);
  assert.equal(charged.add(195,320).charge,1,'reset clears accumulated charge');
} finally {Math.random=random;}
console.log('PASS tap stars: nearest anchored merging, bounded charge/gather/cache, growing eight-ray flares, monochrome pixels, size control, persistent contacts, links, canvas state, resize and reset.');

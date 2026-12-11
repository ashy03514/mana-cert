'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.resolve(__dirname,'../js/rank-lettering.js'),'utf8');
const ranks=['E','D','C','B','A','S','SS'];
const perspective=600;
const close=(a,b,label)=>assert.ok(Math.abs(a-b)<1e-7,`${label}: ${a} vs ${b}`);
function element(tag='span'){
  const node={tag,dataset:{},children:[],attributes:{},className:'',textContent:'',
    style:{setProperty(name,value){this[name]=String(value);},removeProperty(name){delete this[name];}},
    setAttribute(name,value){this.attributes[name]=String(value);},
    append(...children){this.children.push(...children);},
    replaceChildren(...children){this.children=children;}
  };
  node.classList={add(...names){node.className=[...new Set([...node.className.split(' ').filter(Boolean),...names])].join(' ');}};
  return node;
}
function load(reduced=false){
  const media={matches:reduced};
  const context=vm.createContext({document:{createElement:element,createElementNS:(_,tag)=>element(tag)},matchMedia:()=>media});
  vm.runInContext(source,context);
  return {R:context.RankLettering,media};
}
function lettering(host){
  const text=host.children.find(child=>child.className==='rankText');
  assert.ok(text,'rank lettering exists');
  const transform=text.style.transform||'none';
  if(transform==='none')return {z:0,scaleX:1,scaleY:1};
  const match=transform.match(/^perspective\(\s*([\d.e+-]+)px\)\s+translateZ\(\s*([\d.e+-]+)px\)\s+scale\(\s*([\d.e+-]+)(?:\s*,\s*([\d.e+-]+))?\s*\)$/);
  assert.ok(match,'lettering approaches along Z without translating X or Y: '+transform);
  close(Number(match[1]),perspective,'stable confirmation perspective');
  return {z:Number(match[2]),scaleX:Number(match[3]),scaleY:Number(match[4]??match[3])};
}
function scale(host){const frame=lettering(host);return [frame.scaleX,frame.scaleY];}
function waves(host){
  const layer=host.children.find(child=>child.className==='rankShockwaves');
  assert.ok(layer,'rank shockwaves have their own layer');
  assert.equal(layer.attributes['aria-hidden'],'true','decorative waves are hidden from assistive technology');
  assert.equal(host.children.indexOf(layer),1,'wave layer sits between the text and stars');
  return layer.children.map(wave=>{
    assert.equal(wave.className,'rankShockwave');
    assert.ok(Number.isFinite(Number(wave.style.opacity)),'wave opacity is initialized');
    const filter=wave.style.filter.match(/^blur\(([\d.e+-]+)px\)$/);
    assert.ok(filter,'Gaussian blur is applied to the whole wave');
    const opacity=Number(wave.style.opacity),blur=Number(filter[1]);
    assert.ok(Number.isFinite(blur)&&blur>=0,'wave blur is finite');
    if(opacity>0)assert.ok(blur>0,'visible wave has a softened core');
    return {opacity,blur,transform:wave.style.transform};
  });
}
function quietWaves(host,label){for(const wave of waves(host)){close(wave.opacity,0,label+' wave is cleared');close(wave.blur,0,label+' wave blur is cleared');}}
function neutral(host,label){const frame=lettering(host);close(frame.scaleX,1,label+' scale x');close(frame.scaleY,1,label+' scale y');close(frame.z,0,label+' depth');quietWaves(host,label);}
const {R}=load();
const oldStrengths=[.06,.085,.115,.15,.195,.245,.30],waveCounts=[1,1,1,1,1,2,3],peaks=[];
let previousPeak=1;
for(const [level,rank] of ranks.entries()){
  let peak=1,min=1;
  for(let step=0;step<=100;step++){
    const frame=R.heartbeat(rank,step/100);
    assert.ok(Number.isFinite(frame.scaleX)&&Number.isFinite(frame.scaleY),'finite scale');
    assert.equal(typeof frame.active,'boolean');
    assert.ok(frame.scaleX>0&&frame.scaleY>0,'pulse never flips lettering');
    peak=Math.max(peak,frame.scaleX,frame.scaleY);min=Math.min(min,frame.scaleX,frame.scaleY);
  }
  assert.ok(min<1,'a heartbeat compresses before expanding');
  assert.ok(peak>previousPeak,rank+' heartbeat is stronger than the previous rank');previousPeak=peak;
  assert.ok(peak-1>=oldStrengths[level]*1.9,rank+' has a substantially larger beat than the previous subtle effect');
  peaks.push(peak);
  const crest=R.heartbeat(rank,.135);
  assert.ok(crest.scaleY>R.heartbeat(rank,.12).scaleY&&crest.scaleY>R.heartbeat(rank,.15).scaleY,'one main heartbeat crest');
  const settled=R.heartbeat(rank,.56);close(settled.scaleX,1,'letter settles x');close(settled.scaleY,1,'letter settles y');assert.equal(settled.active,false);
  for(const age of [-1,2,100,NaN,Infinity]){
    const frame=R.heartbeat(rank,age);close(frame.scaleX,1,'inactive x');close(frame.scaleY,1,'inactive y');
    for(const wave of R.shockwaves(rank,age)){close(wave.opacity,0,'inactive wave');close(wave.blur,0,'inactive wave blur');}
  }
  assert.equal(R.shockwaves(rank,.3).length,waveCounts[level],rank+' wave count');
  for(let i=0;i<waveCounts[level];i++){
    const start=.09+i*.07,duration=.42+i*.06+.02*level;
    const before=R.shockwaves(rank,start-.001)[i];close(before.opacity,0,'wave waits for its own launch');
    const early=R.shockwaves(rank,start+duration*.1)[i],mid=R.shockwaves(rank,start+duration*.45)[i],late=R.shockwaves(rank,start+duration*.9)[i];
    for(const wave of [early,mid,late]){
      assert.ok(Number.isFinite(wave.scale)&&wave.scale>0,'wave scale is finite and positive');
      assert.ok(Number.isFinite(wave.width)&&wave.width>0,'wave stroke stays visible');
      assert.ok(Number.isFinite(wave.blur)&&wave.blur>0,'Gaussian blur softens the entire active wave');
      assert.ok(wave.opacity>=0&&wave.opacity<=1,'wave opacity stays bounded');
    }
    assert.ok(early.opacity>0&&mid.opacity>0,'launched wave is visible');
    assert.ok(early.scale<mid.scale&&mid.scale<late.scale,'wave expands away from the center');
    assert.ok(late.blur*late.scale>=early.blur*early.scale,'wave expansion preserves a soft band instead of sharpening its core');
    assert.ok(late.opacity<mid.opacity,'wave fades while traveling outwards');
    close(R.shockwaves(rank,start+duration+.01)[i].opacity,0,'wave disappears after its lifetime');
  }
}
assert.ok(peaks[5]>=1.5&&peaks[6]>=1.7,'S and SS have unmistakably large impacts');
assert.ok(peaks[5]-1>(peaks[4]-1)*1.3&&peaks[6]-1>(peaks[5]-1)*1.25,'S and SS each strengthen the impact noticeably');
for(const rank of ['—','MUNDLE','',null]){
  const frame=R.heartbeat(rank,.13);close(frame.scaleX,1,'non-rank x');close(frame.scaleY,1,'non-rank y');assert.equal(frame.active,false);
  assert.equal(R.shockwaves(rank,.3).length,0,'non-rank has no shockwaves');
  const approach=R.confirmation(rank,.34);close(approach.z,0,'non-rank cannot advance');assert.equal(approach.active,false);
}

const previousDepths=[100,130,165,200,235,270,300];
let previousDepth=0;
for(const rank of ranks){
  const nearest=R.confirmation(rank,.18),out=R.confirmation(rank,.13),back=R.confirmation(rank,.48);
  assert.ok(nearest.active&&nearest.z>out.z&&nearest.z>back.z,'confirmation approaches a single nearest point and recedes');
  assert.ok(out.z>0&&back.z>0,'confirmation moves toward the user along positive Z');
  assert.ok(nearest.z>previousDepth,rank+' confirmation comes closer than the previous rank');previousDepth=nearest.z;
  assert.ok(R.confirmation(rank,.055).z<0,'confirmation briefly draws back before its only forward impact');
  close(R.confirmation(rank,.7).z,0,'confirmation returns directly to its original depth');
  close(R.maxScale(rank),perspective/(perspective-nearest.z),'exported maximum matches perspective projection');
  assert.ok(R.maxScale(rank)>perspective/(perspective-previousDepths[ranks.indexOf(rank)]),rank+' final impact is larger than the previous version');
  for(const age of [-1,.7,2,NaN,Infinity]){
    const frame=R.confirmation(rank,age);close(frame.z,0,'inactive confirmation depth');assert.equal(frame.active,false);
  }
  let lastDepth=nearest.z;
  for(let step=0;step<=100;step++){
    const frame=R.confirmation(rank,step/100);
    assert.ok(Number.isFinite(frame.z)&&frame.z<perspective,'confirmation never crosses the perspective camera');
    assert.ok(frame.z>=-nearest.z*.1,'anticipation stays small relative to the forward impact');
    assert.ok(Number.isFinite(perspective/(perspective-frame.z)),'confirmation has a finite projected size');
    if(step>=18){assert.ok(frame.z>=0&&frame.z<=lastDepth+1e-7,'peak retreats monotonically without a second rebound');lastDepth=frame.z;}
  }
}
assert.ok(R.maxScale('S')>1.9&&R.maxScale('SS')>2.1,'S and SS final impacts are substantially larger');

const host=element('div');host.style.transform='translate(-50%,-82%)';
R.apply(host,'—',0);neutral(host,'placeholder');
R.apply(host,'E',1);R.apply(host,'E',1.13);
assert.ok(scale(host).some(value=>value>1),'first valid rank beats');
assert.ok(waves(host).some(wave=>wave.opacity>0),'first valid rank launches a center shockwave');
const text=host.children[0],paused=JSON.stringify(scale(host)),pausedWaves=JSON.stringify(waves(host));
R.apply(host,'E',1.13);assert.equal(JSON.stringify(scale(host)),paused,'a paused reveal clock freezes the same pulse');
assert.equal(JSON.stringify(waves(host)),pausedWaves,'a paused reveal clock freezes the same shockwave');
assert.equal(host.children[0],text,'same-rank frames reuse the lettering');
R.apply(host,'E',2);neutral(host,'finished beat');
R.apply(host,'E',20);neutral(host,'held result never repeats');
assert.equal(host.style.transform,'translate(-50%,-82%)','heartbeat preserves host positioning');

R.apply(host,'D',21);R.apply(host,'D',21.13);
assert.ok(scale(host).some(value=>value>1),'a promotion starts a new beat');
R.apply(host,'SS',21.2);R.apply(host,'SS',21.33);
assert.ok(scale(host).some(value=>value>1),'skipped ranks still pulse once for the displayed destination');
R.apply(host,'SS',21.8);close(scale(host)[1],1,'letter settles before the outer shockwaves finish');
assert.ok(waves(host).some(wave=>wave.opacity>0),'SS outer waves survive the text settling');
R.apply(host,'SS',22.2);neutral(host,'highest-rank beat and shockwaves settle');
R.apply(host,'C',23);R.apply(host,'C',23.13);neutral(host,'rank downgrade does not announce a promotion');

R.apply(host,'S',24);R.apply(host,'S',24.13);assert.ok(scale(host).some(value=>value>1));
R.apply(host,'S',.2);R.apply(host,'S',.33);neutral(host,'clock rewind clears the previous pulse');
R.apply(host,'SS',.4);R.apply(host,'SS',.53);assert.ok(scale(host).some(value=>value>1),'later promotion after rewind still works');
R.apply(host,'MUNDLE',.55);neutral(host,'MUNDLE clears an interrupted beat');
R.apply(host,'MUNDLE',8);neutral(host,'MUNDLE is not an elemental rank');
R.apply(host,'—',0);R.apply(host,'E',.3);R.apply(host,'E',.43);assert.ok(scale(host).some(value=>value>1),'a new ritual can beat again after reset');

const rewound=element('div');
R.apply(rewound,'A',10);R.apply(rewound,'A',10.13);
R.apply(rewound,'S',1);R.apply(rewound,'S',1.13);neutral(rewound,'a promotion on a rewound clock does not replay a stale beat');
R.apply(rewound,'SS',2);R.apply(rewound,'SS',2.13);assert.ok(scale(rewound).some(value=>value>1),'fresh promotion after a combined rank/clock reset works');

const reduced=load(true),still=element('div');
for(const [i,rank] of ranks.entries()){
  reduced.R.apply(still,rank,i);reduced.R.apply(still,rank,i+.13);neutral(still,'reduced motion '+rank);
}
const changing=load(),motion=element('div');
changing.R.apply(motion,'A',1);changing.R.apply(motion,'A',1.13);assert.ok(scale(motion).some(value=>value>1));
changing.media.matches=true;changing.R.apply(motion,'A',1.15);neutral(motion,'reduced motion preference clears an in-flight beat');
changing.media.matches=false;changing.R.apply(motion,'A',1.2);neutral(motion,'reenabling motion does not replay the cancelled beat');
changing.R.apply(motion,'A',2);neutral(motion,'cancelled beat stays finished');
changing.R.apply(motion,'S',3);changing.R.apply(motion,'S',3.13);assert.ok(scale(motion).some(value=>value>1),'later promotion responds after reduced motion is disabled');

let previousProjectedSize=1;
for(const rank of ranks){
  const final=element('div');final.style.transform='translate(-50%,-82%)';
  R.apply(final,rank,0);R.apply(final,rank,.34);close(lettering(final).z,0,'reaching the target rank during scanning does not advance');
  R.apply(final,rank,1);neutral(final,'scan holds its rank without confirmation');
  R.apply(final,rank,2,{confirmed:true});R.apply(final,rank,2.13,{confirmed:true});
  close(scale(final)[0],1,'confirmed lettering no longer layers a horizontal heartbeat');close(scale(final)[1],1,'confirmed lettering no longer layers a vertical heartbeat');
  assert.ok(waves(final).some(wave=>wave.opacity>0),'confirmation after a finished promotion restarts its waves');
  R.apply(final,rank,2.18,{confirmed:true});
  const finalFrame=lettering(final);
  assert.ok(finalFrame.z>0,'final completion approaches the user even when rank did not change');
  close(finalFrame.scaleX,1,'confirmation uses depth alone on x');close(finalFrame.scaleY,1,'confirmation uses depth alone on y');
  const projectedSize=finalFrame.scaleY*perspective/(perspective-finalFrame.z);
  assert.ok(projectedSize>previousProjectedSize,rank+' projects more strongly toward the user');previousProjectedSize=projectedSize;
  const snapshot=JSON.stringify({letter:lettering(final),waves:waves(final)});
  R.apply(final,rank,2.18,{confirmed:true});assert.equal(JSON.stringify({letter:lettering(final),waves:waves(final)}),snapshot,'paused confirmation holds the complete effect');
  R.apply(final,rank,2.64,{confirmed:true});
  assert.ok(lettering(final).z>=0&&lettering(final).z<finalFrame.z,'final confirmation retreats without a backward rebound');
  close(lettering(final).scaleX,1,'return does not add horizontal compression');close(lettering(final).scaleY,1,'return does not add vertical compression');
  R.apply(final,rank,3,{confirmed:true});neutral(final,'confirmation returns and settles');
  R.apply(final,rank,30,{confirmed:true});neutral(final,'persistent completion does not replay the effect');
  assert.equal(final.style.transform,'translate(-50%,-82%)','final approach preserves host positioning');
}

const merged=element('div');
R.apply(merged,'A',10);R.apply(merged,'A',10.13);R.apply(merged,'A',10.14,{confirmed:true});R.apply(merged,'A',10.2,{confirmed:true});
const mergedFrame=lettering(merged);
close(mergedFrame.scaleX,1,'confirmation replaces the active lettering heartbeat x');
close(mergedFrame.scaleY,1,'confirmation replaces the active lettering heartbeat y');
close(mergedFrame.z,R.confirmation('A',.06).z,'merged confirmation retains its own anticipation clock');
close(waves(merged)[0].opacity,R.shockwaves('A',.2)[0].opacity,'confirmation preserves the active shockwave clock');
R.apply(merged,'A',10.32,{confirmed:true});close(lettering(merged).z,R.confirmation('A',.18).z,'merged final approach reaches its single nearest point');
R.apply(merged,'A',11,{confirmed:true});neutral(merged,'merged confirmation settles');

function localMaxima(values){return values.reduce((count,value,index)=>count+(index>0&&index<values.length-1&&value>values[index-1]+1e-7&&value>values[index+1]+1e-7?1:0),0);}
for(const rank of ranks){
  for(const activePromotion of [false,true]){
    const scanned=element('div'),widths=[],heights=[],flashes=[];
    const promotionTime=activePromotion?9.87:0;
    R.apply(scanned,rank,promotionTime);
    for(let step=0;step<=100;step++){
      R.apply(scanned,rank,10+step/100,{confirmed:true});
      const frame=lettering(scanned),zoom=perspective/(perspective-frame.z);
      close(frame.scaleX,1,'every confirmed frame suppresses the old x heartbeat');
      close(frame.scaleY,1,'every confirmed frame suppresses the old y heartbeat');
      widths.push(frame.scaleX*zoom);heights.push(frame.scaleY*zoom);
      flashes.push(Number(scanned.children[1].style['--rank-impact']));
    }
    for(const [dimension,values] of [['width',widths],['height',heights],['flash',flashes]]){
      assert.equal(localMaxima(values),1,rank+' confirmed '+dimension+' has exactly one peak, including an overlapping promotion');
      for(let step=19;step<values.length;step++)assert.ok(values[step]<=values[step-1]+1e-7,rank+' '+dimension+' never rises again after its peak');
    }
    close(Math.max(...widths),R.maxScale(rank),'rendered maximum width matches declared final scale');
    close(Math.max(...heights),R.maxScale(rank),'rendered maximum height matches declared final scale');
    close(widths.at(-1),1,'final projected width settles');close(heights.at(-1),1,'final projected height settles');
  }
}

const resetFinal=element('div');
R.apply(resetFinal,'S',10,{confirmed:true});R.apply(resetFinal,'S',10.34,{confirmed:true});assert.ok(lettering(resetFinal).z>0);
R.apply(resetFinal,'S',1,{confirmed:true});R.apply(resetFinal,'S',1.34,{confirmed:true});neutral(resetFinal,'rewind cancels the final approach without replay');
R.apply(resetFinal,'—',0);R.apply(resetFinal,'SS',1,{confirmed:true});R.apply(resetFinal,'SS',1.34,{confirmed:true});assert.ok(lettering(resetFinal).z>0,'a new ritual can confirm again after reset');
R.apply(resetFinal,'MUNDLE',1.4,{confirmed:true});neutral(resetFinal,'MUNDLE clears an interrupted final approach');

const finalMotion=load(),finalHost=element('div');
finalMotion.R.apply(finalHost,'SS',1,{confirmed:true});finalMotion.R.apply(finalHost,'SS',1.34,{confirmed:true});assert.ok(lettering(finalHost).z>0);
finalMotion.media.matches=true;finalMotion.R.apply(finalHost,'SS',1.4,{confirmed:true});neutral(finalHost,'reduced motion clears an active final approach and waves');
finalMotion.media.matches=false;finalMotion.R.apply(finalHost,'SS',1.5,{confirmed:true});neutral(finalHost,'restoring motion does not replay cancelled confirmation');
const stillFinal=element('div');reduced.R.apply(stillFinal,'SS',0,{confirmed:true});reduced.R.apply(stillFinal,'SS',.34,{confirmed:true});neutral(stillFinal,'confirmation respects reduced motion from the beginning');
console.log('PASS rank heartbeat: promotion heartbeat preserved; stronger single-peak final Z impact and flash, no repeated scale/rebound, fading center waves, confirmation merge, pause/hold, rewind/reset, MUNDLE exclusion, reduced motion and preserved layout transform.');

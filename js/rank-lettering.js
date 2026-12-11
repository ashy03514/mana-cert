/* Live white rank lettering and decorative stars. Uses the reveal clock;
 * no image downloads, timers, result mutation or extra animation loop. */
(function(root){
 'use strict';
 const ranks=['E','D','C','B','A','S','SS'];
 const profiles=Object.freeze(Object.fromEntries(ranks.map((rank,i)=>[rank,Object.freeze({
  count:[1,2,3,4,6,9,13][i],glow:.12+i*.125,spread:5+i*3.8,level:i,
  beatStrength:[.14,.19,.25,.32,.42,.58,.76][i],
  confirmDepth:[120,155,190,225,260,295,325][i],
  waveCount:[1,1,1,1,1,2,3][i],waveScale:[2.1,2.3,2.55,2.8,3.1,3.6,4.2][i],
  waveOpacity:[.26,.32,.39,.47,.58,.76,.92][i]
 })])));
 const unit=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
 const states=new WeakMap();
 const perspective=600;
 const reduced=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
 const beatKeys=[[0,0],[.075,-.35],[.135,1],[.225,-.15],[.56,0]];
 function heartbeat(rank,age){
  const p=profiles[rank];
  if(!p||!Number.isFinite(age)||age<0||age>=.56)return {scaleX:1,scaleY:1,active:false};
  const next=beatKeys.findIndex(key=>key[0]>age),a=beatKeys[next-1],b=beatKeys[next];
  const u=(age-a[0])/(b[0]-a[0]),ease=u*u*(3-2*u);
  const pulse=a[1]+(b[1]-a[1])*ease;
  return {scaleX:1+p.beatStrength*(pulse<0?-pulse*.35:pulse*.85),scaleY:1+p.beatStrength*pulse,active:true};
 }
 function confirmation(rank,age){
  const p=profiles[rank];
  if(!p||!Number.isFinite(age)||age<0||age>=.70)return {z:0,active:false};
  const smooth=u=>u*u*(3-2*u);
  let amount;
  if(age<.055)amount=-.045*smooth(age/.055);
  else if(age<.18)amount=-.045+1.045*smooth((age-.055)/.125);
  else amount=1-smooth((age-.18)/.52);
  const z=p.confirmDepth*amount;
  return {z,active:true};
 }
 function maxScale(rank){const p=profiles[rank];return p?perspective/(perspective-p.confirmDepth):1;}
 function shockwaves(rank,age){
  const p=profiles[rank];if(!p)return [];
  return Array.from({length:p.waveCount},(_,i)=>{
   const life=.42+i*.06+p.level*.02,u=(age-.09-i*.07)/life;
   if(!Number.isFinite(age)||u<0||u>=1)return {scale:1,opacity:0,width:0,blur:0};
   const spread=1-(1-u)**3,fade=Math.min(1,u/.06),scale=.28+(p.waveScale-i*.3-.28)*spread;
   return {scale,
    opacity:p.waveOpacity*(.78**i)*fade*fade*(3-2*fade)*(1-u)**1.7,
    // Blur the entire broad wavefront, including its core. Compensate for
    // root CSS scaling to keep a soft, diffuse band as the wave expands.
    width:(4+p.level*.7)*(1-u*.35)/scale,
    blur:(2.8+p.level*.4+u*1.8)/scale};
  });
 }
 function frames(rank,time=0){
  const p=profiles[rank];if(!p)return [];
  const t=Math.max(0,Number.isFinite(time)?time:0);
  return Array.from({length:p.count},(_,i)=>{
   const seed=17+i*31+p.level*137,period=1.5+unit(seed)*.9;
   const clock=t+unit(seed+1)*period,cycle=Math.floor(clock/period),age=clock-cycle*period;
   const life=period*(.57+unit(seed+2)*.15),u=Math.min(1,age/life);
   const random=n=>unit(seed+cycle*73+n*11);
   const angle=((i+random(1)*.7)/p.count)*Math.PI*2;
   const radius=.63+random(2)*.14;
   const envelope=Math.pow(Math.sin(Math.PI*u),1.35);
   return {x:50+Math.cos(angle)*radius*100,y:50+Math.sin(angle)*(.48+random(3)*.10)*100,
    size:.11+random(4)*(.07+p.level*.009),scale:envelope,opacity:envelope*(.65+random(5)*.35),
    rotation:random(6)*360+(random(7)<.5?-1:1)*(100+random(8)*140)*u,cycle};
  });
 }
 function apply(host,rank,time=0,{confirmed=false}={}){
  const t=Math.max(0,Number.isFinite(time)?time:0);
  let state=states.get(host);
  const rewound=state&&t<state.lastTime-1e-6;
  if(!state||state.rank!==rank){
   const previous=state&&profiles[state.rank],p=profiles[rank];
   const promoted=p&&(!previous||p.level>previous.level);
   host.dataset.rank=rank;
   const text=document.createElement('span');text.className='rankText';text.textContent=rank;
   const impact=document.createElement('span');impact.className='rankShockwaves';impact.setAttribute('aria-hidden','true');
   const layer=document.createElement('span');layer.className='rankSparkles';layer.setAttribute('aria-hidden','true');
   const stars=[],waves=[];
   if(p){
    host.style.setProperty('--rank-glow',String(p.glow));
    host.style.setProperty('--rank-glow-radius',p.spread*2+'px');
    for(let i=0;i<p.waveCount;i++){
     const wave=document.createElementNS('http://www.w3.org/2000/svg','svg');
     wave.classList.add('rankShockwave');wave.setAttribute('viewBox','0 0 100 100');wave.setAttribute('focusable','false');
     const circle=document.createElementNS('http://www.w3.org/2000/svg','circle');
     circle.setAttribute('cx','50');circle.setAttribute('cy','50');circle.setAttribute('r','44');
     circle.setAttribute('vector-effect','non-scaling-stroke');wave.append(circle);impact.append(wave);waves.push(wave);
    }
    for(let i=0;i<p.count;i++){
     const star=document.createElementNS('http://www.w3.org/2000/svg','svg');
     star.classList.add('rankSpark');star.setAttribute('viewBox','0 0 40 40');star.setAttribute('focusable','false');
     const path=document.createElementNS('http://www.w3.org/2000/svg','path');
     path.setAttribute('d','M20 0C22 15 25 18 40 20C25 22 22 25 20 40C18 25 15 22 0 20C15 18 18 15 20 0Z');
     star.append(path);layer.append(star);stars.push(star);
    }
   }else{host.style.setProperty('--rank-glow','0');}
   host.replaceChildren(text,impact,layer);
   state={rank,stars,waves,impact,text,beatAt:promoted&&!rewound?t:null,confirmAt:null,confirmed:false,lastTime:t};states.set(host,state);
  }
  // Use the same clock as the reveal: pauses freeze the beat, while resets,
  // downgrades and repeated renders cannot replay a completed promotion.
  if(rewound||reduced?.matches){state.beatAt=null;state.confirmAt=null;}
  const p=profiles[rank];
  if(p&&confirmed&&!state.confirmed){
   state.confirmed=true;
   if(!rewound&&!reduced?.matches){
    state.confirmAt=t;
    // A final SS promotion and confirmation share one wave launch. The
    // lettering itself switches to the single confirmation motion below.
    if(state.beatAt===null||t-state.beatAt>=.56)state.beatAt=t;
   }
  }
  state.lastTime=t;
  const age=state.beatAt===null?-1:t-state.beatAt;
  // Do not multiply a promotion heartbeat into confirmation: their separate
  // peaks used to make the final result visibly pop toward the viewer twice.
  const beat=state.confirmed?{scaleX:1,scaleY:1}:heartbeat(rank,age);
  const depth=confirmation(rank,state.confirmAt===null?-1:t-state.confirmAt);
  // Perspective belongs to this glyph, so its vanishing point stays at the
  // lettering center. Positive Z brings it toward the viewer without XY drift.
  state.text.style.transform='perspective('+perspective+'px) translateZ('+depth.z+'px) scale('+beat.scaleX+','+beat.scaleY+')';
  state.text.style.setProperty('--rank-depth',String(p?Math.max(0,depth.z/p.confirmDepth):0));
  const flash=p?Math.max(0,state.confirmed?depth.z/p.confirmDepth:(beat.scaleY-1)/p.beatStrength):0;
  state.impact.style.setProperty('--rank-impact',String(flash*(.16+(p?.level||0)*.075)));
  state.impact.style.setProperty('--rank-impact-scale',String(1+flash*.45));
  shockwaves(rank,age).forEach((frame,i)=>{
   const style=state.waves[i].style;
   style.opacity=String(frame.opacity);style.strokeWidth=frame.width+'px';
   style.filter='blur('+frame.blur+'px)';
   style.transform='translate(-50%,-50%) scale('+frame.scale+')';
  });
  if(reduced?.matches)return;
  frames(rank,t).forEach((frame,i)=>{
   const style=state.stars[i].style;
   style.left=frame.x+'%';style.top=frame.y+'%';style.width=style.height=frame.size+'em';
   style.opacity=String(frame.opacity);
   style.transform='translate(-50%,-50%) rotate('+frame.rotation+'deg) scale('+frame.scale+')';
  });
 }
 root.RankLettering=Object.freeze({apply,frames,heartbeat,confirmation,maxScale,shockwaves,profiles,perspective,ready:Promise.resolve(true)});
})(globalThis);

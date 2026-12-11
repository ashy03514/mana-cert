/* Real result/readout wiring with deterministic animation time. Expensive
 * element artwork is bypassed; rank DOM, composition and flow remain live. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{execFileSync}=require('node:child_process');
const {chromium}=require(process.env.MANA_PLAYWRIGHT_MODULE||'C:/Users/ashy0/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const repository=path.resolve(__dirname,'..'),prefix='/mana-cert/',ranks=['E','D','C','B','A','S','SS'];
const elements=[['火','fire'],['水','water'],['風','wind'],['土','earth'],['雷','lightning'],['光','light'],['暗','dark']];
const artifacts=path.join(repository,'artifacts');
const server=http.createServer((request,response)=>{
  const pathname=decodeURIComponent(new URL(request.url,'http://localhost').pathname);
  if(!pathname.startsWith(prefix)){response.writeHead(404);response.end();return;}
  const file=path.resolve(repository,pathname.slice(prefix.length)||'index.html');
  if(!file.startsWith(repository+path.sep)){response.writeHead(403);response.end();return;}
  fs.readFile(file,(error,data)=>{
    if(error){response.writeHead(404);response.end();return;}
    response.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream');response.end(data);
  });
});
const close=(a,b,label)=>assert.ok(Math.abs(a-b)<1e-5,label+': '+a+' vs '+b);
function assertClear(frame,label){
  if(!frame.visible)return;
  const b=frame.box;
  const cx=(frame.host.left+frame.host.right)/2;
  assert.ok(Math.abs((frame.value.left+frame.value.right)/2-cx)<1,label+' mana and rank keep one center');
  assert.ok(Math.abs((frame.title.left+frame.title.right)/2-cx)<1,label+' title and rank keep one center');
  close(frame.layout.actual.width,frame.layout.source.width,label+' effect width is preserved');
  close(frame.layout.actual.height,frame.layout.source.height,label+' effect height is preserved');
  assert.ok(Math.abs((b.left+b.right-frame.host.left-frame.host.right)/2)<.05,label+' letters do not drift horizontally');
  assert.ok(Math.abs((b.top+b.bottom-frame.host.top-frame.host.bottom)/2)<.05,label+' letters do not drift vertically');
  assert.ok(Math.abs(b.width/frame.host.width-frame.scaleX*frame.projection)<.001,label+' actual width follows perspective projection');
  assert.ok(Math.abs(b.height/frame.host.height-frame.scaleY*frame.projection)<.001,label+' actual height follows perspective projection');
  close(frame.translateX,0,label+' no screen-space X translation');close(frame.translateY,0,label+' no screen-space Y translation');
  assert.ok(b.left>=0&&b.right<=frame.width&&b.top>=0&&b.bottom<=frame.height,label+' pulsing letters fit viewport '+JSON.stringify(b));
  assert.ok(b.top>=frame.value.bottom,label+' letters clear mana value '+JSON.stringify({rank:b,value:frame.value}));
  if(frame.message)assert.ok(b.bottom<=frame.message.top,label+' letters clear result comment '+JSON.stringify({rank:b,message:frame.message}));
  if(frame.button)assert.ok(b.bottom<=frame.button.top,label+' letters clear action button');
}
function assertWaves(frame,label){
  const expected=frame.rank==='SS'?3:frame.rank==='S'?2:1;
  assert.equal(frame.waves.length,expected,label+' wave count follows rank');
  assert.equal(frame.waveLayer.aria,'true',label+' shockwaves are decorative');
  assert.equal(frame.waveLayer.pointer,'none',label+' shockwaves do not intercept touches');
  assert.ok(frame.waveLayer.z<frame.textZ,label+' shockwaves stay behind the letters');
  if(!frame.visible)return;
  const cx=(frame.host.left+frame.host.right)/2,cy=(frame.host.top+frame.host.bottom)/2;
  for(const wave of frame.waves){
    assert.equal(wave.pointer,'none',label+' individual wave does not intercept touches');
    assert.match(wave.filter,/blur\(/,label+' wavefront uses Gaussian blur');
    if(wave.opacity<=0||wave.hidden)continue;
    assert.ok(Math.abs((wave.box.left+wave.box.right)/2-cx)<1,label+' wave originates at rank horizontal center');
    assert.ok(Math.abs((wave.box.top+wave.box.bottom)/2-cy)<1,label+' wave originates at rank vertical center');
  }
}
function assertSinglePop(frames,label){
  const confirmed=frames.filter(f=>f.confirmed);
  assert.ok(confirmed.length>20,label+' samples the full confirmation');
  for(const f of confirmed){close(f.scaleX,1,label+' final has no heartbeat width overlay');close(f.scaleY,1,label+' final has no heartbeat height overlay');}
  for(const dimension of ['width','height']){
    const ratios=confirmed.map(f=>f.box[dimension]/f.host[dimension]);
    const peak=Math.max(...ratios),index=ratios.indexOf(peak);
    const maxima=ratios.reduce((n,v,i)=>n+(i>0&&i<ratios.length-1&&v>1.05&&v>ratios[i-1]+.0001&&v>=ratios[i+1]-.0001?1:0),0);
    assert.equal(maxima,1,label+' apparent '+dimension+' has exactly one outward peak');
    for(let i=index+1;i<ratios.length;i++){
      assert.ok(ratios[i]<=ratios[i-1]+.0001,label+' apparent '+dimension+' returns monotonically');
      assert.ok(confirmed[i].depth>=-.001,label+' has no negative-Z rebound after its peak');
    }
    assert.ok(Math.abs(ratios.at(-1)-1)<.0001,label+' apparent '+dimension+' settles at original size');
  }
}
(async()=>{
  fs.mkdirSync(artifacts,{recursive:true});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
  try{
    browser=await chromium.launch({headless:true,executablePath:process.env.MANA_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
    const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
    await context.addInitScript(()=>{
      let now=0,serial=0;const jobs=new Map();
      Object.defineProperty(performance,'now',{configurable:true,value:()=>now});
      requestAnimationFrame=fn=>{jobs.set(++serial,fn);return serial;};cancelAnimationFrame=id=>jobs.delete(id);
      window.heartbeatTick=(dt=16)=>{now+=dt;const pending=[...jobs.values()];jobs.clear();pending.forEach(fn=>fn(now));};
      window.heartbeatAdvance=ms=>{do{const dt=Math.min(16,ms);ms-=dt;heartbeatTick(dt);}while(ms>0);};
    });
    const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(String(error)));
    await page.goto('http://127.0.0.1:'+server.address().port+prefix+'index.html');await page.evaluate(()=>RankLettering.ready);
    await page.evaluate(()=>{
      const o=window.heartbeatObserved={begins:0,record:false,frames:[],nodes:[]};
      const layout=ResultLayout;window.ResultLayout={...layout,compose(...args){const result=layout.compose(...args);o.layout={source:{width:args[2].box.width,height:args[2].box.height},actual:{width:result.box.width,height:result.box.height}};return result;}};
      const reset=RevealFlow.prototype.reset;
      RevealFlow.prototype.reset=function(...args){o.flow=this;return reset.apply(this,args);};
      const begin=ManaResults.Session.prototype.begin;
      ManaResults.Session.prototype.begin=function(...args){begin.apply(this,args);this.currentResult=Object.freeze({type:'magic',element:o.target,rank:o.targetRank,mana:o.targetMana});o.session=this;o.committed=this.currentResult;o.begins++;return this.currentResult;};
      const bounds=element=>{const b=element.getBoundingClientRect();return {left:b.left,top:b.top,right:b.right,bottom:b.bottom,width:b.width,height:b.height};};
      window.heartbeatSnapshot=()=>{
        const host=document.getElementById('fireScanRank'),text=host.querySelector('.rankText');
        const transform=new DOMMatrixReadOnly(getComputedStyle(text).transform);
        const readout=document.getElementById('fireScanReadout'),message=document.getElementById('rankMessage'),button=document.getElementById('formalReplay');
        const layer=host.querySelector('.rankShockwaves'),layerStyle=getComputedStyle(layer);
        return {rank:host.textContent,art:host.dataset.rank,time:o.flow.elapsed,scaleX:transform.a,scaleY:transform.d,
          confirmed:Boolean(o.options?.confirmed),depth:transform.m43,projection:1/transform.m44,translateX:transform.m41,translateY:transform.m42,
          visible:!readout.hidden&&Number(readout.style.opacity)>0,box:bounds(text),host:bounds(host),value:bounds(document.getElementById('fireScanValue')),title:bounds(document.getElementById('revealTitle')),layout:o.layout,
          message:message.hidden?null:bounds(message),button:button.hidden?null:bounds(button),width:innerWidth,height:innerHeight,
          stable:o.committed===o.session.currentResult&&Object.isFrozen(o.committed),result:o.session.currentResult,
          textZ:Number(getComputedStyle(text).zIndex),waveLayer:{aria:layer.getAttribute('aria-hidden'),pointer:layerStyle.pointerEvents,z:Number(layerStyle.zIndex),hidden:layerStyle.display==='none'},
          waves:[...host.querySelectorAll('.rankShockwave')].map(wave=>{const style=getComputedStyle(wave);return {box:bounds(wave),opacity:Number(style.opacity),pointer:style.pointerEvents,filter:style.filter,hidden:style.display==='none'};})};
      };
      const lettering=RankLettering;
      window.RankLettering={...lettering,apply(host,rank,time,options){
        o.options=options;lettering.apply(host,rank,time,options);
        if(o.record&&lettering.profiles[rank]){
          const node=host.querySelector('.rankText');if(!o.nodes.includes(node))o.nodes.push(node);
          o.frames.push({...heartbeatSnapshot(),node:o.nodes.indexOf(node)});
        }
      }};
      // Do not spend hundreds of software-GPU frames on unchanged artwork.
      // All actual rank, result layout, formal controls and active clocks run.
      for(const C of [ElementMaterialRenderer,WaterOceanReveal,WindTornadoRenderer,EarthMountainRenderer,LightningStormRenderer,LightAngelLayeredGrowthRenderer,DarkDemonWingGrowthRenderer])C.prototype.draw=function(){
        // These materials are intentionally not rendered, so asset/WebGL
        // readiness must not stall the real host's active presentation clock.
        for(const [key,value] of Object.entries({loaded:true,lost:false,error:''}))Object.defineProperty(this,key,{configurable:true,writable:true,value});
        return true;
      };
      ElementRevealBackdrop.prototype.draw=()=>true;
      PortalScene.prototype.draw=function(){const canvas=document.getElementById('particleCanvas'),ctx=canvas.getContext('2d');ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle=o.captureLightBackdrop?'#fff9e8':'#030509';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.restore();};
      for(const name of ['FireRankEmbers','FireRankSparkles','LightFeathers'])window[name]={...window[name],draw:()=>true};
      window.DarkAwakening={...DarkAwakening,drawFlame:()=>true};
    });
    const start=async(element,rank='SS',mana=999)=>{
      await page.evaluate(({element,rank,mana})=>{heartbeatObserved.target=element;heartbeatObserved.targetRank=rank;heartbeatObserved.targetMana=mana;heartbeatObserved.record=false;heartbeatObserved.frames=[];heartbeatObserved.nodes=[];},{element,rank,mana});
      await page.locator('#btnStart').click({force:true,noWaitAfter:true});
      await page.evaluate(()=>{
        heartbeatTick(0);
        for(const state of ['INTERACTION','RESONANCE_COMPLETE','GATHER','ELEMENT_REVEAL'])heartbeatObserved.session.transition(state);
        document.body.dataset.state='ELEMENT_REVEAL';heartbeatObserved.flow.state='REVEAL';heartbeatObserved.flow.elapsed=0;
        // A fixture jumps across formation; supply its normal hidden-readout
        // reset before rendering E, rather than simulating a clock rewind.
        RankLettering.apply(document.getElementById('fireScanRank'),'—',0);heartbeatTick(0);
      });
    };
    const home=async()=>{
      await page.evaluate(()=>{heartbeatObserved.record=false;heartbeatObserved.flow.elapsed=20;heartbeatTick(0);});
      await page.locator('#formalReplay').click({force:true,noWaitAfter:true});await page.locator('#btnGoHome').click({force:true,noWaitAfter:true});
    };
    const resize=async(width,height)=>{
      await page.setViewportSize({width,height});
      await page.waitForFunction(({width,height})=>{const c=document.getElementById('particleCanvas');return c.style.width===width+'px'&&c.style.height===height+'px';},{width,height},{polling:50});
      await page.evaluate(()=>heartbeatTick(0));
    };
    const captureLight=async()=>{
      // The angel renderer owns the actual light shader/background. A warm
      // white fixture isolates gold-wave/text contrast without drawing it.
      await resize(390,844);await start('光');
      await page.evaluate(()=>{heartbeatObserved.captureLightBackdrop=true;heartbeatObserved.flow.elapsed=20;heartbeatTick(0);heartbeatAdvance(320);});
      const lightWaves=await page.evaluate(()=>heartbeatSnapshot());assertWaves(lightWaves,'light SS warm-white contrast fixture');
      assert.ok(lightWaves.waves.every(w=>w.opacity>0),'light shows all three gold waves');
      await page.screenshot({path:path.join(artifacts,'rank-heartbeat-light-SS-waves.png'),animations:'disabled',timeout:15000});
      await page.evaluate(()=>{heartbeatObserved.captureLightBackdrop=false;});await home();
    };
    if(process.argv.includes('--light-capture')){await captureLight();assert.deepEqual(errors,[]);console.log('PASS light SS gold-wave contrast capture on warm-white fixture.');return;}
    for(const [element,key] of elements){
      await start(element);
      const frames=await page.evaluate(()=>{heartbeatObserved.record=true;heartbeatAdvance(7000);heartbeatObserved.record=false;return heartbeatObserved.frames;});
      assert.deepEqual([...new Set(frames.map(f=>f.rank))],ranks,key+' visits every displayed rank in order');
      const maxima=[];
      for(const rank of ranks){
        const group=frames.filter(f=>f.rank===rank),peak=Math.max(...group.map(f=>rank==='SS'?f.box.height/f.host.height:f.scaleY));maxima.push(peak);
        assert.equal(new Set(group.map(f=>f.node)).size,1,key+' '+rank+' keeps one lettering node during its beat');
        // The final confirmation has its own depth motion. Count the
        // original promotion heartbeat before it approaches the viewer.
        const promotion=group.filter(f=>f.time<group[0].time+.18);
        const rises=promotion.reduce((count,f,i)=>count+(f.scaleY>1.02&&(i===0||promotion[i-1].scaleY<=1.02)?1:0),0);
        // Rare-element E is present while the readout is still hidden. Its
        // first visible promotion is D; preserve that existing reveal timing.
        if(rank!=='SS'&&(rank!=='E'||!['light','dark'].includes(key)))assert.equal(rises,1,key+' '+rank+' has one outward heartbeat');
        for(const f of group){const label=key+' '+rank+' '+f.time.toFixed(3);assert.equal(f.rank,f.art);assert.equal(f.stable,true);assertClear(f,label);assertWaves(f,label);}
        for(let i=0;i<group[0].waves.length;i++){
          const visible=group.filter(f=>f.visible&&f.waves[i].opacity>.001).map(f=>f.waves[i]);
          for(let n=1;n<visible.length;n++)assert.ok(visible[n].box.width>=visible[n-1].box.width-.1,key+' '+rank+' wave '+i+' expands outward');
        }
      }
      for(let i=1;i<maxima.length;i++)assert.ok(maxima[i]>maxima[i-1],key+' successive ranks beat more strongly');
      if(!['light','dark'].includes(key))assert.ok(maxima[0]>1.13,key+' E pulse strength is visible');
      assert.ok(maxima[6]>2.17,key+' final SS is one strong projected pop');
      const confirmationFrames=frames.filter(f=>f.confirmed),confirmedAt=confirmationFrames[0].time;
      assert.ok(confirmationFrames.length>30,key+' final scan confirms the result');
      const expectedComplete=await page.evaluate(()=>{
        const element=heartbeatObserved.target,scan=element==='光'?LightRankGrowth:element==='暗'?DarkRankGrowth:FireScanTransition;
        const sample=time=>scan.sample===FireScanTransition.sample?scan.sample(time,heartbeatObserved.committed):scan.scan(time,heartbeatObserved.committed);
        let low=0,high=10;for(let i=0;i<40;i++){const mid=(low+high)/2;if(sample(mid).complete)high=mid;else low=mid;}return high;
      });
      assert.ok(confirmedAt>=expectedComplete-1e-6&&confirmedAt<expectedComplete+.017,key+' confirmation follows numeric completion');
      for(const f of frames.filter(f=>!f.confirmed))close(f.depth,0,key+' no depth movement before final confirmation');
      const approaches=confirmationFrames.reduce((count,f,i)=>count+(f.depth>.01&&(i===0||confirmationFrames[i-1].depth<=.01)?1:0),0);
      assert.equal(approaches,1,key+' final SS approaches the viewer once');assert.ok(Math.max(...confirmationFrames.map(f=>f.depth))>324,key+' SS depth is visible');
      assertSinglePop(confirmationFrames,key+' final SS');
      const final=frames.filter(f=>f.time>5.5);assert.ok(final.length>40);
      for(const f of final){assert.equal(f.rank,'SS');close(f.scaleX,1,key+' final SS stops');close(f.scaleY,1,key+' final SS does not repeat');close(f.depth,0,key+' final SS returns to original depth');assert.ok(f.waves.every(w=>w.opacity===0),key+' final shockwaves disappear and do not repeat');}
      console.log('PASS '+key+' '+(['light','dark'].includes(key)?'D-C-B-A-S-SS':'E-D-C-B-A-S-SS')+' once each; peaks '+maxima.map(n=>n.toFixed(3)).join(', '));
      await home();
    }
    const approachDepths=[];
    for(const [rank,mana] of [['E',120],['D',275],['C',440],['B',620],['A',820],['S',950]]){
      await start('火',rank,mana);
      const frames=await page.evaluate(()=>{heartbeatObserved.record=true;heartbeatAdvance(7000);heartbeatObserved.record=false;return heartbeatObserved.frames;});
      const early=frames.filter(f=>f.rank===rank&&!f.confirmed),confirmed=frames.filter(f=>f.confirmed),at=confirmed[0].time;
      assert.ok(early.length>3,rank+' target rank appears before numeric completion');
      for(const f of frames.filter(f=>!f.confirmed))close(f.depth,0,rank+' arriving at target rank does not approach before confirmation');
      assert.ok(at>=4.05&&at<4.067,rank+' confirms only when numeric scan completes');
      assert.equal(confirmed.reduce((count,f,i)=>count+(f.depth>.01&&(i===0||confirmed[i-1].depth<=.01)?1:0),0),1,rank+' confirmation approaches only once');
      approachDepths.push(Math.max(...confirmed.map(f=>f.depth)));
      assertSinglePop(confirmed,rank+' final confirmation');
      for(const f of confirmed){assertClear(f,rank+' confirmation '+f.time.toFixed(3));assertWaves(f,rank+' confirmation');assert.equal(f.stable,true);}
      for(const f of confirmed.filter(f=>f.time>at+.8)){close(f.depth,0,rank+' returns to the original depth');close(f.scaleX,1,rank+' width settles');close(f.scaleY,1,rank+' height settles');}
      await home();
    }
    for(let i=1;i<approachDepths.length;i++)assert.ok(approachDepths[i]>approachDepths[i-1],'higher confirmed ranks approach further');
    console.log('PASS E-S target rank arrives without Z motion; scan completion triggers one graded approach: '+approachDepths.map(v=>v.toFixed(1)).join(', ')+'px.');
    // Retain real common readout sizing in both orientations at maximum SS.
    for(const [width,height] of [[390,844],[844,390],[320,568]]){
      await resize(width,height);
      for(const [element,key] of elements){
        await start(element);
        await page.evaluate(()=>{heartbeatObserved.flow.elapsed=20;heartbeatObserved.frames=[];heartbeatObserved.record=true;heartbeatTick(0);heartbeatAdvance(180);});
        const peak=await page.evaluate(()=>heartbeatSnapshot());
        close(peak.scaleY,1,key+' final does not stack heartbeat');close(peak.depth,325,key+' exact SS depth peak');close(peak.projection,600/275,key+' exact SS projected peak');assertClear(peak,key+' peak '+width+'x'+height);assertWaves(peak,key+' peak '+width+'x'+height);
        assert.deepEqual(peak.result,{type:'magic',element,rank:'SS',mana:999});
        assert.equal(await page.locator('#waitingPrompt').isVisible(),false,key+' result has no standby prompt');
        if(key==='fire')await page.screenshot({path:path.join(artifacts,'rank-confirmation-SS-single-peak-'+width+'x'+height+'.png'),animations:'disabled',timeout:15000});
        await page.evaluate(()=>heartbeatAdvance(520));const restored=await page.evaluate(()=>heartbeatSnapshot());close(restored.depth,0,key+' depth movement finishes');close(restored.projection,1,key+' apparent size returns');close(restored.scaleY,1,key+' final stays free of heartbeat');
        await page.evaluate(()=>heartbeatAdvance(100));
        const motion=await page.evaluate(()=>{heartbeatObserved.record=false;return heartbeatObserved.frames;});
        for(const f of motion){assertClear(f,key+' full depth motion '+width+'x'+height+' at '+f.time.toFixed(3));assertWaves(f,key+' full depth motion');}
        assertSinglePop(motion,key+' full confirmation '+width+'x'+height);
        if(key==='fire')await page.screenshot({path:path.join(artifacts,'rank-confirmation-SS-single-settled-'+width+'x'+height+'.png'),animations:'disabled',timeout:15000});
        await home();
      }
    }
    // Matched S / SS views make both the strike and staggered waves reviewable.
    await resize(390,844);
    for(const [rank,mana] of [['S',950],['SS',999]]){
      await start('火',rank,mana);
      await page.evaluate(()=>{heartbeatObserved.flow.elapsed=20;heartbeatTick(0);heartbeatAdvance(180);});
      const peak=await page.evaluate(()=>heartbeatSnapshot());close(peak.projection,600/(600-(rank==='S'?295:325)),rank+' comparison peak');
      await page.screenshot({path:path.join(artifacts,'rank-confirmation-'+rank+'-single-peak.png'),animations:'disabled',timeout:15000});
      await page.evaluate(()=>heartbeatAdvance(60));
      await page.screenshot({path:path.join(artifacts,'rank-heartbeat-'+rank+'-waves-240ms.png'),animations:'disabled',timeout:15000});
      await page.evaluate(()=>heartbeatAdvance(80));const expanded=await page.evaluate(()=>heartbeatSnapshot());
      assertWaves(expanded,rank+' expanded waves');assert.ok(expanded.waves.every(w=>w.opacity>0),rank+' staggered waves overlap visibly');
      assert.ok(expanded.waves[0].box.width>peak.waves[0].box.width,rank+' leading wave grows after impact');
      await page.screenshot({path:path.join(artifacts,'rank-heartbeat-'+rank+'-waves.png'),animations:'disabled',timeout:15000});
      await page.evaluate(()=>heartbeatAdvance(850));assert.ok((await page.evaluate(()=>heartbeatSnapshot())).waves.every(w=>w.opacity===0),rank+' waves finish');
      await home();
    }
    await captureLight();
    // A compact actual-DOM capture makes the direction visible: the rank
    // approaches the viewer exactly once and returns without moving its center.
    await start('火');await page.evaluate(()=>{heartbeatObserved.flow.elapsed=20;heartbeatTick(0);});
    const gifFrames=[];
    for(let i=0;i<=22;i++){
      if(i)await page.evaluate(()=>heartbeatAdvance(50));
      const png=await page.screenshot({clip:{x:35,y:480,width:320,height:290},animations:'disabled',timeout:15000});
      gifFrames.push({png:png.toString('base64'),duration:i===22?900:50});
    }
    execFileSync(process.env.MANA_PYTHON||'C:/Users/ashy0/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe',['-c',
      'import sys,json,base64,io\nfrom PIL import Image\ndata=json.load(sys.stdin)\nframes=[Image.open(io.BytesIO(base64.b64decode(x["png"]))).convert("RGB") for x in data]\nframes[0].save(sys.argv[1],save_all=True,append_images=frames[1:],duration=[x["duration"] for x in data],loop=0,disposal=2)',
      path.join(artifacts,'rank-confirmation-SS-single-pop-v188.gif')],{input:JSON.stringify(gifFrames)});
    await home();
    await start('火');
    await page.evaluate(()=>{heartbeatObserved.flow.elapsed=4.05;heartbeatTick(0);heartbeatAdvance(100);});
    const before=await page.evaluate(()=>heartbeatSnapshot());assert.ok(before.projection>1.1);close(before.scaleY,1,'final does not stack heartbeat');
    await page.evaluate(()=>{dispatchEvent(new Event('pagehide'));heartbeatAdvance(1200);});
    const paused=await page.evaluate(()=>heartbeatSnapshot());close(paused.time,before.time,'pause stops result clock');close(paused.depth,before.depth,'pause stops single-pop depth');assert.deepEqual(paused.waves,before.waves,'pause stops shockwaves');
    await page.evaluate(()=>{dispatchEvent(new Event('pageshow'));heartbeatTick(0);heartbeatAdvance(80);});
    const resumed=await page.evaluate(()=>heartbeatSnapshot());close(resumed.time,before.time+.08,'resume keeps active clock');close(resumed.projection,600/275,'resume continues to the only peak');assert.ok(resumed.waves[0].box.width>paused.waves[0].box.width,'resume continues the same outward wave');
    const nearest=resumed;close(nearest.depth,325,'SS approaches viewer');
    await page.evaluate(()=>{dispatchEvent(new Event('pagehide'));heartbeatAdvance(1000);});const heldDepth=await page.evaluate(()=>heartbeatSnapshot());close(heldDepth.depth,nearest.depth,'background pause freezes confirmation depth');assert.deepEqual(heldDepth.waves,nearest.waves,'background pause freezes waves during approach');
    await page.evaluate(()=>{dispatchEvent(new Event('pageshow'));heartbeatTick(0);heartbeatAdvance(520);});const returned=await page.evaluate(()=>heartbeatSnapshot());close(returned.depth,0,'resumed confirmation returns once');close(returned.projection,1,'return has no rebound');
    await page.evaluate(()=>heartbeatAdvance(1500));const settled=await page.evaluate(()=>heartbeatSnapshot());close(settled.scaleY,1,'resumed beat settles once');close(settled.depth,0,'resumed rank stays on original plane');assert.equal(settled.stable,true);assert.ok(settled.waves.every(w=>w.opacity===0),'resumed waves finish once');
    const begins=await page.evaluate(()=>heartbeatObserved.begins);await page.locator('#formalReplay').click({force:true,noWaitAfter:true});assert.equal(await page.getByRole('dialog',{name:'鑑定後操作'}).isVisible(),true);assert.equal(await page.evaluate(()=>heartbeatObserved.begins),begins,'result action does not reroll');
    assert.deepEqual(errors,[]);
    await page.locator('#btnGoHome').click({force:true,noWaitAfter:true});
    await page.emulateMedia({reducedMotion:'reduce'});await start('火');
    await page.evaluate(()=>{heartbeatObserved.flow.elapsed=20;heartbeatTick(0);heartbeatAdvance(350);});
    const reduced=await page.evaluate(()=>heartbeatSnapshot());close(reduced.scaleY,1,'reduced motion keeps letters still');close(reduced.depth,0,'reduced motion disables confirmation depth movement');assert.equal(reduced.waveLayer.hidden,true,'reduced motion hides shockwaves');
    assert.deepEqual(errors,[]);
    console.log('PASS all seven single-pop portrait/landscape/small-phone text bounds; exactly one projected DOM-size peak, monotonic return without rebound, preserved artwork dimensions, fixed-center letters and Gaussian waves, final-only graded Z confirmation, reduced motion, immutable outcomes, result menu, and pause/resume. Screenshots/GIF isolate real result DOM; element artwork was bypassed.');
  }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});

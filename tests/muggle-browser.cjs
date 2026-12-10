/* Public touch-to-result flow for the incomplete, refracting no-element orb. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require(process.env.MANA_PLAYWRIGHT_MODULE||'C:/Users/ashy0/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const repository=path.resolve(__dirname,'..'),prefix='/mana-cert/',started=Date.now();
const progress=message=>console.log('['+((Date.now()-started)/1000).toFixed(1)+'s] '+message);
const D=8-2.2+2.2/3;
const close=(a,b,label)=>assert.ok(Math.abs(a-b)<1e-7,`${label}: ${a} vs ${b}`);
const bounded=async(label,task)=>{let timer;try{return await Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Timed out: '+label)),30000);})]);}finally{clearTimeout(timer);}};
const server=http.createServer((request,response)=>{
  const pathname=decodeURIComponent(new URL(request.url,'http://localhost').pathname);
  if(!pathname.startsWith(prefix)){response.writeHead(404);response.end();return;}
  const file=path.resolve(repository,pathname.slice(prefix.length)||'index.html');
  if(!file.startsWith(repository+path.sep)){response.writeHead(403);response.end();return;}
  fs.readFile(file,(error,data)=>{
    if(error){response.writeHead(404);response.end();return;}
    const types={'.html':'text/html','.js':'text/javascript','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp'};
    response.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');response.end(data);
  });
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.MANA_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
    const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true});
    await context.addInitScript(()=>{
      let now=0,serial=0;const callbacks=new Map();
      Object.defineProperty(performance,'now',{configurable:true,value:()=>now});
      requestAnimationFrame=cb=>{callbacks.set(++serial,cb);return serial;};cancelAnimationFrame=id=>callbacks.delete(id);
      window.advanceMuggle=milliseconds=>{do{const dt=Math.min(50,milliseconds);milliseconds-=dt;now+=dt;
        const pending=[...callbacks.values()];callbacks.clear();pending.forEach(cb=>cb(now));}while(milliseconds>0);};
    });
    const page=await context.newPage(),errors=[],failures=[];
    page.on('pageerror',error=>errors.push(String(error)));page.on('response',response=>{if(response.status()>=400)failures.push(response.url());});
    await page.goto('http://127.0.0.1:'+server.address().port+prefix+'index.html');
    await page.evaluate(()=>{
      const o=window.muggleObserved={begins:0,draws:0,materialDraws:0,cues:[]};
      const begin=ManaResults.Session.prototype.begin;
      ManaResults.Session.prototype.begin=function(...args){const result=begin.apply(this,args);Object.assign(o,{session:this,result,json:JSON.stringify(result),begins:o.begins+1,draws:0,last:null,cues:[]});return result;};
      const step=RevealFlow.prototype.step;
      RevealFlow.prototype.step=function(...args){o.flow=this;return step.apply(this,args);};
      const effect=MuggleReveal;
      globalThis.MuggleReveal={...effect,draw(ctx,frame){o.draws++;o.last={elapsed:frame.elapsed,target:{...frame.target},width:frame.width,height:frame.height,sample:effect.sample(frame.elapsed)};return effect.draw(ctx,frame);}};
      const portalDraw=PortalScene.prototype.draw;
      PortalScene.prototype.draw=function(quality,options){
        const pose=kind=>options?.transform?.({x:30,y:40,seed:1},kind);
        o.atmosphere=['mist','dot','star'].map(kind=>pose(kind)?.alpha??1);
        return portalDraw.call(this,quality,options);
      };
      const material=ElementMaterialRenderer.prototype.draw;
      ElementMaterialRenderer.prototype.draw=function(...args){o.materialDraws++;return material.apply(this,args);};
      const play=AudioManager.prototype.play;
      AudioManager.prototype.play=function(slot,...args){o.cues.push({slot,state:o.flow?.state,element:o.flow?.element});return play.call(this,slot,...args);};
    });
    const advance=async milliseconds=>{do{const step=Math.min(500,milliseconds);milliseconds-=step;await bounded('advance '+step+'ms',page.evaluate(ms=>advanceMuggle(ms),step));}while(milliseconds>0);};
    const click=id=>page.locator('#'+id).click({force:true,noWaitAfter:true});
    const input=(id,value)=>page.locator('#'+id).evaluate((el,value)=>{el.value=String(value);el.dispatchEvent(new Event('input',{bubbles:true}));},value);
    const image=()=>bounded('Canvas capture',page.locator('#particleCanvas').evaluate(c=>c.toDataURL()));
    const resize=async(width,height)=>{
      await page.setViewportSize({width,height});
      // The manual RAF must wait for the browser's asynchronous resize event;
      // otherwise it can paint new CSS coordinates into the old backing store.
      await page.waitForFunction(({width,height})=>{
        const c=document.getElementById('particleCanvas');return c.style.width===width+'px'&&c.style.height===height+'px';
      },{width,height},{polling:50});await advance(0);
    };
    const output=fs.mkdtempSync(path.join(os.tmpdir(),'mana-muggle-reveal-')),screenshots=[];
    const save=async name=>{const file=path.join(output,name+'.png');fs.writeFileSync(file,Buffer.from((await image()).split(',')[1],'base64'));screenshots.push(file);};
    const snapshot=()=>bounded('snapshot',page.evaluate(()=>{
      const o=muggleObserved,f=o.flow,title=document.getElementById('revealTitle'),box=title.getBoundingClientRect();
      return {state:f?.state,element:f?.element,elapsed:f?.elapsed,time:f?.materialFrame?.time,formation:f?.formationDuration,draws:o.draws,last:o.last,
        resultCopy:{value:document.getElementById('fireScanValue').textContent,rank:document.getElementById('fireScanRank').textContent,message:document.getElementById('rankMessage').textContent,messageHidden:document.getElementById('rankMessage').hidden},
        title:{hidden:title.hidden,text:title.textContent,opacity:Number(title.style.opacity),x:box.x,y:box.y,width:box.width,height:box.height},
        replayHidden:document.getElementById('formalReplay').hidden,scanHidden:document.getElementById('fireScanReadout').hidden,
        atmosphere:o.atmosphere,begins:o.begins,materialDraws:o.materialDraws,cues:o.cues,
        stable:o.result===o.session?.currentResult&&Object.isFrozen(o.result)&&o.json===JSON.stringify(o.result),resultType:o.result?.type};
    }));
    const touch=await context.newCDPSession(page);
    const tap=async(x,y)=>{
      await bounded('touchStart',touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]}));
      await advance(80);await bounded('touchEnd',touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}));await advance(0);
    };
    const title=page.locator('#revealTitle'),replay=page.locator('#formalReplay');
    await page.locator('#s_muggle').check({force:true});await click('tab_probabilities');await input('muggleChance',100);await click('btnStart');await advance(0);
    assert.deepEqual(errors,[]);assert.equal(await page.locator('#settingsPage').isVisible(),false);
    for(const [x,y] of [[95,300],[295,330],[195,520]])await tap(x,y);
    await advance(3220);let s=await snapshot();assert.equal(s.state,'GATHER');assert.equal(s.element,null);assert.equal(s.draws,0);assert.equal(s.title.hidden,true);assert.equal(s.replayHidden,true);
    assert.deepEqual(s.cues.filter(c=>c.slot==='muggleGather'),[{slot:'muggleGather',state:'GATHER',element:null}],'one low hum follows the gathering clock');
    await advance(2090);s=await snapshot();assert.equal(s.state,'GATHER');assert.equal(s.draws,0,'no orb before the final orb arrives');
    await advance(10);s=await snapshot();assert.equal(s.state,'FORM');close(s.time,0,'orb start after gather');assert.equal(s.formation,D);
    assert.ok(s.draws>0);assert.deepEqual(s.atmosphere,[0,0,0],'waiting atmosphere hidden at FORM entry');assert.equal(s.title.hidden,true);assert.equal(s.replayHidden,true);assert.equal(s.materialDraws,0);
    assert.deepEqual(s.cues.filter(c=>c.slot==='muggleReveal'),[{slot:'muggleReveal',state:'FORM',element:null}]);assert.ok(s.stable);assert.equal(s.resultType,'muggle');
    await advance(650);s=await snapshot();close(s.last.elapsed,.65,'orb approach active time');assert.equal(s.title.hidden,true);await save('orb-approach');
    progress('PASS public muggle input gathers normally, then starts the orb sequence with the existing cue and result withheld.');
    await page.evaluate(()=>dispatchEvent(new Event('pagehide')));const frozen=await image(),paused=await snapshot();await advance(2000);
    assert.equal(await image(),frozen);close((await snapshot()).time,paused.time,'background pause freezes the orb');
    await page.evaluate(()=>dispatchEvent(new Event('pageshow')));await advance(0);
    await advance(400);s=await snapshot();close(s.last.elapsed,1.05,'assembly resumes without replay');assert.equal(s.cues.filter(c=>c.slot==='muggleReveal').length,1);
    await resize(844,390);s=await snapshot();close(s.last.elapsed,1.05,'orientation does not reset animation');
    assert.deepEqual(s.last.target,{x:422,y:195});await save('orb-assembled-landscape');
    await resize(390,844);
    await advance(650);s=await snapshot();close(s.last.elapsed,1.7,'separation uses the continuous orb clock');assert.deepEqual(s.atmosphere,[0,0,0]);assert.equal(s.title.hidden,true);await save('orb-release');
    await advance(2600);s=await snapshot();assert.equal(s.title.hidden,true);await save("powder-explosion");
    await advance((D-4.3)*1000-10);s=await snapshot();assert.equal(s.state,'FORM');assert.equal(s.title.hidden,true);assert.equal(s.replayHidden,true);
    await advance(10);s=await snapshot();assert.equal(s.state,'REVEAL');close(s.time,D,'last reflection ends before title fade');close(s.title.opacity,0,'title is still transparent at the result boundary');assert.equal(s.replayHidden,true);
    await advance(300);s=await snapshot();assert.equal(s.title.text,'無魔力者');assert.ok(s.title.opacity>0&&s.title.opacity<1);assert.equal(s.replayHidden,true);
    await advance(300);s=await snapshot();assert.equal(s.title.opacity,1);assert.equal(s.replayHidden,false);assert.equal(s.scanHidden,false);assert.deepEqual(s.resultCopy,{value:'',rank:'MUNDLE',message:'魔法並非你的天賦，但冒險仍有你的位置',messageHidden:false});
    close(s.title.x+s.title.width/2,195,'portrait title is centered horizontally');assert.ok(s.title.y>0&&s.title.y<700,'portrait title fits result stack');
    assert.equal(s.last.sample.recovery,1);assert.deepEqual(s.atmosphere,[0,0,0],'waiting atmosphere stays hidden on result');assert.ok(s.stable);assert.equal(s.begins,1);assert.equal(s.materialDraws,0);assert.ok(!s.cues.some(c=>c.slot==='muggleFailure'));
    assert.equal(s.cues.filter(c=>c.slot==='muggleGather').length,1);assert.equal(s.cues.filter(c=>c.slot==='muggleReveal').length,1);
    const backdrop=await page.locator('#particleCanvas').evaluate(c=>{const x=c.getContext('2d');return [x.getImageData(2,2,1,1).data.slice(0,3),x.getImageData(c.width/2,c.height/2,1,1).data.slice(0,3)].map(v=>Array.from(v));});
    assert.deepEqual(backdrop,[[3,5,9],[3,5,9]],'finished result has a near-black backdrop');
    assert.equal(await page.locator('#fireScanValue').isVisible(),false,'no mana readout or empty row');
    await save('quiet-result-background');
    const resultScreenshot=path.join(output,'muggle-result.png');
    try{await page.screenshot({path:resultScreenshot,timeout:10000,animations:'disabled'});screenshots.push(resultScreenshot);}catch(error){progress('Full-page screenshot unavailable: '+error.message.split('\n')[0]);}
    await resize(844,390);s=await snapshot();
    close(s.title.x+s.title.width/2,422,'landscape title stays centered');assert.ok(s.title.y>=0&&s.title.y<300,'landscape title fits result stack');
    assert.ok(s.title.x>=0&&s.title.y>=0&&s.title.x+s.title.width<=844&&s.title.y+s.title.height<=390,'landscape title fits the viewport');
    assert.equal(await replay.isVisible(),true);assert.equal(await title.isVisible(),true);
    const boxes=await page.evaluate(()=>['revealTitle','fireScanRank','rankMessage','formalReplay'].map(id=>{const r=document.getElementById(id).getBoundingClientRect();return {id,x:r.x,y:r.y,right:r.right,bottom:r.bottom};}));
    for(const b of boxes)assert.ok(b.x>=0&&b.right<=844&&b.y>=0&&b.bottom<=390,b.id+' fits landscape');
    for(let i=1;i<boxes.length;i++)assert.ok(boxes[i].y>=boxes[i-1].bottom,boxes[i].id+' clears previous row');
    await page.screenshot({path:path.join(output,'muggle-result-landscape.png'),animations:'disabled'});
    progress('PASS pause/orientation preserve the orb clock; the last reflection yields a centered result and enabled actions without an element scan.');
    await click('formalReplay');await click('btnRetryCert');await advance(0);s=await snapshot();
    assert.equal(s.state,'DRAWING');assert.ok(s.atmosphere.every(a=>a>0),'retry restores waiting atmosphere');assert.equal(s.draws,0);assert.equal(s.title.hidden,true);assert.equal(s.replayHidden,true);assert.equal(s.begins,2);assert.ok(s.stable);
    assert.deepEqual(s.cues,[],'retry cannot replay the existing sound before another completed ritual');
    const version=await page.locator('#appVersion').getAttribute('data-version');
    await bounded('service worker ready',page.evaluate(()=>navigator.serviceWorker.ready));await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),null,{polling:50});
    await context.setOffline(true);await page.reload();assert.equal(await page.locator('#appVersion').getAttribute('data-version'),version);
    const cached=await page.evaluate(()=>{const f=new RevealFlow();f.reset(null);return {duration:f.formationDuration,effect:MuggleReveal.duration,recovery:MuggleReveal.sample(MuggleReveal.duration).recovery,draw:typeof MuggleReveal.draw};});
    assert.deepEqual(cached,{duration:D,effect:D,recovery:1,draw:'function'});assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);
    console.log(JSON.stringify({version,screenshots,durationSeconds:(Date.now()-started)/1000,result:'PASS muggle orb after gather, withheld centered result, pause/orientation, stable outcome, retry and offline cache'}));
  }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;server.close();});

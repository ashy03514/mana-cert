/* Real touch merging, automatic completion, retained mixed input and cached code. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require(process.env.MANA_PLAYWRIGHT_MODULE||'C:/Users/ashy0/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const repository=path.resolve(__dirname,'..'),prefix='/mana-cert/',started=Date.now();
const progress=message=>console.log('['+((Date.now()-started)/1000).toFixed(1)+'s] '+message);
const bounded=async(label,task)=>{let timer;try{return await Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Timed out: '+label)),30000);})]);}finally{clearTimeout(timer);}};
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
      window.advanceMerge=milliseconds=>{do{const dt=Math.min(50,milliseconds);milliseconds-=dt;now+=dt;
        const pending=[...callbacks.values()];callbacks.clear();pending.forEach(cb=>cb(now));}while(milliseconds>0);};
    });
    const page=await context.newPage(),errors=[],failures=[];
    page.on('pageerror',error=>errors.push(String(error)));page.on('response',response=>{if(response.status()>=400)failures.push(response.url());});
    await page.goto('http://127.0.0.1:'+server.address().port+prefix+'index.html');
    await page.evaluate(()=>{
      const o=window.mergeObserved={begins:0};
      const begin=ManaResults.Session.prototype.begin;
      ManaResults.Session.prototype.begin=function(...args){const result=begin.apply(this,args);Object.assign(o,{session:this,result,json:JSON.stringify(result),begins:o.begins+1});return result;};
      for(const [Type,method,key] of [[RevealFlow,'step','flow'],[TapStars,'step','stars'],[RevealAtmosphere,'step','atmosphere'],[PortalScene,'down','scene'],[HoldMagic,'step','hold']]){
        const original=Type.prototype[method];Type.prototype[method]=function(...args){o[key]=this;return original.apply(this,args);};
      }
      const capture=RevealGather.prototype.capture;
      RevealGather.prototype.capture=function(source,...args){o.gather=this;o.capture={strokes:source?.strokes?.length||0,particles:(source?.holdParticles||[]).map(p=>({...p}))};return capture.call(this,source,...args);};
      const draw=RevealShockwaves.draw;RevealShockwaves.draw=function(ctx,frame){o.wave=this.sample(frame);return draw.call(this,ctx,frame);};
    });
    const advance=async milliseconds=>{do{const step=Math.min(500,milliseconds);milliseconds-=step;await bounded('advance '+step+'ms',page.evaluate(ms=>advanceMerge(ms),step));}while(milliseconds>0);};
    const click=id=>page.locator('#'+id).click({force:true,noWaitAfter:true});
    const input=(id,value)=>page.locator('#'+id).evaluate((el,value)=>{el.value=String(value);el.dispatchEvent(new Event('input',{bubbles:true}));},value);
    const image=()=>bounded('Canvas capture',page.locator('#particleCanvas').evaluate(c=>c.toDataURL()));
    const output=fs.mkdtempSync(path.join(os.tmpdir(),'mana-tap-merge-')),screenshots=[];
    const save=async name=>{const file=path.join(output,name+'.png');fs.writeFileSync(file,Buffer.from((await image()).split(',')[1],'base64'));screenshots.push(file);};
    const touch=await context.newCDPSession(page);
    const down=(x,y)=>bounded('touchStart',touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]}));
    const move=(x,y)=>bounded('touchMove',touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y,id:1}]}));
    const up=()=>bounded('touchEnd',touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}));
    const cancel=()=>bounded('touchCancel',touch.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]}));
    const tap=async(x,y)=>{await down(x,y);await advance(80);await up();await advance(0);};
    const snapshot=()=>bounded('snapshot',page.evaluate(()=>{
      const o=mergeObserved,f=o.flow;
      return {state:f?.state,source:f?.completionSource,committed:f?.committed,taps:f?.tapCount,energy:f?.energy,needs:f?.needsMoreMagic,elapsed:f?.elapsed,
        stars:o.stars?.stars.map(s=>({x:s.x,y:s.y,charge:s.charge})),limit:o.stars?.maxCharge,links:o.stars?.linkCount,
        ink:o.scene?.trails.strokes.filter(s=>s.points.length>1).length,hold:o.hold?.alpha,wave:o.wave,
        capture:o.capture,orbs:o.gather?.orbs.length,begins:o.begins,
        stable:o.result===o.session?.currentResult&&Object.isFrozen(o.result)&&o.json===JSON.stringify(o.result)};
    }));
    await page.locator('#s_muggle').check({force:true});await click('tab_probabilities');await input('muggleChance',100);await click('btnStart');await advance(0);
    assert.deepEqual(errors,[]);assert.equal(await page.locator('#animLayer').isVisible(),true);assert.equal(await page.locator('#settingsPage').isVisible(),false);
    await tap(150,350);assert.equal((await snapshot()).stars.length,1);progress('First star accepted.');await save('charge-1');await tap(164,352);await advance(2300);
    let s=await snapshot();assert.deepEqual(s.stars,[{x:150,y:350,charge:2}]);assert.equal(s.links,0);assert.equal(s.energy,2);
    assert.equal(s.state,'WAITING');assert.equal(s.needs,true);assert.equal(s.committed,false);assert.equal(s.wave,null);
    const prompt=page.locator('#interactionPrompt');assert.equal(await prompt.isVisible(),true);
    assert.equal(await prompt.locator('[data-prompt-current]').textContent(),'請注入更多魔力');
    progress('PASS two nearby taps merge without bypassing the minimum-energy gate.');
    await down(155,350);await advance(80);await cancel();await advance(0);assert.equal((await snapshot()).stars[0].charge,2);
    await tap(305,515);
    await down(70,610);await move(130,650);await move(205,610);await advance(80);await up();
    await down(265,420);await advance(650);await up();await advance(0);
    for(let charge=3;charge<=7;charge++){
      await tap(150+(charge%2?6:-5),350+(charge%2?3:-4));
      s=await snapshot();assert.equal(s.stars[0].charge,charge);assert.equal(s.stars.length,2);assert.equal(s.links,1);assert.equal(s.committed,false);
      if(charge===4)await save('charge-4');
    }
    assert.ok(s.ink>0);assert.ok(s.hold>0);assert.ok(s.stable);assert.equal(s.begins,1);assert.equal(s.stars[1].charge,1);
    await save('charge-7');
    await page.evaluate(()=>dispatchEvent(new Event('pagehide')));const frozen=await image();await advance(500);assert.equal(await image(),frozen);
    await page.evaluate(()=>dispatchEvent(new Event('pageshow')));await advance(0);s=await snapshot();assert.equal(s.stars[0].charge,7);
    progress('PASS merged growth retains a distant star/link, ink, hold, result and paused charge.');
    await tap(154,348);s=await snapshot();
    assert.equal(s.stars[0].charge,s.limit);assert.equal(s.limit,8);assert.equal(s.source,'autoTap');assert.equal(s.committed,true);assert.equal(s.elapsed,0);assert.equal(s.needs,false);
    assert.equal(s.stars.length,2);assert.equal(s.links,1);assert.equal(s.taps,9);await save('charge-full');
    await tap(150,350);s=await snapshot();assert.equal(s.taps,9);assert.equal(s.stars[0].charge,8,'later touches cannot add charge after auto completion');
    await advance(390);assert.equal((await snapshot()).wave,null); // 80ms rejected tap +390ms =470ms.
    await advance(20);assert.equal((await snapshot()).wave?.id,1);
    await advance(360);assert.equal((await snapshot()).wave?.id,2);
    await advance(850);s=await snapshot();assert.equal(s.state,'GATHER');assert.equal(s.source,'autoTap');assert.ok(s.stable);assert.equal(s.begins,1);
    assert.ok(s.capture.strokes>0,'all retained ink joins the automatic gather');
    assert.ok(s.capture.particles.length>10,'merged energy and held magic contribute actual source particles');assert.ok(s.orbs>2);
    assert.ok(s.capture.particles.some(p=>p.x===150&&p.y===350));assert.ok(s.capture.particles.some(p=>p.x===305&&p.y===515));
    progress('PASS full charge locks input and automatically plays both inward waves before gathering all three input forms.');
    const resultDelay=await page.evaluate(()=>{const flow=mergeObserved.flow;return (flow.gatherDuration+flow.formationDuration+.6)*1000+20;});
    await advance(resultDelay);assert.equal(await page.locator('#formalReplay').isVisible(),true);
    await click('formalReplay');await click('btnRetryCert');await advance(0);s=await snapshot();
    assert.equal(s.state,'DRAWING');assert.equal(s.energy,0);assert.equal(s.taps,0);assert.equal(s.committed,false);assert.deepEqual(s.stars,[]);
    await tap(150,350);s=await snapshot();assert.equal(s.stars[0].charge,1);assert.equal(s.begins,2);assert.ok(s.stable);
    const version=await page.locator('#appVersion').getAttribute('data-version');
    await bounded('service worker ready',page.evaluate(()=>navigator.serviceWorker.ready));
    await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),null,{polling:50});
    await context.setOffline(true);await page.reload();assert.equal(await page.locator('#appVersion').getAttribute('data-version'),version);
    const cached=await page.evaluate(()=>{
      const f=new RevealFlow(),stars=new TapStars();stars.resize(390,844);
      for(let i=0;i<stars.maxCharge;i++){f.down(1,150,350);f.up(1);const star=stars.add(f.lastTap.x,f.lastTap.y);if(star.charge>=stars.maxCharge)f.commitTapCharge();}
      return {count:stars.stars.length,charge:stars.stars[0].charge,source:f.completionSource,committed:f.committed};
    });
    assert.deepEqual(cached,{count:1,charge:8,source:'autoTap',committed:true});assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);
    console.log(JSON.stringify({version,screenshots,durationSeconds:(Date.now()-started)/1000,result:'PASS nearby merge, progressive charge, mixed input, cancellation/pause, automatic waves/gather, locked input, frozen result, retry and offline code'}));
  }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;server.close();});

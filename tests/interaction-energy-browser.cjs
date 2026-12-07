/* Public touch flow, insufficient-energy recovery and offline cache. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require(process.env.MANA_PLAYWRIGHT_MODULE||'C:/Users/ashy0/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const repository=path.resolve(__dirname,'..'),prefix='/mana-cert/';
const started=Date.now();const progress=message=>console.log('['+((Date.now()-started)/1000).toFixed(1)+'s] '+message);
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
      window.advanceEnergy=milliseconds=>{do{const dt=Math.min(50,milliseconds);milliseconds-=dt;now+=dt;
        const pending=[...callbacks.values()];callbacks.clear();pending.forEach(cb=>cb(now));}while(milliseconds>0);};
    });
    const page=await context.newPage(),errors=[],failures=[];
    page.on('pageerror',error=>errors.push(String(error)));page.on('response',response=>{if(response.status()>=400)failures.push(response.url());});
    await page.goto('http://127.0.0.1:'+server.address().port+prefix+'index.html');
    await page.evaluate(()=>{
      const o=window.energyObserved={begins:0};
      const begin=ManaResults.Session.prototype.begin;
      ManaResults.Session.prototype.begin=function(...args){const result=begin.apply(this,args);Object.assign(o,{session:this,result,json:JSON.stringify(result),begins:o.begins+1});return result;};
      for(const [Type,method,key] of [[RevealFlow,'step','flow'],[TapStars,'step','stars'],[RevealAtmosphere,'step','atmosphere'],[PortalScene,'down','scene']]){
        const original=Type.prototype[method];Type.prototype[method]=function(...args){o[key]=this;return original.apply(this,args);};
      }
      const draw=RevealShockwaves.draw;RevealShockwaves.draw=function(ctx,frame){o.wave=this.sample(frame);return draw.call(this,ctx,frame);};
    });
    const advance=async milliseconds=>{do{const step=Math.min(500,milliseconds);milliseconds-=step;await bounded('advance '+step+'ms',page.evaluate(ms=>advanceEnergy(ms),step));}while(milliseconds>0);};
    const click=id=>page.locator('#'+id).click({force:true,noWaitAfter:true});
    const input=(id,value)=>page.locator('#'+id).evaluate((el,value)=>{el.value=String(value);el.dispatchEvent(new Event('input',{bubbles:true}));},value);
    const image=()=>bounded('Canvas capture',page.locator('#particleCanvas').evaluate(c=>c.toDataURL()));
    const touch=await context.newCDPSession(page);
    const down=async(x,y)=>{progress('Touch down '+x+','+y);await bounded('touchStart',touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]}));};
    const move=(x,y)=>touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y,id:1}]});
    const up=async()=>{progress('Touch up');await bounded('touchEnd',touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}));};
    const cancel=()=>touch.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
    const tap=async(x,y)=>{await down(x,y);await advance(80);await up();await advance(0);progress('Tap completed.');};
    const snapshot=()=>bounded('snapshot',page.evaluate(()=>{
      const o=energyObserved,f=o.flow;
      return {state:f?.state,energy:f?.energy,enough:f?.hasEnoughMagic,needs:f?.needsMoreMagic,elapsed:f?.elapsed,waitingElapsed:f?.waitingElapsed,
        source:f?.completionSource,stars:o.stars?.stars.map(s=>({x:s.x,y:s.y})),links:o.stars?.linkCount,
        ink:o.scene?.trails.strokes.filter(s=>s.points.length>1).length,wave:o.wave,
        compression:o.atmosphere?.compression,mistCompression:o.atmosphere?.mistCompression,
        begins:o.begins,stable:o.result===o.session?.currentResult&&Object.isFrozen(o.result)&&o.json===JSON.stringify(o.result)};
    }));
    const prompt=page.locator('#interactionPrompt');
    const blocked=async count=>{
      progress('Checking blocked state.');const s=await snapshot();assert.equal(s.state,'WAITING');assert.equal(s.needs,true);assert.equal(s.enough,false);assert.equal(s.elapsed,2);
      assert.equal(s.wave,null);assert.ok(s.compression<1e-8&&s.mistCompression<1e-8,'insufficient input never contracts the atmosphere');
      assert.ok(s.stable);assert.equal(s.begins,count);assert.equal(await prompt.isVisible(),true);
      assert.equal(await prompt.locator('[data-prompt-current]').textContent(),'請注入更多魔力');
      return s;
    };
    const gather=async count=>{progress('Checking recovery wave timing.');
      await advance(1990);let s=await snapshot();assert.equal(s.state,'WAITING');assert.equal(s.wave,null);assert.equal(s.needs,false);
      await advance(30);s=await snapshot();assert.equal(s.wave?.id,1,'enough input starts the first wave after two seconds');
      await advance(1200);s=await snapshot();assert.equal(s.state,'GATHER');assert.equal(s.enough,true);assert.ok(s.stable);assert.equal(s.begins,count);
    };
    const retry=async()=>{progress('Completing muggle reveal and retrying.');
      const resultDelay=await page.evaluate(()=>{const flow=energyObserved.flow;return (flow.gatherDuration+flow.formationDuration+.6)*1000+20;});
      await advance(resultDelay);assert.equal(await page.locator('#formalReplay').isVisible(),true);
      await click('formalReplay');await click('btnRetryCert');await advance(0);
      const s=await snapshot();assert.equal(s.state,'DRAWING');assert.equal(s.energy,0);assert.deepEqual(s.stars,[]);assert.equal(s.needs,false);
    };
    await page.locator('#s_muggle').check({force:true});await click('tab_probabilities');await input('muggleChance',100);await click('btnStart');await advance(0);
    await tap(100,300);await advance(1990);assert.equal((await snapshot()).needs,false);
    await advance(2010);const first=await blocked(1);assert.equal(first.stars.length,1);progress('One tap blocked and prompt visible.');
    const output=fs.mkdtempSync(path.join(os.tmpdir(),'mana-energy-gate-'));
    const canvasFile=path.join(output,'insufficient-canvas.png');fs.writeFileSync(canvasFile,Buffer.from((await image()).split(',')[1],'base64'));
    await tap(290,350);await advance(4000);let s=await blocked(1);assert.equal(s.stars.length,2);assert.equal(s.links,1);progress('Two taps blocked; completed stars and link remain.');
    await down(190,470);await advance(300);await cancel();await advance(100);s=await snapshot();assert.equal(s.energy,2,'cancelled contact adds no mana');assert.equal(s.stars.length,2);
    await tap(190,470);s=await snapshot();assert.equal(s.energy,3);assert.equal(s.stars.length,3);assert.equal(s.links,3);await gather(1);
    progress('PASS one/two taps block with visible prompt; third tap recovers without rerolling or losing stars.');
    await retry();
    await down(80,420);await move(160,420);await advance(80);await up();await advance(4000);s=await blocked(2);assert.equal(s.ink,1,'the short stroke stays available while blocked');
    const energy=s.energy;await page.evaluate(()=>dispatchEvent(new Event('pagehide')));const frozen=await image();await advance(3000);assert.equal(await image(),frozen);
    await page.evaluate(()=>dispatchEvent(new Event('pageshow')));await advance(0);assert.equal((await snapshot()).energy,energy,'completed mana survives lifecycle cancellation');
    await tap(100,300);await tap(290,350);await gather(2);progress('PASS short stroke blocks, lifecycle pause preserves mana and added taps recover.');await retry();
    await down(200,420);await advance(500);await up();await advance(4000);s=await blocked(3);assert.ok(s.energy>0&&s.energy<3,'a brief hold contributes but cannot finish alone');
    await down(200,420);await advance(1850);await up();s=await snapshot();assert.equal(s.enough,true);assert.equal(s.needs,false);await gather(3);progress('PASS brief hold blocks and longer hold recovers.');await retry();
    await tap(100,300);await down(80,420);await move(160,420);await advance(80);await up();await down(250,450);await advance(900);await up();
    s=await snapshot();assert.equal(s.enough,true);assert.equal(s.stars.length,1);assert.equal(s.ink,1);await gather(4);
    progress('PASS short stroke/brief hold stay blocked, pause/cancel preserve only completed mana, mixed gestures qualify, retry clears energy.');
    const version=await page.locator('#appVersion').getAttribute('data-version');
    await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),null,{polling:50});
    await context.setOffline(true);await page.reload();assert.equal(await page.locator('#appVersion').getAttribute('data-version'),version);
    const cached=await page.evaluate(()=>{const f=new RevealFlow();f.down(1,20,20);f.up(1);for(let i=0;i<100;i++)f.step(.05);return {blocked:f.needsMoreMagic,state:f.state,text:InteractionPrompt.copy.insufficient};});
    assert.deepEqual(cached,{blocked:true,state:'WAITING',text:'請注入更多魔力'});assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);
    console.log(JSON.stringify({version,canvasFile,durationSeconds:(Date.now()-started)/1000,result:'PASS insufficient prompt, all low-input examples, accumulated mixed mana, recovery, immutable result, pause/cancel/retry, two-second timing and offline cache'}));
  }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;server.close();});



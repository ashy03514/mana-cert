/* Real touch input, production Canvas and offline code; device feel is separate. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require(process.env.MANA_PLAYWRIGHT_MODULE||'C:/Users/ashy0/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const repository=path.resolve(__dirname,'..'),prefix='/mana-cert/';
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
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.MANA_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',
      args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
    const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true});
    await context.addInitScript(()=>{
      let now=0,serial=0;const callbacks=new Map();
      Object.defineProperty(performance,'now',{configurable:true,value:()=>now});
      window.requestAnimationFrame=callback=>{callbacks.set(++serial,callback);return serial;};
      window.cancelAnimationFrame=id=>callbacks.delete(id);
      window.advanceTapStyle=milliseconds=>{
        do{const dt=Math.min(50,milliseconds);milliseconds-=dt;now+=dt;
          const pending=[...callbacks.values()];callbacks.clear();pending.forEach(callback=>callback(now));
        }while(milliseconds>0);
      };
    });
    const page=await context.newPage(),errors=[],failures=[];
    page.on('pageerror',error=>errors.push(String(error)));
    page.on('response',response=>{if(response.status()>=400)failures.push(response.url());});
    await page.goto('http://127.0.0.1:'+server.address().port+prefix+'index.html');
    const advance=async milliseconds=>{
      do{const step=Math.min(500,milliseconds);milliseconds-=step;
        await page.evaluate(ms=>window.advanceTapStyle(ms),step);
      }while(milliseconds>0);
    };
    const click=id=>page.locator('#'+id).click({force:true,noWaitAfter:true});
    const input=(id,value)=>page.locator('#'+id).evaluate((element,value)=>{
      element.value=String(value);element.dispatchEvent(new Event('input',{bubbles:true}));
    },value);
    const image=()=>page.locator('#particleCanvas').evaluate(canvas=>canvas.toDataURL());
    await page.evaluate(()=>{
      const o=window.tapStyle={begins:0};
      const begin=ManaResults.Session.prototype.begin;
      ManaResults.Session.prototype.begin=function(...args){
        const result=begin.apply(this,args);Object.assign(o,{session:this,result,json:JSON.stringify(result),begins:o.begins+1});return result;
      };
      for(const [Type,method,key] of [[TapStars,'step','stars'],[RevealFlow,'step','flow'],[HoldMagic,'step','hold'],[PortalScene,'down','scene']]){
        const original=Type.prototype[method];Type.prototype[method]=function(...args){o[key]=this;return original.apply(this,args);};
      }
      const draw=RevealShockwaves.draw;
      RevealShockwaves.draw=function(ctx,frame){o.wave=this.sample(frame);return draw.call(this,ctx,frame);};
    });
    const snapshot=()=>page.evaluate(()=>{
      const o=window.tapStyle;
      return {state:o.flow?.state,elapsed:o.flow?.elapsed,stars:o.stars?.stars.map(s=>({x:s.x,y:s.y,color:s.color})),links:o.stars?.linkCount,
        hold:o.flow?.holdFrame,holdAlpha:o.hold?.alpha,ink:o.scene?.trails.strokes.filter(s=>s.points.length>1).length,
        begins:o.begins,wave:o.wave,stable:o.result===o.session?.currentResult&&Object.isFrozen(o.result)&&o.json===JSON.stringify(o.result)};
    });
    await click('tab_effects');
    for(let i=0;i<await page.locator('#effect_starPalette input[type=color]').count();i++)await input('effect_starPalette_'+i,'#ff0000');
    await click('tab_switches');await page.locator('#s_muggle').check({force:true});
    await click('tab_probabilities');await input('muggleChance',100);await click('btnStart');await advance(0);
    const touch=await context.newCDPSession(page);
    const down=(x,y)=>touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
    const move=(x,y)=>touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y,id:1}]});
    const up=()=>touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    const points=[[95,280],[295,320],[195,500]];
    for(const [x,y] of points){await down(x,y);await advance(80);await up();await advance(200);}
    let s=await snapshot();assert.equal(s.stars.length,3);assert.equal(s.links,3);assert.equal(s.ink,0);
    assert.deepEqual(s.stars,points.map(([x,y])=>({x,y,color:'#ffffff'})),'ambient red palette never tints contact flares');
    assert.equal(s.begins,1);assert.ok(s.stable);
    const isolated=await page.evaluate(()=>{
      const field=tapStyle.stars,c=document.createElement('canvas');c.width=field.width;c.height=field.height;
      const ctx=c.getContext('2d',{willReadFrequently:true});field.draw(ctx);
      const pixels=ctx.getImageData(0,0,c.width,c.height).data;let painted=0,tinted=0;
      for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]>4){painted++;if(pixels[i]!==pixels[i+1]||pixels[i]!==pixels[i+2])tinted++;}
      return {painted,tinted,particles:field.captureParticles().map(p=>p.color),cores:field.stars.map(s=>ctx.getImageData(s.x,s.y,1,1).data[3])};
    });
    assert.ok(isolated.painted>100);assert.equal(isolated.tinted,0);assert.ok(isolated.cores.every(a=>a>180));
    assert.ok(isolated.particles.every(color=>color==='#ffffff'));
    const output=fs.mkdtempSync(path.join(os.tmpdir(),'mana-tap-star-style-'));
    const save=async name=>{const file=path.join(output,name+'.png');fs.writeFileSync(file,Buffer.from((await image()).split(',')[1],'base64'));return file;};
    const screenshots=[await save('stars')];
    await advance(1790);s=await snapshot();assert.equal(s.state,'WAITING');assert.equal(s.wave,null,'two-second quiet window remains free of inward waves');
    await down(65,570);await move(130,600);await move(235,565);await advance(100);await up();
    await down(275,430);await advance(700);s=await snapshot();
    assert.equal(s.state,'DRAWING');assert.ok(s.hold.active&&s.holdAlpha>0);assert.equal(s.stars.length,3);assert.equal(s.links,3);assert.ok(s.ink>0);
    screenshots.push(await save('mixed'));assert.ok(s.stable);assert.equal(s.begins,1);
    await up();await page.evaluate(()=>dispatchEvent(new Event('pagehide')));const frozen=await image();await advance(700);
    assert.equal(await image(),frozen,'background pause freezes production Canvas');
    await page.evaluate(()=>dispatchEvent(new Event('pageshow')));await advance(0);
    const version=await page.locator('#appVersion').getAttribute('data-version');
    await page.evaluate(()=>navigator.serviceWorker.ready);
    await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),null,{polling:50});
    await context.setOffline(true);await page.reload();
    assert.equal(await page.locator('#appVersion').getAttribute('data-version'),version);
    assert.equal(await page.evaluate(()=>{const stars=new TapStars(undefined,{starPalette:['#ff0000']});return stars.add(.5,.5).color;}),'#ffffff');
    assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);
    console.log(JSON.stringify({version,screenshots,result:'PASS real taps and white soft flares, white connections/capture, mixed brush/hold, quiet timing, frozen result, pause and offline cache'}));
  }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;server.close();});

'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require(process.env.MANA_PLAYWRIGHT_MODULE||'C:/Users/ashy0/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.MANA_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 const page=await browser.newPage();await page.setContent('<canvas id="c"></canvas>');
 await page.addScriptTag({path:path.resolve(__dirname,'../js/mana-orb-renderer.js')});
 const result=await page.evaluate(()=>{
 const r=new ManaOrbRenderer(document.querySelector('canvas'),{transparent:true});r.resize(390,844);
 const capture=t=>{r.render(t);const gl=r.gl,p=new Uint8Array(r.canvas.width*r.canvas.height*4);gl.readPixels(0,0,r.canvas.width,r.canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,p);let visible=0;for(let i=3;i<p.length;i+=4)if(p[i])visible++;return {visible,corner:p[3],error:gl.getError(),pixels:p};};
 const start=capture(0),orb=capture(1.3),burst=capture(4.273333),back=capture(1.3),end=capture(r.duration);
 const equal=orb.pixels.every((v,i)=>v===back.pixels[i]);r.dispose();
 return {start:start.visible,orb:orb.visible,burst:burst.visible,end:end.visible,corner:orb.corner,equal,errors:[start.error,orb.error,burst.error,back.error,end.error]};
 });
 assert.equal(result.start,0);assert.equal(result.end,0);assert.ok(result.orb>1000);assert.ok(result.burst>result.orb);assert.equal(result.corner,0);assert.equal(result.equal,true);assert.deepEqual(result.errors,[0,0,0,0,0]);console.log('PASS transparent orb: real WebGL colour/dust, clean endpoints, no opaque backdrop, deterministic rewind, zero GL errors.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

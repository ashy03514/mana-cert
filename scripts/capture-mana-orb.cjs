/* Capture the isolated purple-orb study. This loads only previews/mana-orb/orb.js;
 * it does not open the app, register a worker, or touch any audio/result state. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const {chromium}=require(process.env.MANA_PLAYWRIGHT_MODULE||'C:/Users/ashy0/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const {createCanvas,loadImage,GlobalFonts}=require(process.env.MANA_CANVAS_MODULE||'C:/Users/ashy0/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
const python=process.env.MANA_PYTHON||'C:/Users/ashy0/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe';
const repository=path.resolve(__dirname,'..'),args=process.argv.slice(2);
const option=(name,fallback)=>{const i=args.indexOf(name);return i<0?fallback:args[i+1];};
const width=Math.max(240,Math.min(1000,Number(option('--width',360))||360));
const height=Math.max(240,Math.min(1200,Number(option('--height',600))||600));
const fps=Math.max(10,Math.min(30,Number(option('--fps',25))||25));
const output=path.resolve(repository,option('--output','artifacts/mana-orb-preview'));
const stillsOnly=args.includes('--stills'),sampleOnly=args.includes('--sample');
const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'mana-orb-preview-'));
const started=Date.now(),progress=message=>console.log('['+((Date.now()-started)/1000).toFixed(1)+'s] '+message);
if(fs.existsSync('C:/Windows/Fonts/msjh.ttc'))GlobalFonts.registerFromPath('C:/Windows/Fonts/msjh.ttc','Microsoft JhengHei');
fs.mkdirSync(path.dirname(output),{recursive:true});
async function sheet(times,columns,cell,suffix,capture,labels=null){
  const caption=34,sheet=createCanvas(cell*columns,(cell+caption)*Math.ceil(times.length/columns)),ctx=sheet.getContext('2d');
  ctx.fillStyle='#080915';ctx.fillRect(0,0,sheet.width,sheet.height);
  for(let i=0;i<times.length;i++){
    const frame=await loadImage(await capture(times[i])),unit=Math.min(width,height),x=i%columns*cell,y=Math.floor(i/columns)*(cell+caption);
    ctx.drawImage(frame,(width-unit)/2,(height-unit)/2,unit,unit,x,y,cell,cell);
    ctx.fillStyle='#ddd3f0';ctx.font='14px "Microsoft JhengHei", sans-serif';ctx.textAlign='center';
    ctx.fillText(labels?.[i]||times[i].toFixed(2)+' s',x+cell/2,y+cell+23);
  }
  fs.writeFileSync(output+suffix+'.png',sheet.toBuffer('image/png'));
}
(async()=>{
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.MANA_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',
      args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
    const errors=[];page.on('pageerror',error=>errors.push(String(error)));
    await page.setContent('<!doctype html><meta charset="utf-8"><canvas id="orb"></canvas>');
    await page.addScriptTag({path:path.join(repository,'previews/mana-orb/orb.js')});
    const timeline=await page.evaluate(({width,height})=>{
      window.orbStudy=new ManaOrbPreview(document.getElementById('orb'));
      orbStudy.resize(width,height);
      window.captureSurface=document.createElement('canvas');captureSurface.width=width;captureSurface.height=height;
      const duration=Number(orbStudy.duration||ManaOrbPreview.duration)||6.533333333333333;
      const end=typeof ManaOrbPreview.sample==='function'?ManaOrbPreview.sample(duration):null;
      const burstAge=Number(end?.burstAge);
      return {duration,explosionAt:Number.isFinite(burstAge)&&burstAge>0?duration-burstAge:4.153333333333333};
    },{width,height});
    const {duration,explosionAt}=timeline;
    const frameCache=new Map(),timings=[];
    const capture=async time=>{
      const key=time.toFixed(5);if(frameCache.has(key))return frameCache.get(key);
      const data=await page.evaluate(time=>{
        const started=performance.now(),result=orbStudy.render(time);
        if(result===false)throw Error('Orb renderer did not produce a frame');
        if(orbStudy.gl){const error=orbStudy.gl.getError();if(error!==orbStudy.gl.NO_ERROR)throw Error('WebGL error 0x'+error.toString(16)+' at '+time+' s');}
        const ctx=captureSurface.getContext('2d');ctx.fillStyle='#080915';ctx.fillRect(0,0,captureSurface.width,captureSurface.height);
        ctx.drawImage(document.getElementById('orb'),0,0,captureSurface.width,captureSurface.height);
        const image=captureSurface.toDataURL('image/png');
        return {image,ms:performance.now()-started};
      },time);
      const buffer=Buffer.from(data.image.split(',')[1],'base64');frameCache.set(key,buffer);timings.push(data.ms);return buffer;
    };
    progress('Renderer loaded, duration '+duration+' s; explosion '+explosionAt+' s.');
    if(sampleOnly){
      const value=Number(option('--time',1.3)),time=Number.isFinite(value)?Math.max(0,Math.min(duration,value)):1.3;
      fs.writeFileSync(output+'-sample.png',await capture(time));
      if(errors.length)throw Error(errors.join('\n'));
      progress(JSON.stringify({sample:output+'-sample.png',time,frameMillis:timings[0],errors}));return;
    }
    await sheet([.10,.35,.70,1.30,3.30,explosionAt+.06,explosionAt+.25,explosionAt+.85].map(t=>Math.min(t,duration)),4,300,'-frames',capture);
    progress('Eight-stage contact sheet ready.');
    const burstOffsets=[-.10,0,.06,.12,.20,.40,.80,1.20];
    await sheet(burstOffsets.map(t=>Math.max(0,Math.min(duration,explosionAt+t))),4,300,'-burst',capture,
      burstOffsets.map(t=>t<0?'爆散前 '+(-t).toFixed(2)+' s':'爆散 +'+t.toFixed(2)+' s'));
    progress('Eight-frame explosion close-up ready.');
    await sheet(Array.from({length:21},(_,i)=>i*duration/20),7,200,'-motion',capture);
    progress('Complete temporal contact sheet ready.');
    if(!stillsOnly){
      const frameCount=Math.ceil((duration+.4)*fps)+1;
      for(let i=0;i<frameCount;i++){
        fs.writeFileSync(path.join(temporary,String(i).padStart(4,'0')+'.png'),await capture(Math.min(duration,i/fps)));
        if(i%25===0)progress('Captured '+(i+1)+' / '+frameCount+' frames.');
      }
      // One shared palette prevents changing quantization from adding flicker.
      const encode=String.raw`
import sys, pathlib
from PIL import Image
folder, output, fps = pathlib.Path(sys.argv[1]), sys.argv[2], int(sys.argv[3])
frames = [Image.open(p).convert('RGB') for p in sorted(folder.glob('*.png'))]
samples = frames[::max(1, len(frames)//16)]
atlas = Image.new('RGB', (frames[0].width, frames[0].height*len(samples)))
for i, frame in enumerate(samples): atlas.paste(frame, (0, frames[0].height*i))
palette = atlas.quantize(colors=256, method=Image.Quantize.MEDIANCUT)
quantized = [frame.quantize(palette=palette, dither=Image.Dither.NONE) for frame in frames]
quantized[0].save(output, save_all=True, append_images=quantized[1:], duration=round(1000/fps), loop=0, optimize=False, disposal=1)
`;
      const encoded=spawnSync(python,['-c',encode,temporary,output+'.gif',String(fps)],{encoding:'utf8'});
      if(encoded.status!==0)throw Error('GIF encoding failed: '+encoded.stderr);
    }
    if(errors.length)throw Error(errors.join('\n'));
    timings.sort((a,b)=>a-b);
    progress(JSON.stringify({gif:stillsOnly?null:output+'.gif',contactSheet:output+'-frames.png',burstSheet:output+'-burst.png',motionSheet:output+'-motion.png',width,height,fps,duration,explosionAt,
      frames:frameCache.size,frameMillis:{median:timings[Math.floor(timings.length/2)],max:timings.at(-1)},frameDirectory:temporary,errors}));
  }finally{if(browser)await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

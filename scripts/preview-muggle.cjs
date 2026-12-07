/* Render the complete no-element visual against the application's actual
 * portal atmosphere. This development preview never starts audio or a result
 * session. Canvas frames are encoded into one looping GIF for timing review. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const canvasModule=process.env.MANA_CANVAS_MODULE||'C:/Users/ashy0/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas';
const {createCanvas,Path2D,GlobalFonts}=require(canvasModule);
const python=process.env.MANA_PYTHON||'C:/Users/ashy0/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe';
const repository=path.resolve(__dirname,'..');
const args=process.argv.slice(2),option=(name,fallback)=>{const i=args.indexOf(name);return i<0?fallback:args[i+1];};
const stillsOnly=args.includes('--stills');
const width=Math.max(240,Math.min(844,Number(option('--width',390))||390));
const height=Math.max(240,Math.min(1200,Number(option('--height',844))||844));
const fps=25,dwell=.8,fade=.6;
const output=path.resolve(repository,option('--output','artifacts/muggle-v179-preview'));
const factory=()=>createCanvas(1,1);
globalThis.Path2D=Path2D;
globalThis.document={createElement(tag){if(tag!=='canvas')throw Error('Unexpected preview element: '+tag);return factory();}};
if(fs.existsSync('C:/Windows/Fonts/msjh.ttc'))GlobalFonts.registerFromPath('C:/Windows/Fonts/msjh.ttc','Microsoft JhengHei');
for(const module of ['config','effect-settings','ribbon-renderer','finger-trails','portal-scene','muggle-reveal'])require('../js/'+module+'.js');
const canvas=createCanvas(width,height),ctx=canvas.getContext('2d');
const portal=new PortalScene(ctx,width,height,factory);
const target={x:width/2,y:height/2};
const clamp=n=>Math.max(0,Math.min(1,n));
function render(time){
  // Match the host's slow reveal atmosphere and use the production transform.
  portal.time=7+time*.35;portal.orbitTime=7+time*.35;portal.positionPools();
  const sample=MuggleReveal.sample(time);
  portal.draw(null,{trails:false,dim:.16*(1-sample.recovery),
    transform:(q,kind)=>MuggleReveal.point(q,kind,width,height,target,time)});
  MuggleReveal.draw(ctx,{width,height,target,elapsed:time,createCanvas:factory});
  if(time>=MuggleReveal.duration){
    ctx.save();ctx.globalAlpha=clamp((time-MuggleReveal.duration)/fade);
    ctx.font='23px "Microsoft JhengHei", sans-serif';ctx.fillStyle='#dde2e9';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('未顯現屬性',target.x,target.y);ctx.restore();
  }
  return canvas;
}
const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'mana-muggle-preview-'));
fs.mkdirSync(path.dirname(output),{recursive:true});
const duration=MuggleReveal.duration+fade+dwell,frameCount=Math.ceil(duration*fps)+1;
for(let i=0;!stillsOnly&&i<frameCount;i++){
  const frame=render(i/fps);
  fs.writeFileSync(path.join(temporary,String(i).padStart(4,'0')+'.png'),frame.toBuffer('image/png'));
}
function contactSheet(times,columns,cell,suffix){
  const caption=38,sheet=createCanvas(cell*columns,(cell+caption)*Math.ceil(times.length/columns)),sc=sheet.getContext('2d');
  sc.fillStyle='#070811';sc.fillRect(0,0,sheet.width,sheet.height);
  times.forEach((time,i)=>{
    const x=i%columns*cell,y=Math.floor(i/columns)*(cell+caption),frame=render(time),unit=Math.min(width,height);
    sc.drawImage(frame,(width-unit)/2,(height-unit)/2,unit,unit,x,y,cell,cell);
    sc.fillStyle='#dce0e8';sc.font='14px "Microsoft JhengHei", sans-serif';sc.textAlign='center';
    sc.fillText(time.toFixed(2)+' s · '+MuggleReveal.sample(time).phase,x+cell/2,y+cell+25);
  });
  fs.writeFileSync(output+suffix+'.png',sheet.toBuffer('image/png'));
}
contactSheet([.2,.5,.85,1.15,1.45,1.85,2.2,2.6],4,300,'-frames');
contactSheet(Array.from({length:21},(_,i)=>i*MuggleReveal.duration/20),7,200,'-motion');
if(stillsOnly){console.log(JSON.stringify({contactSheet:output+'-frames.png',motionSheet:output+'-motion.png',effectDuration:MuggleReveal.duration,width,height}));process.exit(0);}
const code=String.raw`
import sys, pathlib
from PIL import Image
folder, output, fps = pathlib.Path(sys.argv[1]), sys.argv[2], int(sys.argv[3])
paths = sorted(folder.glob('*.png'))
frames = [Image.open(p).convert('RGB') for p in paths]
# Share one palette across all frames so the quiet atmosphere cannot flicker
# from frame-specific colour quantization.
samples = frames[::max(1, len(frames)//12)]
atlas = Image.new('RGB', (frames[0].width, frames[0].height*len(samples)))
for i, frame in enumerate(samples): atlas.paste(frame, (0, frames[0].height*i))
palette = atlas.quantize(colors=256, method=Image.Quantize.MEDIANCUT)
quantized = [frame.quantize(palette=palette, dither=Image.Dither.NONE) for frame in frames]
quantized[0].save(output, save_all=True, append_images=quantized[1:], duration=round(1000/fps), loop=0, optimize=False, disposal=1)
`;
const encoded=spawnSync(python,['-c',code,temporary,output+'.gif',String(fps)],{encoding:'utf8'});
if(encoded.status!==0)throw Error('GIF encoding failed: '+encoded.stderr);
console.log(JSON.stringify({gif:output+'.gif',contactSheet:output+'-frames.png',motionSheet:output+'-motion.png',frames:frameCount,fps,duration,effectDuration:MuggleReveal.duration,width,height,frameDirectory:temporary}));

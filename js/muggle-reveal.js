/* Formal no-element presentation, sharing the approved preview renderer. */
(function(root){
  'use strict';
  const DURATION=8-2.2+2.2/3,renderers=new WeakMap();
  const smooth=v=>{const x=Math.max(0,Math.min(1,v));return x*x*(3-2*x);};
  function sample(elapsed=0){
    const time=Number.isFinite(elapsed)?Math.max(0,elapsed):0;
    const s=root.ManaOrbRenderer.sample(time);
    return {...s,time,recovery:smooth(time/.65),complete:time>=DURATION,phase:time>=DURATION?'未顯現屬性':s.phase};
  }
  function point(q,kind,width,height,target,elapsed){
    // The host uses this only from FORM through the held result. Keep the
    // portal's base backdrop, but do not restore its waiting mist/dots/stars.
    // DRAWING and GATHER retain their own transforms, including after retry.
    return {x:q.x,y:q.y,scale:1,alpha:0};
  }
  function draw(ctx,{width,height,elapsed=0}={}){
    if(!ctx||!(width>0)||!(height>0)||!Number.isFinite(width)||!Number.isFinite(height))return false;
    const s=sample(elapsed);if(s.complete||s.time<=0)return false;
    let entry=renderers.get(ctx.canvas);
    if(!entry){
      try{entry={renderer:new root.ManaOrbRenderer(document.createElement('canvas'),{transparent:true})};}
      catch(error){entry={error:String(error)};console.error('Mana orb renderer:',error);}
      renderers.set(ctx.canvas,entry);
    }
    ctx.save();
    try{
      ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
      if(entry.renderer){
        entry.renderer.resize(width,height);
        if(entry.renderer.render(s.time))ctx.drawImage(entry.renderer.canvas,0,0,width,height);
      }else{
        // A quiet fallback keeps the reveal usable when WebGL is unavailable.
        const r=Math.min(width,height)*s.radius/3.15,g=ctx.createRadialGradient(width/2,height/2,0,width/2,height/2,Math.max(1,r));
        g.addColorStop(0,'rgba(185,131,232,'+s.opacity*.7+')');g.addColorStop(1,'rgba(143,115,224,0)');
        ctx.fillStyle=g;ctx.fillRect(width/2-r,height/2-r,r*2,r*2);
      }
      return true;
    }finally{ctx.restore();}
  }
  root.MuggleReveal=Object.freeze({duration:DURATION,sample,point,draw});
})(globalThis);

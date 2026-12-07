/* A quiet no-element ending, driven only by RevealFlow's presentation clock.
 * Hollow glass, two faint responses, silver dust, then a clean result space. */
(function(root){
  'use strict';
  const DURATION=1.8,TAU=Math.PI*2,DUST_COUNT=64;
  const clamp=v=>Math.max(0,Math.min(1,v));
  const smooth=v=>{const x=clamp(v);return x*x*(3-2*x);};
  const seed=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
  const finite=(n,fallback)=>Number.isFinite(n)?n:fallback;
  const response=(time,centre)=>1-smooth(Math.abs(time-centre)/.14);
  function sample(elapsed=0){
    const time=Math.max(0,finite(elapsed,0));
    const form=smooth(time/.25),pulse=response(time,.45)+response(time,.85);
    const dissolve=smooth((time-.98)/.4),recovery=smooth(time/DURATION);
    const dust=smooth((time-.98)/.12)*(1-smooth((time-1.4)/.35));
    const lastDot=smooth((time-1.4)/.12)*(1-smooth((time-1.58)/.22));
    return {time,form,pulse,dissolve,recovery,dust,lastDot,
      rim:form*(1-dissolve),complete:time>=DURATION,
      phase:time<.25?'微光成形':time<.98?'共鳴探尋':time<1.5?'光塵散去':time<DURATION?'餘光消逝':'未顯現屬性'};
  }
  function point(q,kind,width,height,target,elapsed=0){
    const w=Math.max(0,finite(width,0)),h=Math.max(0,finite(height,0));
    const cx=finite(target?.x,w*.5),cy=finite(target?.y,h*.5);
    const x=finite(q?.x,cx),y=finite(q?.y,cy),s=sample(elapsed);
    if(s.complete)return {x,y,scale:1,alpha:1};
    const dx=x-cx,dy=y-cy,unit=Math.max(1,Math.min(w,h));
    const nearby=Math.exp(-(dx*dx+dy*dy)/(unit*unit*.32));
    const breath=s.pulse*(kind==='mist'?.025:.012)*nearby*(1-s.recovery);
    const spread=s.recovery+breath;
    return {x:cx+dx*spread,y:cy+dy*spread,scale:.15+.85*s.recovery,alpha:s.recovery};
  }
  function draw(ctx,{width,height,target,elapsed=0}={}){
    if(!ctx||!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return false;
    const s=sample(elapsed);if(s.time<=0||s.complete)return false;
    const unit=Math.min(width,height),scale=Math.max(.6,Math.min(2,unit/390));
    const cx=finite(target?.x,width*.5),cy=finite(target?.y,height*.5);
    const radius=unit*.105*(.68+.32*s.form)*(1+.045*s.pulse);
    ctx.save();
    try{
      ctx.globalCompositeOperation='source-over';ctx.lineCap='round';
      if(s.rim>.001){
        // The inside is genuinely transparent. Only a narrow annular bloom
        // and curved reflections describe the glass surface.
        const outer=radius*1.22;
        const rim=ctx.createRadialGradient(cx,cy,radius*.72,cx,cy,outer);
        rim.addColorStop(0,'rgba(255,255,255,0)');
        rim.addColorStop(.36,'rgba(255,255,255,.015)');
        rim.addColorStop(.54,'rgba(255,255,255,.15)');
        rim.addColorStop(.57,'rgba(255,255,255,.42)');
        rim.addColorStop(.61,'rgba(255,255,255,.12)');
        rim.addColorStop(1,'rgba(255,255,255,0)');
        ctx.globalAlpha=s.rim*(.72+.25*s.pulse);ctx.fillStyle=rim;
        ctx.fillRect(cx-outer,cy-outer,outer*2,outer*2);
        ctx.strokeStyle='#eeeeee';ctx.lineWidth=1.1*scale;
        ctx.globalAlpha=s.rim*(.4+.22*s.pulse);
        ctx.beginPath();ctx.arc(cx,cy,radius,Math.PI*1.08,Math.PI*1.76);ctx.stroke();
        ctx.globalAlpha=s.rim*.2;ctx.lineWidth=.75*scale;
        ctx.beginPath();ctx.arc(cx,cy,radius*.96,-.05,Math.PI*.45);ctx.stroke();
        ctx.globalAlpha=s.rim*(.14+.1*s.pulse);ctx.lineWidth=2.6*scale;
        ctx.beginPath();ctx.ellipse(cx-radius*.08,cy-radius*.07,radius*.83,radius*.91,-.22,Math.PI*1.13,Math.PI*1.39);ctx.stroke();
        // A small edge reflection, never a filled luminous centre.
        const a=Math.PI*1.28,gx=cx+Math.cos(a)*radius,gy=cy+Math.sin(a)*radius;
        ctx.globalAlpha=s.rim*(.5+.18*s.pulse);ctx.fillStyle='#ffffff';
        ctx.beginPath();ctx.ellipse(gx,gy,2.1*scale,.7*scale,a+Math.PI/2,0,TAU);ctx.fill();
      }
      if(s.dust>.001){
        const base=unit*.105;
        ctx.fillStyle='#e2e2e2';ctx.strokeStyle='#f2f2f2';ctx.lineWidth=.5*scale;
        for(let i=0;i<DUST_COUNT;i++){
          const lane=seed(i+17),born=.98+lane*.16,age=s.time-born;
          if(age<=0)continue;
          const life=.43+seed(i+81)*.31,p=clamp(age/life);
          if(p>=1)continue;
          const angle=i*2.39996323+seed(i+2)*.2;
          const spread=base*(1+.42*p)+unit*.028*p*seed(i+44);
          const x=cx+Math.cos(angle)*spread+Math.sin(angle*2+p*2)*unit*.008*p;
          const y=cy+Math.sin(angle)*spread+unit*(.065+.07*lane)*p*p;
          const alpha=s.dust*smooth(age/.055)*(1-smooth((p-.3)/.7))*(.35+.45*lane);
          const size=(.65+seed(i+115)*.9)*scale*(1-.45*p);
          ctx.globalAlpha=alpha;
          ctx.beginPath();ctx.arc(x,y,size,0,TAU);ctx.fill();
          if(i%5===0){
            ctx.globalAlpha=alpha*.4;ctx.beginPath();ctx.moveTo(x,y-size*3);ctx.lineTo(x,y+size);ctx.stroke();
          }
        }
      }
      if(s.lastDot>.001){
        const radius=8*scale,glow=ctx.createRadialGradient(cx,cy,0,cx,cy,radius);
        glow.addColorStop(0,'rgba(255,255,255,.8)');glow.addColorStop(.18,'rgba(255,255,255,.28)');glow.addColorStop(1,'rgba(255,255,255,0)');
        ctx.globalAlpha=s.lastDot*.75;ctx.fillStyle=glow;ctx.fillRect(cx-radius,cy-radius,radius*2,radius*2);
        ctx.fillStyle='#eeeeee';ctx.globalAlpha=s.lastDot*.8;
        ctx.beginPath();ctx.arc(cx,cy,Math.max(.3,1.1*scale*s.lastDot),0,TAU);ctx.fill();
      }
      return true;
    }finally{ctx.restore();}
  }
  root.MuggleReveal=Object.freeze({duration:DURATION,sample,point,draw});
})(globalThis);

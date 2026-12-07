/* No element takes shape: seven pieces of colourless glass almost assemble,
 * hesitate, then lose their attraction. All motion uses the presentation clock.
 * Geometry is projected in 3D; each facet refracts the current portal image. */
(function(root){
  'use strict';
  const DURATION=2.6;
  const clamp=v=>Math.max(0,Math.min(1,v));
  const smooth=v=>{const x=clamp(v);return x*x*(3-2*x);};
  const finite=(n,fallback)=>Number.isFinite(n)?n:fallback;
  const seed=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
  const surfaces=new WeakMap();
  // Unequal pieces, not a radial ring. The rear fragment is offset from the
  // opening, so the near-assembled core never becomes a closed solid.
  const pieces=[
    {p:[-.088,-.071,-.065],r:.092,stretch:.92,rot:[-.38,.42,-.55],depth:.015,
      outline:[[-1.18,.22],[-.54,-.88],[.70,-.48],[.91,.23],[.21,.72]]},
    {p:[.044,-.099,.045],r:.091,stretch:1.15,rot:[.35,-.48,.28],depth:.018,
      outline:[[-.48,-1.24],[.13,-1.56],[.66,.31],[.05,.94],[-.61,.43]]},
    {p:[.128,-.014,-.028],r:.084,stretch:1.23,rot:[-.5,-.5,.4],depth:.014,
      outline:[[-.95,-.55],[.10,-1.08],[.69,-.05],[.26,1.04]]},
    {p:[.066,.105,.092],r:.084,stretch:1.12,rot:[.43,.48,-.38],depth:.017,
      outline:[[-.25,-.85],[.82,-.35],[.36,1.10],[-.75,.35]]},
    {p:[-.059,.099,-.018],r:.103,stretch:.85,rot:[-.38,.24,-.22],depth:.019,
      outline:[[-.93,-.16],[-.20,-.77],[.89,-.33],[.58,.41],[-.32,1.01]]},
    {p:[-.146,.018,.064],r:.063,stretch:1.25,rot:[.28,.55,.17],depth:.014,
      outline:[[-.52,-1.17],[.53,-.72],[.70,.02],[-.17,1.25]]},
    {p:[-.016,-.007,-.132],r:.060,stretch:.91,rot:[-.52,-.25,-.75],depth:.013,
      outline:[[-.94,-.19],[.11,-.82],[.76,.21],[-.34,.64]]}
  ];
  function sample(elapsed=0){
    const time=Math.max(0,finite(elapsed,0));
    const form=smooth(time/1.05),release=smooth((time-1.28)/1.05);
    const dissolve=smooth((time-1.72)/.88);
    const recovery=smooth(time/.62)*(1-.13*form*(1-release));
    return {time,form,release,dissolve,recovery,complete:time>=DURATION,
      phase:time<1.05?'魔力構形':time<1.32?'共鳴探尋':time<2.25?'魔力逸散':time<DURATION?'餘光消逝':'未顯現屬性'};
  }
  function point(q,kind,width,height,target,elapsed=0){
    const w=Math.max(0,finite(width,0)),h=Math.max(0,finite(height,0));
    const cx=finite(target?.x,w*.5),cy=finite(target?.y,h*.5);
    const x=finite(q?.x,cx),y=finite(q?.y,cy),s=sample(elapsed);
    if(s.complete)return {x,y,scale:1,alpha:1};
    const dx=x-cx,dy=y-cy,unit=Math.max(1,Math.min(w,h));
    const near=Math.exp(-(dx*dx+dy*dy)/(unit*unit*.22));
    const open=smooth(s.time/.62),stream=seed(finite(q?.seed,0)+121);
    const pull=(kind==='mist'?.38+.35*stream:kind==='dot'&&stream<.36?.58+.25*stream:.12*near)*s.form*(1-s.release);
    const spread=open*(1-pull),twist=(kind==='mist'?.09+.09*stream:.018*near)*s.form*(1-s.release);
    return {x:cx+(dx-dy*twist)*spread,y:cy+(dy+dx*twist)*spread,
      scale:.15+.85*s.recovery,alpha:open,
      stretch:kind==='mist'?1+s.form*(1-s.release)*.9:1,
      heading:Math.atan2(-dy,-dx),brightness:1+(kind==='mist'?.18:.25)*s.form*(1-s.release)};
  }
  function rotate(p,a){
    const [x,y,z]=p,cx=Math.cos(a[0]),sx=Math.sin(a[0]),cy=Math.cos(a[1]),sy=Math.sin(a[1]),cz=Math.cos(a[2]),sz=Math.sin(a[2]);
    const yy=y*cx-z*sx,zz=y*sx+z*cx,xx=x*cy+zz*sy,z2=-x*sy+zz*cy;
    return [xx*cz-yy*sz,xx*sz+yy*cz,z2];
  }
  function normal(a,b,c){
    const u=b.map((v,i)=>v-a[i]),v=c.map((q,i)=>q-a[i]);
    const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    const l=Math.hypot(...n)||1;return n.map(q=>q/l);
  }
  function geometry(elapsed,width,height,target){
    const w=Math.max(0,finite(width,0)),h=Math.max(0,finite(height,0)),unit=Math.min(w,h),s=sample(elapsed);
    if(!unit||s.time<=0||s.complete)return [];
    const cx=finite(target?.x,w*.5),cy=finite(target?.y,h*.5),size=unit*1.4;
    return pieces.map((piece,id)=>{
      const lag=id*.025,arrival=smooth((s.time-lag)/(.89+seed(id+3)*.18));
      const loose=smooth((s.time-1.28-lag*.35)/(.92+seed(id+29)*.19));
      const near=id===1||id===5,fall=smooth((s.time-1.34-lag)/1.04);
      const entry=1-arrival,p=piece.p;
      const pos=[p[0]*(1+entry*1.5)+Math.sin(id*2.1)*.018*entry,
        p[1]*(1+entry*1.25)-.065*entry,p[2]+(near?.25:-.28)*entry];
      pos[0]+=(p[0]*.6+Math.sin(id*1.7)*.025)*loose;
      pos[1]+=(.07+seed(id+9)*.065)*fall;
      pos[2]+=(near?.19:-.11)*loose;
      const tremor=Math.sin((s.time-1.05)*19+id)*.006*smooth((s.time-.94)/.12)*(1-smooth((s.time-1.28)/.12));
      const angles=piece.rot.map((a,j)=>a+(seed(id*3+j+19)-.5)*1.8*entry+(seed(id*3+j+71)-.5)*1.3*loose+tremor);
      const alpha=smooth((s.time-lag)/.24)*(1-smooth((s.time-(1.92+id*.025))/(.45-id*.014)));
      const local=piece.outline.map(([x,y],i)=>[x*piece.r*(.94+seed(id*7+i)*.1),y*piece.r*piece.stretch*(.94+seed(id*7+i+44)*.1)]);
      const count=local.length;
      const vertices=[];
      for(const [inset,z] of [[.93,piece.depth*.5],[1,piece.depth*.03],[.97,-piece.depth*.5]]){
        for(const [x,y] of local){const rotated=rotate([x*inset,y*inset,z],angles);vertices.push(rotated.map((v,j)=>v+pos[j]));}
      }
      const projected=vertices.map(v=>{const perspective=1.15/(1.15-v[2]);return {x:cx+v[0]*size*perspective,y:cy+v[1]*size*perspective,z:v[2]};});
      const faces=[];
      const add=(indices,kind)=>{
        const n=normal(...indices.slice(0,3).map(i=>vertices[i]));
        if(n[2]<=.015)return;
        faces.push({points:indices.map(i=>projected[i]),normal:n,kind,depth:indices.reduce((v,i)=>v+vertices[i][2],0)/indices.length});
      };
      add(Array.from({length:count},(_,i)=>i),'face');add(Array.from({length:count},(_,i)=>count*3-1-i),'back');
      for(let i=0;i<count;i++){
        const j=(i+1)%count;add([i,count+i,count+j,j],'bevel');add([count+i,2*count+i,2*count+j,count+j],'edge');
      }
      faces.sort((a,b)=>a.depth-b.depth);
      return {id,depth:pos[2],alpha,loose,blur:near?loose*2.5:loose*.25,
        thickness:piece.depth*size,centre:{x:cx+pos[0]*size,y:cy+pos[1]*size},faces,
        bounds:{left:Math.min(...projected.map(p=>p.x)),right:Math.max(...projected.map(p=>p.x)),top:Math.min(...projected.map(p=>p.y)),bottom:Math.max(...projected.map(p=>p.y))}};
    }).sort((a,b)=>a.depth-b.depth);
  }
  function factory(createCanvas){
    if(createCanvas)return createCanvas;
    if(typeof root.OffscreenCanvas==='function')return ()=>new root.OffscreenCanvas(1,1);
    if(root.document?.createElement)return ()=>root.document.createElement('canvas');
    return null;
  }
  function getSurfaces(ctx,w,h,createCanvas){
    const make=factory(createCanvas);if(!make||!ctx.canvas)return null;
    let buffers=surfaces.get(ctx.canvas);
    if(!buffers){
      const backdrop=make(1,1),layer=make(512,512);layer.width=layer.height=512;
      buffers={backdrop,layer,back:backdrop.getContext('2d'),paint:layer.getContext('2d')};
      if(!buffers.back||!buffers.paint)return null;
      surfaces.set(ctx.canvas,buffers);
    }
    const scale=Math.min(1,960/Math.max(w,h)),bw=Math.max(1,Math.round(w*scale)),bh=Math.max(1,Math.round(h*scale));
    if(buffers.backdrop.width!==bw||buffers.backdrop.height!==bh){buffers.backdrop.width=bw;buffers.backdrop.height=bh;}
    buffers.back.setTransform(1,0,0,1,0,0);buffers.back.clearRect(0,0,bw,bh);
    buffers.back.drawImage(ctx.canvas,0,0,ctx.canvas.width,ctx.canvas.height,0,0,bw,bh);
    return buffers;
  }
  function path(ctx,points){ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);for(let i=1;i<points.length;i++)ctx.lineTo(points[i].x,points[i].y);ctx.closePath();}
  const rgba=(level,a)=>'rgba('+level+','+level+','+level+','+clamp(a)+')';
  function facet(ctx,face,piece,backdrop,w,h){
    const {points,normal:n,kind}=face;
    const mx=points.reduce((v,p)=>v+p.x,0)/points.length,my=points.reduce((v,p)=>v+p.y,0)/points.length;
    const edge=kind==='bevel'||kind==='edge';
    const fresnel=.035+.965*Math.pow(1-Math.abs(n[2]),3);
    const light=clamp(-n[0]*.52-n[1]*.63+n[2]*.57);
    const width=Math.max(12,piece.bounds.right-piece.bounds.left),height=Math.max(12,piece.bounds.bottom-piece.bounds.top);
    ctx.save();path(ctx,points);ctx.clip();
    if(backdrop){
      // Current scene transmission, displaced by the facet's normal/thickness.
      ctx.save();ctx.globalAlpha=edge?.84:.94;
      ctx.translate(mx+n[0]*piece.thickness*(edge?1.5:1.05),my+n[1]*piece.thickness*(edge?1.5:1.05));
      ctx.transform(1.055,n[1]*.035,n[0]*.035,1.035,0,0);ctx.translate(-mx,-my);
      ctx.drawImage(backdrop,0,0,backdrop.width,backdrop.height,0,0,w,h);ctx.restore();
    }
    const reflection=ctx.createLinearGradient(mx-width*.7,my-height*.55,mx+width*.6,my+height*.8);
    const strength=edge?.19+light*.68+fresnel*.23:.045+light*.08+fresnel*.12;
    reflection.addColorStop(0,rgba(255,strength*.72));
    reflection.addColorStop(.23,rgba(238,strength*.15));
    reflection.addColorStop(.46,rgba(30,edge?.16:.045));
    reflection.addColorStop(.61,rgba(218,strength*.3));
    reflection.addColorStop(1,rgba(255,strength));
    ctx.fillStyle=reflection;ctx.fillRect(piece.bounds.left-2,piece.bounds.top-2,width+4,height+4);
    if(!edge){
      const tilt=n[0]*1.3+n[1]*.8,rx=Math.cos(tilt)*width*.7,ry=Math.sin(tilt)*height*.7;
      const ribbon=ctx.createLinearGradient(mx-rx,my-ry,mx+rx,my+ry);
      const a=.23+light*.2+fresnel*.22,band=.26+.35*clamp(n[0]+.5);
      ribbon.addColorStop(0,rgba(255,0));ribbon.addColorStop(Math.max(.01,band-.16),rgba(255,0));
      ribbon.addColorStop(band,rgba(255,a));ribbon.addColorStop(Math.min(.99,band+.045),rgba(255,.008));ribbon.addColorStop(1,rgba(255,0));
      ctx.fillStyle=ribbon;ctx.fillRect(piece.bounds.left-2,piece.bounds.top-2,width+4,height+4);
    }
    ctx.restore();
    if(kind==='bevel'&&light>.3){
      // Only the illuminated lip reflects sharply, never a uniform outline.
      const a=points[0],b=points[points.length-1],g=ctx.createLinearGradient(a.x,a.y,b.x,b.y);
      g.addColorStop(0,rgba(255,0));g.addColorStop(.25,rgba(255,.22+light*.5));g.addColorStop(.7,rgba(255,.10+light*.2));g.addColorStop(1,rgba(255,0));
      ctx.strokeStyle=g;ctx.lineWidth=Math.max(.55,Math.min(w,h)*.0017);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
      if(light>.73){
        const radius=Math.max(1,Math.min(w,h)*.006),gx=a.x*.72+b.x*.28,gy=a.y*.72+b.y*.28;
        const gleam=ctx.createRadialGradient(gx,gy,0,gx,gy,radius);
        gleam.addColorStop(0,rgba(255,(light-.65)*1.8));gleam.addColorStop(.23,rgba(255,.11));gleam.addColorStop(1,rgba(255,0));
        ctx.fillStyle=gleam;ctx.fillRect(gx-radius,gy-radius,radius*2,radius*2);
      }
    }
  }
  function wisps(ctx,piece,time,unit){
    const life=smooth((time-1.67-piece.id*.035)/.22)*(1-smooth((time-2.12-piece.id*.025)/.36));
    if(life<=0)return;
    for(let i=0;i<3;i++){
      const k=piece.id*3+i,shift=seed(k+88),x=piece.centre.x+(shift-.5)*unit*.09,y=piece.centre.y-unit*.025-i*unit*.013;
      const length=unit*(.035+shift*.04),radius=unit*(.006+shift*.004);
      ctx.save();ctx.translate(x,y);ctx.rotate(-.45+shift*.9);ctx.scale(1,length/radius);
      const fog=ctx.createRadialGradient(0,0,0,0,0,radius);fog.addColorStop(0,rgba(224,.075*life));fog.addColorStop(.35,rgba(218,.03*life));fog.addColorStop(1,rgba(210,0));
      ctx.fillStyle=fog;ctx.fillRect(-radius,-radius,radius*2,radius*2);ctx.restore();
    }
  }
  function draw(ctx,{width,height,target,elapsed=0,createCanvas}={}){
    if(!ctx||!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return false;
    const mesh=geometry(elapsed,width,height,target);if(!mesh.length)return false;
    const buffers=getSurfaces(ctx,width,height,createCanvas),unit=Math.min(width,height);
    ctx.save();
    try{
      ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;ctx.lineJoin='round';ctx.lineCap='round';
      for(const piece of mesh){
        if(piece.alpha>.001){
          if(buffers){
            const padding=8,b=piece.bounds,left=Math.floor(b.left-padding),top=Math.floor(b.top-padding);
            const pw=Math.ceil(b.right-left+padding),ph=Math.ceil(b.bottom-top+padding);
            const ratio=Math.min(2,512/Math.max(pw,ph)),paint=buffers.paint;
            paint.setTransform(1,0,0,1,0,0);paint.clearRect(0,0,512,512);
            paint.setTransform(ratio,0,0,ratio,-left*ratio,-top*ratio);paint.globalAlpha=1;paint.globalCompositeOperation='source-over';paint.lineJoin='round';
            for(const face of piece.faces)facet(paint,face,piece,buffers.backdrop,width,height);
            const erosion=smooth((elapsed-1.86-piece.id*.025)/.47);
            if(erosion>0){
              const g=paint.createLinearGradient(0,b.top,0,b.bottom);g.addColorStop(0,rgba(0,0));g.addColorStop(.45,rgba(0,erosion*.15));g.addColorStop(1,rgba(0,erosion*.95));
              paint.globalCompositeOperation='destination-out';paint.fillStyle=g;paint.fillRect(left,top,pw,ph);paint.globalCompositeOperation='source-over';
            }
            ctx.save();ctx.globalAlpha=piece.alpha;
            if(piece.blur>.01)ctx.filter='blur('+(piece.blur*unit/390)+'px)';
            ctx.drawImage(buffers.layer,0,0,pw*ratio,ph*ratio,left,top,pw,ph);ctx.restore();
            // The next, nearer piece transmits the far glass too. Refresh only
            // this piece's footprint, keeping the source bounded and acyclic.
            const x=Math.max(0,left),y=Math.max(0,top),rw=Math.max(0,Math.min(width,left+pw)-x),rh=Math.max(0,Math.min(height,top+ph)-y);
            if(rw&&rh){
              const sx=ctx.canvas.width/width,sy=ctx.canvas.height/height,bx=buffers.backdrop.width/width,by=buffers.backdrop.height/height;
              buffers.back.clearRect(x*bx,y*by,rw*bx,rh*by);
              buffers.back.drawImage(ctx.canvas,x*sx,y*sy,rw*sx,rh*sy,x*bx,y*by,rw*bx,rh*by);
            }
          }else{
            // Reflection-only fallback if offscreen canvases are unavailable.
            ctx.save();ctx.globalAlpha=piece.alpha;for(const face of piece.faces)facet(ctx,face,piece,null,width,height);ctx.restore();
          }
        }
        wisps(ctx,piece,elapsed,unit);
      }
      return true;
    }finally{ctx.restore();}
  }
  root.MuggleReveal=Object.freeze({duration:DURATION,sample,point,geometry,draw});
})(globalThis);

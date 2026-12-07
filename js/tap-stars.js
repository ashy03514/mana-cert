/* Persistent contact stars and their constellation. No input or outcome ownership. */
(function(root) {
  'use strict';
  const STAR_COLOR='#ffffff';
  const MAX_CHARGE=8,MERGE_RADIUS=32;
  const clamp=(value,min=0,max=1)=>Math.min(max,Math.max(min,value));
  const smooth=value=>{const t=clamp(value);return t*t*(3-2*t);};
  const growth=charge=>{const n=charge-1;return 1+.27*n+.035*n*n;};
  class TapStars {
    constructor(createCanvas=()=>document.createElement('canvas'),settings={}) {
      this.createCanvas=createCanvas;
      this.width=this.height=1;
      this.maxStars=256;
      this.maxCaptureParticles=512;
      this.links=createCanvas();
      this.linkContext=this.links.getContext('2d');
      this.configure(settings);
      this.reset();
    }
    configure(settings={}) {
      const values=root.EffectSettings?root.EffectSettings.normalize(settings):settings;
      // Contact flares are monochrome; the palette still belongs to ambient stars.
      this.sizeScale=clamp(Number.isFinite(values.starSize)?values.starSize/100:1,.5,2);
      // Tap feedback remains present when ambient sparkles are disabled.
      this.sprites=new Map();
    }
    reset() {
      this.stars=[];
      this.time=0;
      this.sequence=0;
      this.linksDirty=true;
    }
    get linkCount() { return this.stars.length*Math.max(0,this.stars.length-1)/2; }
    get maxCharge() { return MAX_CHARGE; }
    get mergeRadius() { return MERGE_RADIUS; }
    resize(width,height) {
      if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return;
      for(const star of this.stars){star.x*=width/this.width;star.y*=height/this.height;}
      this.width=width;this.height=height;
      // One bounded backing store for all connections; no per-link allocation.
      this.linkScale=Math.min(1,2048/Math.max(width,height));
      this.links.width=Math.max(1,Math.ceil(width*this.linkScale));
      this.links.height=Math.max(1,Math.ceil(height*this.linkScale));
      this.linksDirty=true;
    }
    add(x,y) {
      if(!Number.isFinite(x)||!Number.isFinite(y))return false;
      const sequence=this.sequence++;
      x=clamp(x,0,this.width);y=clamp(y,0,this.height);
      let nearest=null,distance=MERGE_RADIUS*MERGE_RADIUS;
      for(const star of this.stars){
        const d=(x-star.x)**2+(y-star.y)**2;
        if(d<=distance&&(!nearest||d<distance)){nearest=star;distance=d;}
      }
      if(nearest){
        nearest.fromCharge=this._displayCharge(nearest);
        nearest.charge=Math.min(MAX_CHARGE,nearest.charge+1);
        nearest.hitAt=this.time;
        // Keep the original anchor and cached links: repeated touches grow one
        // source without drifting toward, or consuming, a neighbouring star.
        return nearest;
      }
      const star={x,y,born:this.time,hitAt:this.time,charge:1,fromCharge:1,
        color:STAR_COLOR,phase:sequence*2.39996323};
      if(this.stars.length===this.maxStars)this.stars.shift();
      this.stars.push(star);this.linksDirty=true;
      return star;
    }
    step(dt) {
      if(Number.isFinite(dt)&&dt>0)this.time+=Math.min(dt,.05);
    }
    _displayCharge(star) {
      return star.fromCharge+(star.charge-star.fromCharge)*smooth((this.time-star.hitAt)/.24);
    }
    _sprite(charge=1) {
      charge=clamp(Math.round(charge),1,MAX_CHARGE);
      if(this.sprites.has(charge))return this.sprites.get(charge);
      const sprite=this.createCanvas(),size=256;
      sprite.width=sprite.height=size;
      const ctx=sprite.getContext('2d'),pixels=ctx.createImageData(size,size);
      const power=(charge-1)/(MAX_CHARGE-1),diagonal=smooth((charge-2)/4);
      const outer=smooth((charge-2)/5),inner=smooth((charge-3)/4);
      // A cached white flare with the reference's luminous diamond centre,
      // broad soft bloom and four tapered rays. The surrounding canvas stays
      // transparent so only light, never a rectangular backdrop, covers the ink.
      const ray=(across,along)=>{
        const distance=Math.abs(along),width=.007+.024*Math.exp(-distance*5);
        const length=.72*Math.exp(-Math.pow(distance/.34,1.45))*(1-smooth((distance-.68)/.29));
        return length*(.65*Math.exp(-.5*(across/width)**2)
          +.35*Math.exp(-.5*(across/(width*2.6))**2));
      };
      // Detached lens streaks emerge beyond the central rays, as in the
      // charged reference, instead of filling the entire disc with white.
      const lobe=(across,along)=>Math.exp(-.5*((Math.abs(along)-.67)/.115)**2)
        *(.68*Math.exp(-.5*(across/.012)**2)+.32*Math.exp(-.5*(across/.038)**2));
      const glint=(x,y)=>.85*Math.exp(-(x*x+y*y)/.00035)+.25*Math.exp(-(x*x+y*y)/.0025);
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        const u=(x+.5-size/2)/(size/2),v=(y+.5-size/2)/(size/2),r2=u*u+v*v;
        const a=(u+v)*Math.SQRT1_2,b=(v-u)*Math.SQRT1_2;
        const core=1-smooth((Math.abs(u)+Math.abs(v)-.075-.015*power)/.022);
        const halo=(.34+.2*power)*Math.exp(-r2/(.055+.025*power));
        let light=halo+(1+.15*power)*(ray(u,v)+ray(v,u));
        if(charge>1){
          light+=diagonal*.65*(ray(a,b)+ray(b,a));
          light+=outer*.84*(lobe(u,v)+lobe(v,u)+diagonal*(lobe(a,b)+lobe(b,a)));
          light+=inner*(glint(u-.2,v)+glint(u+.2,v)+glint(u,v-.2)+glint(u,v+.2));
        }
        const glow=clamp(light,0,.9);
        const at=(y*size+x)*4;
        pixels.data[at]=pixels.data[at+1]=pixels.data[at+2]=255;
        // Keep a compact white diamond, then feather its edges into the bloom.
        pixels.data[at+3]=Math.round(255*(core+(1-core)*glow));
      }
      ctx.putImageData(pixels,0,0);
      this.sprites.set(charge,sprite);
      return sprite;
    }
    _drawLinks() {
      if(!this.linksDirty)return;
      const ctx=this.linkContext;
      ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,this.links.width,this.links.height);
      ctx.setTransform(this.linkScale||1,0,0,this.linkScale||1,0,0);
      ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
      ctx.lineCap='round';ctx.lineWidth=.85;ctx.strokeStyle=STAR_COLOR;ctx.beginPath();
      for(let i=0;i<this.stars.length;i++){
        const a=this.stars[i];
        for(let j=0;j<i;j++){
          const b=this.stars[j];ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
        }
      }
      ctx.stroke();this.linksDirty=false;
    }
    draw(ctx,alpha=1) {
      if(!this.stars.length||!Number.isFinite(alpha)||alpha<=0)return;
      this._drawLinks();
      ctx.save();ctx.globalCompositeOperation='source-over';
      // Dense constellations keep their complete graph without washing out ink.
      ctx.globalAlpha=clamp(alpha)*Math.max(.045,.3/Math.sqrt(Math.max(1,this.stars.length/4)));
      ctx.drawImage(this.links,0,0,this.links.width,this.links.height,0,0,this.width,this.height);
      for(const star of this.stars){
        const age=Math.max(0,this.time-star.born),entrance=smooth(age/.22);
        const power=(star.charge-1)/(MAX_CHARGE-1);
        const pulse=.93+.07*Math.sin(this.time*(2.2+power*2)+star.phase);
        const hit=star.charge>1?.08*Math.sin(Math.PI*clamp((this.time-star.hitAt)/.3)):0;
        const size=(56+12*(1-entrance))*this.sizeScale*growth(this._displayCharge(star))*pulse*(1+hit);
        ctx.globalAlpha=clamp(alpha)*(.88+.12*pulse);
        ctx.drawImage(this._sprite(star.charge),star.x-size/2,star.y-size/2,size,size);
      }
      ctx.restore();
    }
    captureParticles() {
      // Every star gets an exact source point. Remaining samples make the web
      // itself participate in the existing gather without an unbounded snapshot.
      const particles=this.stars.map(star=>({x:star.x,y:star.y,color:star.color,opacity:1}));
      // A merged star retains its accumulated energy as a small radial cloud.
      // Round-robin allocation gives every charged source room before the web
      // uses the remaining fixed capture budget.
      for(let sample=0;sample<(MAX_CHARGE-1)*5&&particles.length<this.maxCaptureParticles;sample++){
        for(const star of this.stars){
          if(sample>=(star.charge-1)*5)continue;
          const angle=(sample%8)*Math.PI/4;
          const radius=56*this.sizeScale*growth(star.charge)*(.065+.055*Math.floor(sample/8));
          particles.push({x:clamp(star.x+Math.cos(angle)*radius,0,this.width),
            y:clamp(star.y+Math.sin(angle)*radius,0,this.height),color:STAR_COLOR,opacity:.75});
          if(particles.length===this.maxCaptureParticles)break;
        }
      }
      const budget=Math.min(this.maxCaptureParticles-particles.length,this.linkCount*3);
      if(budget<=0)return particles;
      const stride=this.linkCount/budget;
      let edge=0,sample=0;
      for(let i=1;i<this.stars.length&&sample<budget;i++){
        const a=this.stars[i];
        for(let j=0;j<i&&sample<budget;j++,edge++){
          const b=this.stars[j];
          while(sample<budget&&Math.floor(sample*stride)===edge){
            const t=.25+.25*(sample%3);
            particles.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,color:a.color,opacity:.48});
            sample++;
          }
        }
      }
      return particles;
    }
  }
  root.TapStars=TapStars;
})(globalThis);

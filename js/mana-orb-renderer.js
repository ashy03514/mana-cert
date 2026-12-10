/* Shared approved orb renderer. No app lifecycle, outcome RNG, audio or storage.
 * The preview host owns time; every frame can be paused and scrubbed. */
(function(root){
  'use strict';
  const OPENING=2.2,OPENING_SPEED=3,TIME_SAVED=OPENING-OPENING/OPENING_SPEED;
  const DURATION=8-TIME_SAVED;
  const clamp=v=>Math.max(0,Math.min(1,v));
  const smooth=v=>{const x=clamp(v);return x*x*(3-2*x);};
  function sample(value){
    const time=Number.isFinite(value)?Math.max(0,Math.min(DURATION,value)):0;
    // Compress only the opening. Every subsequent movement retains its pace.
    const sceneTime=time<OPENING/OPENING_SPEED?time*OPENING_SPEED:time+TIME_SAVED;
    const formation=smooth((sceneTime-.12)/2.08),pressure=clamp((sceneTime-3.35)/2.27);
    const burstAge=sceneTime-5.62,age=Math.max(0,burstAge);
    const release=1-Math.exp(-age*13),arrival=smooth(sceneTime/.55);
    const pulseClock=Math.max(0,Math.min(2.27,sceneTime-3.35));
    const pulse=Math.sin(pulseClock*5.8+pulseClock*pulseClock*5.3);
    const breath=Math.sin(sceneTime*2.7)*.021+Math.sin(sceneTime*4.1+.8)*.012;
    const kick=Math.pow(.5+.5*pulse,3);
    const contracted=(.065+.895*formation)*(1-.70*smooth(pressure))*(1+breath-(.04+.23*pressure)*pressure*kick);
    const finalBreath=Math.sin(5.62*2.7)*.021+Math.sin(5.62*4.1+.8)*.012;
    const finalPulse=Math.sin(2.27*5.8+2.27*2.27*5.3);
    const releaseRadius=.96*.30*(1+finalBreath-.27*Math.pow(.5+.5*finalPulse,3));
    // An impulse followed by drag, rather than an expanding slow smoke ball.
    const radius=burstAge>=0?releaseRadius+1.95*(1-Math.exp(-age*5.8))+.12*age:contracted;
    const opacity=arrival*(1-smooth((age-.55)/1.65));
    const turn=sceneTime*.56+Math.pow(pulseClock,3)*.28;
    return {time,sceneTime,formation,pressure,release,radius,opacity,turn,burstAge,
      phase:sceneTime<2.2?'中心旋流':sceneTime<3.35?'魔力凝聚':burstAge<0?'收縮加劇':age<1.5?'粉塵爆散':'粉塵消逝'};
  }
  const vertex='attribute vec2 aPosition;void main(){gl_Position=vec4(aPosition,0.,1.);}';
  const fragment=`
    precision highp float;
    uniform vec2 uResolution;
    uniform sampler2D uNoise;
    uniform float uTransparent;
    uniform float uTime,uFormation,uPressure,uRelease,uRadius,uOpacity,uTurn,uBurstAge;
    mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
    float noise3(vec3 p){
      vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
      vec2 uv=i.xy+vec2(37.0,17.0)*i.z+f.xy;
      vec2 rg=texture2D(uNoise,(uv+.5)/128.0).rg;
      return mix(rg.x,rg.y,f.z);
    }
    float fbm(vec3 p){
      float f=noise3(p)*.57;
      p=mat3(.00,.80,.60,-.80,.36,-.48,-.60,-.48,.64)*p*2.04+17.1;
      f+=noise3(p)*.29;
      p=mat3(.36,.48,-.80,-.80,.60,.00,.48,.64,.60)*p*2.03+8.7;
      return f+noise3(p)*.14;
    }
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
    vec3 backdrop(vec2 uv){
      float vignette=exp(-dot(uv,uv)*.75);
      vec3 col=mix(vec3(.012,.013,.029),vec3(.037,.030,.074),vignette);
      float veil=noise3(vec3(uv*1.4+vec2(.3,-.6),.4));
      col+=vec3(.012,.008,.027)*veil*vignette;
      vec2 grid=uv*74.0,id=floor(grid),f=fract(grid)-.5;
      float star=pow(max(0.,1.-length(f)*3.5),12.)*step(.989,hash(id));
      col+=vec3(.19,.17,.24)*star;
      return col;
    }
    void main(){
      vec2 centre=uResolution*vec2(.5,uResolution.x>uResolution.y?.60:.5);
      vec2 uv=(gl_FragCoord.xy-centre)/min(uResolution.x,uResolution.y);
      vec3 bg=uTransparent>.5?vec3(0.):backdrop(uv);
      if(uOpacity<.001){gl_FragColor=vec4(bg,1.-uTransparent);return;}
      vec2 xy=uv*(uResolution.x>uResolution.y?3.6:3.15);
      float reach=uRadius*(1.55+uRelease*.55);
      if(length(xy)>reach){gl_FragColor=vec4(bg,1.-uTransparent);return;}
      vec3 colour=vec3(0.);float transmission=1.;
      float depth=max(.4,uRadius*1.45),stepSize=depth*2./36.;
      // Volume integration: rear filaments remain visible through the soft front.
      for(int i=0;i<36;i++){
        float z=depth-(float(i)+.5)*stepSize;
        vec3 p=vec3(xy,z)/max(.05,uRadius);
        p.y+=uRelease*max(0.,uBurstAge)*.08;
        p.xy=rot(.17*sin(uTime*.7)+uRelease*.25)*p.xy;
        p.xz=rot(uTurn*.35)*p.xz;
        float spin=(uTurn+p.y*(.6+uPressure*.8)+length(p.xy)*.85)*(1.-uRelease);
        p.xy=rot(spin)*p.xy;
        vec3 flow=vec3(.13*uTime,-.19*uTime,.15*uTime);
        float contour=noise3(p*2.15+flow*.65);
        float wave=(.055+uPressure*.10)*sin(p.x*3.5+uTime*(2.1+uPressure*2.))*sin(p.y*2.8-uTime*1.3);
        float distance=length(p*vec3(1.-uRelease*.17,1.+uRelease*.12,1.));
        float boundary=1.+wave+(contour-.5)*(.24+uPressure*.12+uRelease*.85);
        float envelope=1.-smoothstep(boundary-.36,boundary+.14,distance);
        // Unequal, broad powder jets leave a void at the pressure-release site.
        // Their fronts vary in length, avoiding a perfect expanding ring.
        vec3 direction=p/max(.001,length(p));
        float jet=noise3(direction*3.8+vec3(7.4,13.2,2.1));
        float front=.48+.65*jet;
        float blastEnvelope=(1.-smoothstep(front-.18,front+.12,distance));
        blastEnvelope*=smoothstep(.07,.27+max(0.,uBurstAge)*.13,distance);
        blastEnvelope*=.25+.95*smoothstep(.24,.62,jet);
        envelope=mix(envelope,blastEnvelope,uRelease);
        if(envelope<.005)continue;
        vec3 curl=vec3(sin(p.y*3.1+uTime*.8),sin(p.z*2.5-uTime*.55),sin(p.x*2.7+uTime*.6));
        vec3 texturePoint=p*(3.2+uPressure*.8)+flow+curl*(.24+uRelease*1.8);
        float n=fbm(texturePoint);
        float detail=noise3(texturePoint*2.4+flow);
        float angle=atan(p.y,p.x);
        float thread=sin(angle*2.0-length(p.xy)*8.2+p.z*2.1-uTurn*2.2);
        float filament=exp(-thread*thread*5.2);
        float formMix=smoothstep(.25,.98,uFormation);
        float structure=mix(.10+filament*1.05,.34+n*.92,formMix);
        float cloud=smoothstep(.20,.78,n+.11*(detail-.5));
        float body=(1.-smoothstep(.48,.96,distance))*(.48+.27*noise3(p*1.9-flow*.4))*formMix;
        body*=1.-smoothstep(0.,.26,uRelease);
        float tear=noise3(p*2.5+flow*.7+curl*uRelease);
        float torn=mix(1.,smoothstep(.30,.68,tear),smoothstep(0.,.48,uRelease));
        float density=envelope*(cloud*structure*.75+body*.62)*torn*(2.8+uPressure*1.1);
        float powderGrain=noise3(vec3(xy,z)*34.-direction*max(0.,uBurstAge)*8.);
        density*=mix(1.,.55+powderGrain*.9,uRelease);
        density*=uOpacity/(1.+max(0.,uBurstAge)*2.4);
        if(density<.002)continue;
        float a=1.-exp(-density*stepSize/max(.25,uRadius)*1.6);
        float pink=smoothstep(.51,.78,noise3(p*1.4+vec3(3.1,uTime*.10,.7)))*.63;
        float blue=smoothstep(.46,.67,noise3(p*1.8+vec3(-2.,1.3,uTime*.08)))*.61;
        blue*=.42+.58*smoothstep(.30,.67,noise3(p*3.9+flow*.25));
        vec3 tint=mix(vec3(.57,.29,.86),vec3(.94,.54,.82),pink);
        tint=mix(tint,vec3(.34,.64,.98),blue);
        float facing=clamp(.47+p.z*.30-p.x*.17+p.y*.10,.15,1.10);
        float illumination=.40+facing*.78+detail*.30;
        vec3 powder=mix(tint,vec3(.88,.76,.98),.10+.17*detail);
        colour+=transmission*a*powder*illumination;
        transmission*=1.-a;
        if(transmission<.025)break;
      }
      vec3 result=bg*transmission+colour;
      result+=vec3(.12,.055,.22)*(1.-transmission)*.10;
      if(uBurstAge>0.)result+=vec3(.42,.24,.57)*exp(-dot(xy,xy)*13.)*exp(-uBurstAge*24.)*uRelease*.30;
      float alpha=uTransparent>.5?1.-transmission:1.;
      gl_FragColor=vec4(clamp(result/max(.001,alpha),0.,1.),alpha);
    }`;
  const dustVertex=`
    precision highp float;
    attribute vec4 aSeed;
    attribute vec3 aMotion;
    uniform vec2 uResolution;
    uniform float uAge,uOpacity,uPixelScale;
    varying vec4 vColour;
    varying vec2 vDirection;
    varying float vGrain;
    void main(){
      float age=max(0.,uAge),travel=(1.-exp(-age*2.6))/2.6;
      vec3 p=aSeed.xyz*(.045+aSeed.w*.16+aMotion.x*travel);
      p.y-=age*age*(.15+aSeed.w*.22);
      p.x+=sin(aSeed.w*79.+age*3.)*age*.045;
      float perspective=clamp(1./(1.-p.z*.085),.65,1.7);
      vec2 xy=p.xy*perspective;
      float world=uResolution.x>uResolution.y?3.6:3.15;
      vec2 centre=vec2(.5,uResolution.x>uResolution.y?.60:.5);
      vec2 screen=centre+xy/world*min(uResolution.x,uResolution.y)/uResolution;
      gl_Position=vec4(screen*2.-1.,0.,1.);
      float life=1.-smoothstep(aMotion.z*.35,aMotion.z,age);
      float appear=smoothstep(0.,.022,age);
      float alpha=appear*life*uOpacity*(.28+.42*aSeed.w);
      vec3 tint=mix(vec3(.69,.43,.87),vec3(.94,.63,.84),smoothstep(.55,.94,aSeed.w));
      tint=mix(tint,vec3(.48,.65,.92),(1.-smoothstep(.05,.29,aSeed.w))*.6);
      vColour=vec4(tint,alpha);vGrain=aSeed.w;
      vDirection=normalize(xy+vec2(.0001));
      gl_PointSize=clamp(aMotion.y*perspective*uPixelScale,1.,7.);
    }`;
  const dustFragment=`
    precision mediump float;
    varying vec4 vColour;
    varying vec2 vDirection;
    varying float vGrain;
    void main(){
      vec2 p=gl_PointCoord-.5;
      vec2 q=vec2(dot(p,vDirection),dot(p,vec2(-vDirection.y,vDirection.x)));
      q.y*=1.1+vGrain*.8;
      float alpha=(1.-smoothstep(.12,.5,length(q)))*vColour.a;
      gl_FragColor=vec4(vColour.rgb,alpha);
    }`;
  class ManaOrbRenderer{
    static duration=DURATION;
    static sample=sample;
    constructor(canvas,options={}){
      this.transparent=!!options.transparent;
      if(!canvas?.getContext)throw Error('需要畫布才能顯示預覽。');
      this.canvas=canvas;this.duration=DURATION;this.time=0;this.disposed=false;this.lost=false;
      this.onLost=e=>{e.preventDefault();this.lost=true;};
      this.onRestored=()=>{this.lost=false;this.program=null;this.init();this.resize(this.width,this.height);this.render(this.time);};
      canvas.addEventListener('webglcontextlost',this.onLost);canvas.addEventListener('webglcontextrestored',this.onRestored);
      this.init();this.resize(canvas.clientWidth||390,canvas.clientHeight||680);
    }
    makeProgram(vertexSource,fragmentSource){
      const gl=this.gl,program=gl.createProgram();
      for(const [type,source] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,fragmentSource]]){
        const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){const message=gl.getShaderInfoLog(shader);gl.deleteShader(shader);gl.deleteProgram(program);throw Error(message);}
        gl.attachShader(program,shader);gl.deleteShader(shader);
      }
      gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS)){const message=gl.getProgramInfoLog(program);gl.deleteProgram(program);throw Error(message);}
      return program;
    }
    init(){
      const gl=this.gl=this.canvas.getContext('webgl',{alpha:this.transparent,premultipliedAlpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false});
      if(!gl)throw Error('這個瀏覽器暫時無法顯示魔力球預覽。');
      const program=this.makeProgram(vertex,fragment);
      this.program=program;this.quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
      this.position=gl.getAttribLocation(program,'aPosition');this.uniforms={};
      for(const name of ['uResolution','uNoise','uTransparent','uTime','uFormation','uPressure','uRelease','uRadius','uOpacity','uTurn','uBurstAge'])this.uniforms[name]=gl.getUniformLocation(program,name);
      let state=0x4f1bbcdc;const values=new Uint8Array(128*128);
      for(let i=0;i<values.length;i++){state^=state<<13;state^=state>>>17;state^=state<<5;values[i]=state>>>24;}
      const pixels=new Uint8Array(128*128*4);
      for(let y=0;y<128;y++)for(let x=0;x<128;x++){
        const i=(y*128+x)*4;pixels[i]=values[y*128+x];pixels[i+1]=values[((y+17)&127)*128+((x+37)&127)];pixels[i+2]=0;pixels[i+3]=255;
      }
      this.texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.texture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,128,128,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      this.dustProgram=this.makeProgram(dustVertex,dustFragment);
      this.dustCount=1800;const dust=new Float32Array(this.dustCount*7);
      const random=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;};
      for(let i=0;i<this.dustCount;i++){
        const z=random()*2-1,angle=random()*Math.PI*2,r=Math.sqrt(1-z*z);
        dust.set([Math.cos(angle)*r,Math.sin(angle)*r,z,random(),2.3+Math.pow(random(),.65)*7.8,.9+Math.pow(random(),2)*2.8,.55+random()*1.2],i*7);
      }
      this.dustBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.dustBuffer);gl.bufferData(gl.ARRAY_BUFFER,dust,gl.STATIC_DRAW);
      this.dustSeed=gl.getAttribLocation(this.dustProgram,'aSeed');this.dustMotion=gl.getAttribLocation(this.dustProgram,'aMotion');this.dustUniforms={};
      for(const name of ['uResolution','uAge','uOpacity','uPixelScale'])this.dustUniforms[name]=gl.getUniformLocation(this.dustProgram,name);
    }
    resize(width,height){
      this.width=Math.max(1,Number.isFinite(width)?width:390);this.height=Math.max(1,Number.isFinite(height)?height:680);
      const scale=Math.min(root.devicePixelRatio||1,1.5,Math.sqrt(260000/(this.width*this.height)));
      const w=Math.max(1,Math.round(this.width*scale)),h=Math.max(1,Math.round(this.height*scale));
      if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}
    }
    render(time){
      if(this.disposed||this.lost)return false;
      const s=sample(time);this.time=s.time;
      const gl=this.gl,u=this.uniforms;gl.viewport(0,0,this.canvas.width,this.canvas.height);gl.useProgram(this.program);
      gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);
      gl.enableVertexAttribArray(this.position);gl.vertexAttribPointer(this.position,2,gl.FLOAT,false,0,0);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);gl.uniform1i(u.uNoise,0);
      gl.uniform2f(u.uResolution,this.canvas.width,this.canvas.height);gl.uniform1f(u.uTransparent,this.transparent?1:0);
      for(const [name,key] of [['uTime','sceneTime'],['uFormation','formation'],['uPressure','pressure'],['uRelease','release'],['uRadius','radius'],['uOpacity','opacity'],['uTurn','turn'],['uBurstAge','burstAge']])gl.uniform1f(u[name],s[key]);
      gl.drawArrays(gl.TRIANGLES,0,6);
      if(s.burstAge>0&&s.opacity>.001){
        const d=this.dustUniforms;
        gl.useProgram(this.dustProgram);gl.bindBuffer(gl.ARRAY_BUFFER,this.dustBuffer);
        gl.enableVertexAttribArray(this.dustSeed);gl.vertexAttribPointer(this.dustSeed,4,gl.FLOAT,false,28,0);
        gl.enableVertexAttribArray(this.dustMotion);gl.vertexAttribPointer(this.dustMotion,3,gl.FLOAT,false,28,16);
        gl.uniform2f(d.uResolution,this.canvas.width,this.canvas.height);gl.uniform1f(d.uAge,s.burstAge);
        gl.uniform1f(d.uOpacity,s.opacity);gl.uniform1f(d.uPixelScale,this.canvas.width/this.width);
        gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.POINTS,0,this.dustCount);gl.disable(gl.BLEND);
      }
      return true;
    }
    dispose(){
      if(this.disposed)return;this.disposed=true;
      this.canvas.removeEventListener('webglcontextlost',this.onLost);this.canvas.removeEventListener('webglcontextrestored',this.onRestored);
      if(this.gl){this.gl.deleteTexture(this.texture);this.gl.deleteBuffer(this.quad);this.gl.deleteBuffer(this.dustBuffer);this.gl.deleteProgram(this.program);this.gl.deleteProgram(this.dustProgram);}
    }
  }
  root.ManaOrbRenderer=ManaOrbRenderer;
  root.ManaOrbPreview=ManaOrbRenderer;
})(globalThis);

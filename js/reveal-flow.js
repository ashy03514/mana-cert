/* Shared reveal pacing. No timers, DOM, randomness, or certification outcome. */
(function(root) {
  'use strict';
  const ELEMENTS=Object.freeze(['fire','water','wind','earth','light','dark','lightning']);
  // The first inward wave starts at .48 on the choreography clock. Released
  // touches delay that clock so the first wave begins exactly 2 s after lift.
  const RELEASE_DELAY=2-.48;
  const AUTO_WAIT=1.7;
  const DURATIONS=Object.freeze({RETURN:.55,WAITING:RELEASE_DELAY+AUTO_WAIT,GATHER:2.1,AWAKEN:1.9,FORM:.8,REVEAL:1.8,SETTLE:.8});
  const NEXT=Object.freeze({RETURN:'WAITING',WAITING:'GATHER',GATHER:'FORM',AWAKEN:'FORM',FORM:'REVEAL',REVEAL:'SETTLE',SETTLE:'DONE'});
  const HOLD_SECONDS=3;
  const RELEASE_SECONDS=1.2;
  const TAP_SECONDS=.35;
  const HOLD_SETTLE_SECONDS=.35;
  const TAP_SLOP=24, DRAW_STILL_SLOP=6, HOLD_SLOP=14;
  const REQUIRED_ENERGY=3,QUIET_SECONDS=2;
  const clamp=v=>Math.max(0,Math.min(1,v));
  const smooth=v=>{const x=clamp(v);return x*x*(3-2*x);};

  class RevealFlow {
    constructor(settings={},options={}){this.configure(settings,options);this.reset();}
    configure(settings={}, {holdAtReveal=false,lightAwakening=false,darkAwakening=false}={}){
      this._gatherDuration=Number.isFinite(settings.burstDuration)?Math.max(1.2,Math.min(4,settings.burstDuration)):DURATIONS.GATHER;
      this.burstRadius=Number.isFinite(settings.burstRadius)?Math.max(50,Math.min(160,settings.burstRadius)):100;
      this.holdAtReveal=holdAtReveal===true;
      this.lightAwakening=lightAwakening===true;
      this.darkAwakening=darkAwakening===true;
      return this;
    }
    reset(element='fire'){
      this.element=element===null?null:(ELEMENTS.includes(element)?element:'fire');
      this.state='DRAWING';this.elapsed=0;this.paused=false;
      this.pointerId=null;this.distance=0;this._point=null;
      this._origin=null;this._holdAge=0;this._drawing=false;this._lastHoldMs=null;
      this._start=null;this._lastSample=null;this._contactAge=0;this._hasDrawn=false;
      this.completionSource=null;this.releasePoint=null;
      this.tapCount=0;this.lastTap=null;
      this._energy=0;this.needsMoreMagic=false;this.resetContactEnergy();
      return this;
    }
    get paused(){return this._paused;}
    set paused(value){
      this._paused=value;
      if(value)this._lastHoldMs=null;
    }
    get heldRelease(){return this.releasePoint!==null;}
    get autoCompleted(){return this.completionSource==='autoHold'||this.completionSource==='autoTap';}
    resetContactEnergy(){this._strokeDistance=0;this._drawTime=0;this._lastDrawAge=null;this._chargeTime=0;this._energyPoint=null;}
    get contactEnergy(){
      // One quick flick contributes at most one tap's worth. Sustained drawing
      // needs both real travel and repeated meaningful movement to qualify.
      const ink=Math.min(this._strokeDistance/80,1+2*clamp(this._drawTime/.6));
      return Math.min(REQUIRED_ENERGY,ink+this._chargeTime*2);
    }
    get energy(){return Math.min(REQUIRED_ENERGY,this._energy+(this.pointerId!==null?this.contactEnergy:0));}
    get hasEnoughMagic(){return this.energy+1e-9>=REQUIRED_ENERGY;}
    get waitingElapsed(){
      if(this.state==='WAITING'&&!this.hasEnoughMagic)return 0;
      return this.state==='WAITING'&&!this.autoCompleted?this.elapsed-RELEASE_DELAY:this.elapsed;
    }
    get committed(){return this.state!=='DRAWING'&&(this.state!=='WAITING'||this.autoCompleted);}
    get ready(){return this.distance>0||this.tapCount>0||this.holdFrame?.ready===true||this.heldRelease;}
    get holdFrame(){
      if(this.pointerId===null||this._drawing||!this._origin)return null;
      return {x:this._origin.x,y:this._origin.y,age:this._holdAge,
        progress:clamp(this._holdAge/HOLD_SECONDS),active:this._holdAge+1e-9>=HOLD_SETTLE_SECONDS,ready:this._holdAge+1e-9>=RELEASE_SECONDS};
    }
    get gatherDuration(){return this._gatherDuration;}
    get awakeningEnabled(){return (this.lightAwakening&&this.element==='light')||(this.darkAwakening&&this.element==='dark');}
    get awakeningDuration(){return this.awakeningEnabled?(this.element==='dark'?3.2:DURATIONS.AWAKEN):0;}
    get formationDuration(){return this.element===null?(8-2.2+2.2/3):this.awakeningEnabled&&this.element==='light' ? .6 : this.element==='fire'||this.element==='water'?1.2:DURATIONS.FORM;}
    get duration(){if(this.state==='WAITING'&&this.autoCompleted)return AUTO_WAIT;if(this.state==='AWAKEN')return this.awakeningDuration;return this.state==='GATHER'?this.gatherDuration:this.state==='FORM'?this.formationDuration:DURATIONS[this.state];}
    get progress(){
      if(this.state==='DONE')return 1;
      return this.duration?clamp(this.elapsed/this.duration):0;
    }
    get materialFrame(){
      let time,opacity;
      if(this.state==='FORM'){
        time=this.elapsed;opacity=this.element==='fire'||this.element==='water'?1:smooth(this.progress);
      }else if(this.state==='REVEAL'){
        time=this.formationDuration+this.elapsed;opacity=1;
      }else if(this.state==='SETTLE'){
        time=this.formationDuration+DURATIONS.REVEAL+this.elapsed;
        opacity=1-.55*smooth(this.progress);
      }else if(this.state==='DONE'){
        time=this.formationDuration+DURATIONS.REVEAL+DURATIONS.SETTLE;opacity=.45;
      }else return null;
      // Keep a formed material alive: shader time continues, while its reveal
      // envelope stops before the late fade/disassembly portion.
      return {time,phase:Math.min(this.holdAtReveal ? .5 : 1,clamp(time/6.4)),opacity};
    }
    down(id,x,y,nowMs){
      if(this.paused||this.pointerId!==null||id===null||id===undefined||
        !Number.isFinite(x)||!Number.isFinite(y)||
        (this.state!=='DRAWING'&&(this.state!=='WAITING'||this.committed)))return false;
      this.pointerId=id;this._point={x,y};this.state='DRAWING';this.elapsed=0;
      this._origin={x,y};this._holdAge=0;this._drawing=false;
      this._start={x,y};this._lastSample={x,y};this._contactAge=0;this._hasDrawn=false;
      this._lastHoldMs=Number.isFinite(nowMs)?nowMs:null;
      this.completionSource=null;this.releasePoint=null;
      this.needsMoreMagic=false;this.resetContactEnergy();
      this._energyPoint={x,y};
      return true;
    }
    move(id,x,y,nowMs,{ending=false}={}){
      if(this.paused||this.pointerId===null||id!==this.pointerId||
        !Number.isFinite(x)||!Number.isFinite(y))return false;
      if(ending){
        // Lifting can shift a touch centroid. Its endpoint may finish existing
        // ink, but cannot turn a tap/settled hold into a newly drawn gesture.
        if(this.advanceHold(0,nowMs)||!this._drawing)return false;
      }else{
        this._lastSample={x,y};
        const moving=this._hasDrawn
          ?Math.hypot(x-this._origin.x,y-this._origin.y)>(this._drawing?DRAW_STILL_SLOP:HOLD_SLOP)
          :Math.hypot(x-this._start.x,y-this._start.y)>=TAP_SLOP;
        // Evaluate reported motion before a delayed frame can finish a hold.
        if(moving){
          this.advanceHold(0,nowMs,true);
          this._origin={x,y};this._drawing=true;this._hasDrawn=true;
        }else if(this.advanceHold(0,nowMs))return false;
        if(!this._drawing)return false;
      }
      const distance=Math.hypot(x-this._point.x,y-this._point.y);
      if(distance<2)return false;
      this.distance=Math.min(1e6,this.distance+distance);this._point={x,y};
      // Lift-only endpoint shifts and tiny jitter add no interaction evidence.
      const evidence=this._energyPoint?Math.hypot(x-this._energyPoint.x,y-this._energyPoint.y):0;
      if(!ending&&evidence>DRAW_STILL_SLOP){
        this._strokeDistance=Math.min(1e6,this._strokeDistance+evidence);this._energyPoint={x,y};
        if(this._lastDrawAge!==null)this._drawTime+=Math.min(.15,Math.max(0,this._contactAge-this._lastDrawAge));
        this._lastDrawAge=this._contactAge;
      }
      return true;
    }
    advanceHold(dt,nowMs,moving=false){
      // Contact duration uses real active time, including the interval between
      // the last animation frame and pointerup on a low-frame-rate device.
      let elapsed=0;
      if(Number.isFinite(nowMs)){
        if(this._lastHoldMs!==null&&nowMs<this._lastHoldMs)return;
        if(this._lastHoldMs!==null)elapsed=(nowMs-this._lastHoldMs)/1000;
        this._lastHoldMs=nowMs;
      }else if(dt>0){
        elapsed=dt;this._lastHoldMs=null;
      }
      this._contactAge+=elapsed;
      const previousHold=this._holdAge;
      this._holdAge=moving?0:this._holdAge+elapsed;
      if(moving)return false;
      this._chargeTime+=Math.max(0,this._holdAge-HOLD_SETTLE_SECONDS)-Math.max(0,previousHold-HOLD_SETTLE_SECONDS);
      // The same finger can draw, stop to charge, then draw again. The quiet
      // clock also runs on RAF, so stopping needs no extra pointermove event.
      if(this._drawing&&this._holdAge+1e-9>=HOLD_SETTLE_SECONDS){
        this._drawing=false;this._origin={...this._lastSample};
      }
      if(this._holdAge+1e-9<HOLD_SECONDS)return false;
      this._holdAge=HOLD_SECONDS;
      this.finishPress('autoHold');
      return true;
    }
    finishPress(source){
      this.completionSource=source;
      this._energy=Math.min(REQUIRED_ENERGY,this._energy+(source==='tap'?1:this.contactEnergy));
      this.resetContactEnergy();
      if(source==='tap')this.lastTap=Object.freeze({x:this._start.x,y:this._start.y,sequence:++this.tapCount});
      this.releasePoint=source==='hold'||source==='autoHold'
        ?{x:this._origin.x,y:this._origin.y,age:this._holdAge}:null;
      this.pointerId=null;this._point=null;this._origin=null;this._holdAge=0;this._lastHoldMs=null;
      this._start=null;this._lastSample=null;this._contactAge=0;this._hasDrawn=false;this._drawing=false;
      this.elapsed=0;
      // Voluntary releases stay editable during the quiet period. A full hold,
      // or a filled tap star accepted by the host, commits the automatic sequence.
      this.state=source?'WAITING':'DRAWING';
    }
    commitTapCharge(){
      // The host calls this after the just-released tap fills a merged star.
      // Reuse automatic hold choreography, keeping both inward waves before
      // gathering and leaving the certification outcome untouched.
      if(this.paused||this.state!=='WAITING'||this.pointerId!==null||
        this.completionSource!=='tap'||!this.hasEnoughMagic)return false;
      this.completionSource='autoTap';this.elapsed=0;this.needsMoreMagic=false;
      return true;
    }
    up(id,{cancelled=false,nowMs}={}){
      if(this.paused||this.pointerId===null||id!==this.pointerId)return false;
      if(cancelled){this.cancelPointer();return true;}
      if(this.advanceHold(0,nowMs))return true;
      const contact=this.holdFrame;
      const source=!this._hasDrawn&&this._contactAge<=TAP_SECONDS+1e-9?'tap'
        :contact?.ready?'hold':contact?.active?'release':this._hasDrawn?'draw':'release';
      this.finishPress(source);
      return true;
    }
    cancelPointer(){
      // Lifecycle cancellation must still release capture while animation is paused.
      this.resetContactEnergy();this.needsMoreMagic=false;
      this.pointerId=null;this._point=null;this._origin=null;this._holdAge=0;this._lastHoldMs=null;
      this._start=null;this._lastSample=null;this._contactAge=0;this._hasDrawn=false;
      if(this.state==='DRAWING'||(this.state==='WAITING'&&!this.committed)){
        this.state='DRAWING';this.elapsed=0;this._drawing=false;
        this.completionSource=null;this.releasePoint=null;
      }
    }
    step(dt,nowMs){
      if(this.paused||!Number.isFinite(dt)||dt<0)return;
      if(this.state==='DRAWING'&&this.pointerId!==null){
        this.advanceHold(dt,nowMs);
        return;
      }
      if(this.state==='WAITING'&&!this.hasEnoughMagic){
        this.elapsed=Math.min(QUIET_SECONDS,this.elapsed+Math.min(dt,.05));
        this.needsMoreMagic=this.elapsed+1e-9>=QUIET_SECONDS;
        return;
      }
      if(!this.duration)return;
      let remaining=Math.min(dt,.05);
      while(remaining>0&&this.duration){
        if(this.holdAtReveal&&this.state==='REVEAL'){
          this.elapsed+=remaining;break;
        }
        const duration=this.duration,untilEnd=Math.max(0,duration-this.elapsed);
        if(remaining+1e-9<untilEnd){this.elapsed+=remaining;break;}
        remaining=Math.max(0,remaining-untilEnd);
        // Rare-element openings occupy their own clock after the last orb
        // reaches the core. Material/scan time only starts when FORM begins.
        this.state=this.state==='GATHER'&&this.awakeningEnabled?'AWAKEN':NEXT[this.state];this.elapsed=0;
      }
    }
  }
  root.RevealFlow=RevealFlow;
})(globalThis);

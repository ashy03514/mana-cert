'use strict';
const assert=require('node:assert/strict');
require('../js/audio.js');
class Param{
  constructor(){this.events=[];}
  setValueAtTime(value,time){this.events.push({type:'set',value,time});}
  exponentialRampToValueAtTime(value,time){this.events.push({type:'ramp',value,time});}
}
class Node{
  constructor(kind){this.kind=kind;this.frequency=new Param();this.gain=new Param();this.started=[];this.stopped=[];this.disconnected=false;}
  connect(target){this.target=target;}
  disconnect(){this.disconnected=true;}
  start(time){if(this.failStart)throw Error('start failed');this.started.push(time);}
  stop(time){this.stopped.push(time);}
}
class Context{
  constructor(){this.state='running';this.currentTime=10;this.destination={};this.nodes=[];this.oscillators=0;}
  createGain(){const node=new Node('gain');this.nodes.push(node);return node;}
  createOscillator(){
    if(++this.oscillators===this.failOscillatorAt)throw Error('allocation failed');
    const node=new Node('oscillator');node.failStart=this.oscillators===this.failStartAt;this.nodes.push(node);return node;
  }
  createBufferSource(){const node=new Node('buffer');this.nodes.push(node);return node;}
  resume(){this.state='running';return Promise.resolve();}
}
const manager=()=>{const audio=new AudioManager({AudioContext:Context});audio.unlock();return audio;};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} differs from ${b}`);

const unsupported=new AudioManager({});unsupported.unlock();assert.equal(unsupported.play('muggleReveal'),false);
const silent=manager();silent.context.state='suspended';assert.equal(silent.play('muggleReveal'),false);
assert.equal(silent.context.nodes.length,0);silent.context.state='running';silent.setEnabled(false);
assert.equal(silent.play('muggleReveal'),false);assert.equal(silent.context.nodes.length,0);
silent.setEnabled(true);assert.equal(silent.play('muggleReveal'),true);silent.stop();

const audio=manager(),random=Math.random;
Math.random=()=>{throw Error('audio must not consume outcome randomness');};
try{assert.equal(audio.play('muggleReveal'),true);}finally{Math.random=random;}
assert.equal(audio.voices.size,3);
const voices=[...audio.voices];
for(const {source,gain} of voices){
  assert.equal(source.type,'sine');assert.equal(source.started[0],10);close(source.stopped[0],11.82);
  assert.equal(source.frequency.events.length,1,'the glass tone has no failure-like pitch dive');
  assert.ok(source.frequency.events[0].value>=700&&source.frequency.events[0].value<2000);
  const envelope=gain.gain.events;
  assert.ok(envelope.every((event,index)=>event.value>0&&event.value<=.006&&(!index||event.time>envelope[index-1].time)));
  const peaks=envelope.filter((event,index)=>index>0&&index<envelope.length-1&&event.value>envelope[index-1].value&&event.value>envelope[index+1].value);
  assert.equal(peaks.length,2,'the core sounds exactly two gentle breaths');
  close(peaks[0].time-10,.45);close(peaks[1].time-10,.85);
  assert.ok(peaks[1].value<peaks[0].value,'the second attempt fades instead of escalating');
  close(envelope.at(-1).time-10,1.8);assert.equal(envelope.at(-1).value,.0001);
}
assert.equal(new Set(voices.map(v=>v.source.frequency.events[0].value)).size,3,'three distinct glass partials');
const count=audio.context.nodes.length;
assert.equal(audio.play('muggleReveal'),false,'duplicate cue is throttled');
assert.equal(audio.context.nodes.length,count,'duplicate playback cannot allocate nodes');
assert.equal(audio.play('touch'),true);assert.equal(audio.voices.size,4);assert.equal(audio.play('movement'),false);
audio.setEnabled(false);assert.equal(audio.voices.size,0);assert.equal(audio.last.size,0);
assert.ok(audio.context.nodes.every(node=>node.disconnected),'muting disconnects all partials');
assert.ok(voices.every(voice=>voice.source.onended===null&&voice.source.stopped.length===2));
audio.setEnabled(true);assert.equal(audio.play('muggleReveal'),true,'retry can play a fresh cue');audio.stop();

const busy=manager();busy.play('touch');busy.play('gather');const busyCount=busy.context.nodes.length;
assert.equal(busy.play('muggleReveal'),false,'a complete cue needs three free voices');
assert.equal(busy.context.nodes.length,busyCount,'voice pressure cannot produce a partial chord');assert.equal(busy.voices.size,2);busy.stop();
const room=manager();room.play('touch');assert.equal(room.play('muggleReveal'),true);assert.equal(room.voices.size,4);
for(const voice of [...room.voices])voice.source.onended();
assert.equal(room.voices.size,0);assert.ok(room.context.nodes.every(node=>node.disconnected),'natural completion releases every node');

for(const failure of ['failOscillatorAt','failStartAt']){
  const broken=manager();broken.play('touch');const existing=[...broken.voices][0];
  broken.context[failure]=3;
  assert.equal(broken.play('muggleReveal'),false);assert.equal(broken.voices.size,1,'failed cue preserves other audio');
  assert.equal(broken.last.has('muggleReveal'),false);
  assert.ok(broken.context.nodes.filter(node=>node!==existing.source&&node!==existing.gain).every(node=>node.disconnected),failure+' cleans partial allocation');
  broken.stop();assert.ok(broken.context.nodes.every(node=>node.disconnected));
}
const custom=manager(),buffer={duration:1.4};custom.setBuffer('muggleReveal',buffer);
assert.equal(custom.play('muggleReveal'),true);assert.equal(custom.voices.size,1);
const customVoice=[...custom.voices][0];assert.equal(customVoice.source.kind,'buffer');assert.equal(customVoice.source.buffer,buffer);custom.stop();
for(const [requested,expected] of [[undefined,2.1],[1.2,1.2],[2.5,2.5],[4,4],[0,1.2],[10,4],[NaN,2.1],[Infinity,2.1]]){
  const hum=manager();assert.equal(hum.play('muggleGather',requested),true);
  assert.equal(hum.voices.size,1);
  const {source,gain}=[...hum.voices][0];assert.equal(source.type,'sine');
  assert.equal(source.frequency.events[0].value,110);assert.equal(source.frequency.events.at(-1).value,145);
  close(source.frequency.events.at(-1).time,10+expected);close(source.stopped[0],10+expected+.02);
  assert.ok(gain.gain.events.every(e=>e.value>0&&e.value<=.01),'collection hum stays quiet');
  close(gain.gain.events.at(-1).time,10+expected);assert.equal(gain.gain.events.at(-1).value,.0001);
  assert.equal(hum.play('muggleGather',requested),false,'duplicate collection cue is throttled');
  hum.context.currentTime+=expected;
  assert.equal(hum.play('muggleReveal'),true,'glass cue fits alongside the last20ms of the hum');
  assert.equal(hum.voices.size,4);assert.equal(hum.play('touch'),false);
  source.onended();assert.equal(hum.voices.size,3);assert.ok(source.disconnected&&gain.disconnected);
  hum.setEnabled(false);assert.equal(hum.voices.size,0);assert.equal(hum.last.size,0);
  assert.ok(hum.context.nodes.every(node=>node.disconnected));
  assert.equal(hum.play('muggleGather',requested),false);
}
for(const failure of ['failOscillatorAt','failStartAt']){
  const broken=manager();broken.context[failure]=1;
  assert.equal(broken.play('muggleGather',4),false);assert.equal(broken.voices.size,0);
  assert.ok(broken.context.nodes.every(node=>node.disconnected),'failed hum cleans nodes');
  assert.equal(broken.last.has('muggleGather'),false);
}
const humBuffer=manager(),longBuffer={duration:5};humBuffer.setBuffer('muggleGather',longBuffer);
assert.equal(humBuffer.play('muggleGather',4),true);
const buffered=[...humBuffer.voices][0];assert.equal(buffered.source.kind,'buffer');assert.equal(buffered.source.buffer,longBuffer);
close(buffered.source.stopped[0],14.02);humBuffer.stop();
const normal=manager();normal.play('touch',4);close([...normal.voices][0].source.stopped[0],10.14);
normal.stop();
console.log('PASS muggle audio: bounded low hum, quiet glass partials, two fading breaths, 1.8s envelope, guards, deterministic playback, voice cap, mute/retry/completion/failure cleanup and custom buffer.');

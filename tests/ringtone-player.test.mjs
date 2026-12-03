import test from 'node:test';
import assert from 'node:assert/strict';
import {createRingtonePlayer} from '../ringtone.js';

test('player loops short audio, plays long audio once, and stops manually or at duration',async()=>{
 const old={Audio:globalThis.Audio,setTimeout:globalThis.setTimeout,clearTimeout:globalThis.clearTimeout};
 let duration=1.4,latest,timers=[];
 class Audio {
  constructor(){this.duration=duration;this.events={};latest=this;}
  async play(){this.playing=true;}
  pause(){this.playing=false;}
  removeAttribute(){}
  load(){}
  addEventListener(name,fn){this.events[name]=fn;}
 }
 try{
  globalThis.Audio=Audio;globalThis.setTimeout=(fn,ms)=>{timers.push({fn,ms});return timers.length;};globalThis.clearTimeout=()=>{};
  const player=createRingtonePlayer();assert.equal(await player.play(null,70),30000);assert.equal(latest.loop,true);assert.equal(timers.at(-1).ms,30000);timers.at(-1).fn();assert.equal(latest.playing,false);
  duration=65000/1000;assert.equal(await player.play(null,40),65000);assert.equal(latest.loop,false);assert.equal(timers.at(-1).ms,65000);assert.equal(latest.volume,.4);latest.events.ended();assert.equal(latest.playing,false);
  await player.play(null,50);player.stop();assert.equal(latest.playing,false);
 }finally{Object.assign(globalThis,old);}
});

test('web audio gain supports 200%, live adjustment and disconnection on stop',async()=>{
 const saved={Audio:globalThis.Audio,AudioContext:globalThis.AudioContext};let latest,node,disconnected=0;
 class Audio{constructor(){latest=this;this.duration=60;}async play(){}pause(){}removeAttribute(){}load(){}addEventListener(){}}
 class AudioContext{createMediaElementSource(){return {connect(){},disconnect(){disconnected++;}};}createGain(){return node={gain:{value:0},connect(){},disconnect(){disconnected++;}};}async resume(){}}
 try{globalThis.Audio=Audio;globalThis.AudioContext=AudioContext;const p=createRingtonePlayer();await p.play(null,200);assert.equal(latest.volume,1);assert.equal(node.gain.value,2);p.setVolume(150);assert.equal(node.gain.value,1.5);p.setVolume(0);assert.equal(node.gain.value,0);p.stop();assert.equal(disconnected,2);}finally{Object.assign(globalThis,saved);}
});

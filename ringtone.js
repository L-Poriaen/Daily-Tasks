export const DEFAULT_RINGTONE_URL='assets/冰冰冰.mp3';
export const RINGTONE_DURATION_MS=30000;
export function ringtoneDuration(duration){return Math.max(RINGTONE_DURATION_MS,Number.isFinite(duration)&&duration>0?duration*1000:0);}

export function createRingtonePlayer(){
  let audio=null,timer=null,objectUrl=null,context=null,source=null,gain=null;
  function setVolume(volume){
    const value=Math.max(0,Math.min(200,Number(volume)||0))/100;
    if(!audio)return;
    if(gain){audio.volume=1;gain.gain.value=value;}
    else audio.volume=Math.min(1,value);
  }
  function stop(){
    clearTimeout(timer);timer=null;
    if(audio){audio.pause();audio.removeAttribute('src');audio.load();audio=null;}
    if(source){source.disconnect();source=null;}if(gain){gain.disconnect();gain=null;}
    if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null;}
  }
  async function play(blob,volume){
    stop();
    const url=blob?(objectUrl=URL.createObjectURL(blob)):DEFAULT_RINGTONE_URL;
    const next=new Audio(url);audio=next;next.loop=true;
    try{
      const AudioContext=globalThis.AudioContext||globalThis.webkitAudioContext;
      if(AudioContext)try{
        context ||= new AudioContext();source=context.createMediaElementSource(next);gain=context.createGain();
        source.connect(gain);gain.connect(context.destination);await context.resume();
      }catch{stop();throw Error('无法初始化铃声音量，请重试。');}
      if(audio!==next)return;
      setVolume(volume);
      await next.play();
      if(audio!==next)return;
      const configure=()=>{
        if(audio!==next)return;
        next.loop=!Number.isFinite(next.duration)||next.duration<30;
        clearTimeout(timer);timer=setTimeout(stop,ringtoneDuration(next.duration));
      };
      configure();next.addEventListener('loadedmetadata',configure,{once:true});
      next.addEventListener('ended',()=>{if(audio===next)stop();},{once:true});
      return ringtoneDuration(next.duration);
    }catch(error){if(audio!==next)return;stop();throw error;}
  }
  return {play,stop,setVolume};
}

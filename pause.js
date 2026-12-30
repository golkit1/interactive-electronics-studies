// Shared pause button. Load it in <head>, before the page's own script, and add <button id="pause"></button>.
// While paused, page time (performance.now, requestAnimationFrame), audio and CSS animations stand still.
// The page keeps drawing, so knobs and show/hide buttons still update the frozen picture.
(()=>{
const real=performance.now.bind(performance),raf=window.requestAnimationFrame.bind(window);
let paused=false,at=0,skipped=0,lastFrame=0,held=[];const ctxs=[];
const now=()=>paused?at:real()-skipped;
performance.now=now;
window.requestAnimationFrame=cb=>raf(t=>{lastFrame=Math.max(lastFrame,paused?at:t-skipped);cb(lastFrame)});

const Native=window.AudioContext||window.webkitAudioContext;
if(Native){
  class PausableContext extends Native{
    constructor(...a){super(...a);ctxs.push(this);this.pauseGain=this.createGain();plug.call(this.pauseGain,this.destination);if(paused)set(false)}
    resume(){if(paused)set(false);return super.resume()}                    // turning the sound on also ends the pause
  }
  const plug=AudioNode.prototype.connect;
  AudioNode.prototype.connect=function(to,...r){return plug.call(this,to===this.context.destination&&this.context.pauseGain||to,...r)};
  window.AudioContext=window.webkitAudioContext=PausableContext;
}
function set(v){
  if(v===paused)return;
  if(v){at=now();paused=true;held=ctxs.filter(c=>c.state==='running');
    for(const c of held)c.pauseGain.gain.setTargetAtTime(0,c.currentTime,.006);
    setTimeout(()=>{if(paused)for(const c of held)c.suspend()},35)}          // short fade, so that there is no click
  else{skipped=real()-at;paused=false;
    for(const c of held){c.pauseGain.gain.cancelScheduledValues(0);c.pauseGain.gain.setTargetAtTime(1,c.currentTime,.006);Native.prototype.resume.call(c).catch(()=>{})}held=[]}
  window.PAUSED=paused;document.documentElement.classList.toggle('is-paused',paused);
  const b=document.getElementById('pause');if(b){b.setAttribute('aria-pressed',paused);b.textContent=paused?'▸ המשך':'⏸ פאוזה'}
}
const css=document.createElement('style');
css.textContent='.is-paused *,.is-paused *::before,.is-paused *::after{animation-play-state:paused!important}'
 +'.pause-own{font:500 14px/1.2 inherit;font-family:inherit;min-height:36px;padding:0 14px;border-radius:8px;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer}.pause-own[aria-pressed=true]{background:#17181a;color:#fff}';
document.head.appendChild(css);
// a trigger, a preset, a tab or a reset ends the pause, otherwise nothing would seem to happen
const GO='#trig,#eTrig,#vTrig,#kick,#brains,#gateBtn,#jump,#reset,#rst,#bReset,#bCharge,#bDis,#tabs button,#vars button,#modes button,[data-go]';
addEventListener('click',e=>{if(!e.target.closest)return;
  if(e.target.closest('#pause')){e.stopPropagation();set(!paused)}
  else if(paused&&e.target.closest(GO))set(false)},true);
addEventListener('keydown',e=>{if(paused&&(e.code==='Space'||e.key==='Enter')&&!(e.target.closest&&e.target.closest('#pause')))setTimeout(()=>{if(e.defaultPrevented)set(false)})});
document.addEventListener('DOMContentLoaded',()=>{const b=document.getElementById('pause');if(b){b.type='button';b.setAttribute('aria-pressed','false');b.textContent='⏸ פאוזה'}});
})();

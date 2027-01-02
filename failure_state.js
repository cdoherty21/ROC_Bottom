// All values are seconds, except CSS colours, time scale multiplier and contrast.
export const FAILURE = Object.freeze({
  slowScale: .2, slowEase: .3, slamAt: .5, slamDuration: .15,
  gradeDuration: .35, holdDuration: 3, fadeDuration: .8, revealDuration: .65,
  contrast: .15, vignette: .72, fovPunch: .12, orbitRadians: .48,
  flatlined: {text: 'FLATLINED', color: '#D92626'},
  cuffed: {text: 'CUFFED', color: '#266DD9'}
});
const clamp = n => Math.max(0, Math.min(1, n));
const smooth = n => { n=clamp(n); return n*n*(3-2*n); };
const easeOut = n => 1-(1-clamp(n))**3;

// The cinematic clock is deliberately independent of the simulation clock. The
// adapter owns presentation, sound, and the existing destination respawn system.
export class FailureStateManager {
  constructor(hooks = {}, config = FAILURE) { this.hooks=hooks;this.config=config;this.state=null; }
  get active(){return !!this.state;}
  get timeScale(){return this.state?.scale ?? 1;}
  get cinematic(){return this.state?.phase==='impact';}
  TriggerFlatlined(respawn){return this.trigger('flatlined',respawn);}
  TriggerCuffed(respawn){return this.trigger('cuffed',respawn);}
  trigger(kind,respawn){
    if(this.active||!['flatlined','cuffed'].includes(kind)||typeof respawn!=='function')return false;
    this.state={kind,phase:'impact',elapsed:0,scale:1,slammed:false,respawn};
    this.hooks.begin?.(kind,this.config[kind]);
    this.hooks.lowPass?.(true);
    this.hooks.render?.(this.sample());
    return true;
  }
  sample(){
    const s=this.state,c=this.config;if(!s)return null;
    const t=s.elapsed, fadeAt=c.slamAt+c.holdDuration;
    const cinematic=s.phase==='impact', grade=cinematic?smooth((t-c.slamAt)/c.gradeDuration):0;
    return {kind:s.kind,phase:s.phase,elapsed:t,timeScale:s.scale,grade,
      contrast:c.contrast*grade,vignette:c.vignette*grade,
      textVisible:cinematic&&t>=c.slamAt,textScale:1+.5*(1-easeOut((t-c.slamAt)/c.slamDuration)),
      black:cinematic?smooth((t-fadeAt)/c.fadeDuration):s.phase==='waiting'?1:1-smooth(t/c.revealDuration),
      orbit:c.orbitRadians*smooth(t/(fadeAt+c.fadeDuration)),zoom:c.fovPunch*easeOut(t/c.slowEase)};
  }
  tick(realDt){
    const s=this.state,c=this.config;if(!s||!Number.isFinite(realDt)||realDt<0)return;
    if(s.phase==='waiting')return;
    s.elapsed+=realDt;
    if(s.phase==='impact'){
      s.scale=1+(c.slowScale-1)*smooth(s.elapsed/c.slowEase);
      if(!s.slammed&&s.elapsed>=c.slamAt){s.slammed=true;this.hooks.impact?.(s.kind);}
      if(s.elapsed>=c.slamAt+c.holdDuration+c.fadeDuration){
        s.phase='waiting';s.scale=1;s.elapsed=0;
        this.hooks.render?.(this.sample()); // black, normal canvas grade and time
        this.hooks.lowPass?.(false);
        this.hooks.restore?.();
        // Callback may complete synchronously (home fallback) or after streamed travel.
        const complete=()=>{if(this.state===s&&s.phase==='waiting'){s.phase='reveal';s.elapsed=0;}};
        this.hooks.respawnPlayer?.(s.respawn,complete);
        return;
      }
    }else if(s.elapsed>=c.revealDuration){
      this.state=null;this.hooks.render?.(null);this.hooks.end?.();return;
    }
    this.hooks.render?.(this.sample());
  }
}

// CSS grades the actual 3D canvas, NOT the colored title. This works in Low mode
// without allocating render targets or adding any WebGL passes in normal play.
export function failureOverlay(canvas,doc=document){
  const root=doc.createElement('div');root.id='roc-failure';root.hidden=true;
  root.innerHTML='<div class="rf-vignette"></div><div class="rf-banner" role="status" aria-live="assertive"><strong></strong></div><div class="rf-black"></div>';
  doc.body.append(root);
  const vignette=root.querySelector('.rf-vignette'),banner=root.querySelector('.rf-banner'),label=banner.querySelector('strong'),black=root.querySelector('.rf-black');
  const before={filter:canvas.style.filter};
  return {
    begin(kind,theme){before.filter=canvas.style.filter;root.hidden=false;doc.body.classList.add('roc-failing');label.textContent=theme.text;label.style.color=theme.color;},
    render(s){
      if(!s){root.hidden=true;canvas.style.filter=before.filter;doc.body.classList.remove('roc-failing');return;}
      canvas.style.filter=s.grade>0?`grayscale(${s.grade}) contrast(${1+s.contrast})`:before.filter;
      vignette.style.opacity=s.vignette;banner.style.visibility=s.textVisible?'visible':'hidden';
      label.style.transform=`scale(${s.textScale})`;black.style.opacity=s.black;
    }
  };
}

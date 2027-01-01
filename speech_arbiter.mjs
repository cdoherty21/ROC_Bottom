// Exclusive speech ownership. Audio effects may coexist, voices never overlap.
export class SpeechArbiter {
 current=null;
 claim(owner,priority,cancel){
  if(this.current?.owner===owner)return true;
  if(this.current&&this.current.priority>=priority)return false;
  const old=this.current;this.current={owner,priority,cancel};old?.cancel?.();return true;
 }
 release(owner){if(this.current?.owner===owner)this.current=null;}
 preemptBelow(priority){const old=this.current;if(old&&old.priority<priority){this.current=null;old.cancel?.();}}
}
export const speechArbiter=new SpeechArbiter();

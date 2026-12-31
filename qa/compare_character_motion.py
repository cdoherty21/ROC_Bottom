"""Compare actual browser traces at equivalent steady game speeds (metres)."""
import json,math,statistics,sys
from pathlib import Path
def measure(tr):
 out={}
 for gait,samples in tr['gaits'].items():
  slip=[];sole=[];speeds=[];phaseRate=[];tot=0;walkW=[];head=[];contacts=0
  threshold={'walk':1.25,'jog':3.0,'sprint':5.6,'turn':2.5}[gait]
  for a,b in zip(samples,samples[1:]):
   dt=b['t']-a['t']
   if not dt>0 or min(a['speed'],b['speed'])<threshold:continue
   speeds.append(b['speed']); phaseRate.append(((b['phase']-a['phase'])%1)/dt)
   walkW.append(b['weights'].get('Walk_Loop',0));head.append(b['head'][1]-b['z']);contacts+=b.get('footfall',False)
   tot+=math.hypot(b['x']-a['x'],b['y']-a['y'])
   for left,right in zip(a['feet'],b['feet']):
    if left['sole'] is not None:sole.append(left['sole'])
    if max(left['gap'],right['gap'])<.075 and min(left['gap'],right['gap'])>-.11:
     slip.append(math.hypot(right['toe'][0]-left['toe'][0],right['toe'][2]-left['toe'][2])/dt)
  pct=lambda v,p:sorted(v)[int((len(v)-1)*p)] if v else None
  out[gait]={'distanceM':tot,'speedMps':statistics.mean(speeds) if speeds else None,'supportSamples':len(slip),'supportSlipMedianMps':pct(slip,.5),'supportSlip90Mps':pct(slip,.9),'lowestSoleM':min(sole) if sole else None,'phaseRateMedian':pct(phaseRate,.5),'walkWeightMedian':pct(walkW,.5),'headBobRangeM':max(head)-min(head) if head else None,'footfalls':contacts}
 return out
a,b=[measure(json.loads(Path(f).read_text())) for f in sys.argv[1:3]]
print(json.dumps({'baseline':a,'candidate':b},indent=2))

if '--assert' in sys.argv:
 assert abs(b['walk']['speedMps']-1.55)<.12,b
 assert b['walk']['walkWeightMedian']>.98,b
 assert 1.1<=b['jog']['phaseRateMedian']<=1.9,b
 assert 1.1<=b['sprint']['phaseRateMedian']<=2.1,b
 assert all(b[n]['footfalls']>=2 for n in ('walk','jog','sprint')),b
 assert all(b[n]['lowestSoleM']>-.10 for n in ('walk','jog','sprint')),b

"""Offline integrity and decode validation for the complete public named bank."""
import hashlib,json,pathlib,subprocess,math
root=pathlib.Path(__file__).resolve().parents[1]
bank=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {ACT_ONE_VOICE_V2} from './act_one_voice_v2.mjs';console.log(JSON.stringify(ACT_ONE_VOICE_V2));"],cwd=root))
assert len(bank)==321
total=0;duration=0;max_padding=0
for id,clip in bank.items():
 p=root/clip['url'].lstrip('/');b=p.read_bytes();assert hashlib.sha256(b).hexdigest()==clip['sha256'],id
 probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(p)]))
 assert len(probe['streams'])==1 and probe['streams'][0]['codec_name']=='mp3',id
 a=probe['streams'][0];assert int(a['sample_rate'])==24000 and a['channels']==1,id
 secs=float(probe['format']['duration']);assert math.isfinite(secs) and secs>0,id
 # MP3 container duration differs across ffprobe versions because encoder
 # lead, delay and final frame padding may be counted or trimmed differently.
 # Verify the real signed-16-bit decoded mono PCM sample count instead.
 pcm=subprocess.check_output(['ffmpeg','-v','error','-i',str(p),'-f','s16le','-acodec','pcm_s16le','-'])
 decoded=len(pcm)/48000;diff=abs(decoded-clip['duration']);max_padding=max(max_padding,diff)
 assert decoded>0 and diff<.18,(id,decoded,clip['duration'],secs)
 total+=len(b);duration+=decoded
print('Decoded',len(bank),'exact SHA256/24kHz mono MP3 clips;',round(duration,3),'seconds;',total,'bytes; maximum encoder-padding delta',round(max_padding,6),'seconds')

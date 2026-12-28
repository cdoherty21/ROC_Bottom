// Film the built-in tour: node film.mjs out.mp4 [WxH] [fps] [speed]
import {open} from './shot.mjs'; import {spawn} from 'child_process';
const [,, out, sz = '1280x720', fps = 24, speed = 1.3] = process.argv, [w, h] = sz.split('x').map(Number), {p, close} = await open(w, h, 'shot&dpr=1');
const total = await p.evaluate(() => app.TOUR), n = Math.floor(total/speed*fps), ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(fps), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], {stdio: ['pipe', 'inherit', 'inherit']}), t0 = Date.now();
for (let i = 0; i < n; i++) { const d = await p.evaluate(t => { app.time(t); app.tourAt(Math.min(app.TOUR-.001, t)); app.draw(); return document.querySelector('canvas').toDataURL('image/jpeg', .93); }, i/fps*speed); if (!ff.stdin.write(Buffer.from(d.split(',')[1], 'base64'))) await new Promise(r => ff.stdin.once('drain', r)); if (i % 100 === 0) console.log(i, '/', n, ((Date.now()-t0)/1000/(i+1)).toFixed(2), 's per frame'); }
ff.stdin.end(); await new Promise(r => ff.on('close', r)); await close(); console.log('done');

import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { REPO_ROOT } from './lib/qa-shared.js';

const dir = 'landing/public/assets/quick-notes';
mkdirSync(dir, {recursive:true});
// Five captioned scenes, six seconds each. Frames share a gentle push-in.
for (const vertical of [false,true]) {
  const size = vertical ? '1080x1920' : '1280x720';
  const base = vertical ? 'scale=2160:3840' : 'scale=2304:1440,pad=2560:1440:128:0:color=0x090d25';
  const input = vertical ? 'screenshots/vertical-%d.png' : 'screenshots/quick_notes_screenshot_%d_1280x800.png';
  const filters = [
    base, "zoompan=z='1+0.022*mod(on,144)/143':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=144:s="+size+":fps=24",
    "drawbox=x=0:y=ih-8:w=iw:h=8:color=0x9389ff:t=fill",
    "drawtext=fontfile='C\\:/Windows/Fonts/segoeuib.ttf':text='Get Quick Notes  ·  Chrome + Edge':fontsize="+(vertical?42:25)+":fontcolor=white:x=(w-text_w)/2:y="+(vertical?'h-155':'h-54')+":box=1:boxcolor=0x392c90:boxborderw=13:enable='gte(t,26)'",
    'fade=in:st=0:d=0.25','fade=out:st=29.8:d=0.2',
    'format=yuv420p'
  ];
  const result = spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-start_number','1','-i',input,'-vf',filters.join(','),'-frames:v','720','-c:v','libx264','-preset','veryfast','-crf','17','-movflags','+faststart',vertical?'screenshots/quick-notes-shorts.mp4':dir+'/quick-notes.mp4'],{cwd:REPO_ROOT,stdio:'inherit'});
  if(result.status !== 0) throw result.error || new Error('Video encode failed');
}

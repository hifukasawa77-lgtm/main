"""映像（film.mjs の出力）に曲・効果音・語りを付けて、公開用の mp4 にする。映像は描き直さない（コピーするだけ）。
  python3 mix.py <作業フォルダ> <事件id>... 　（作業フォルダ: film/<id>.mp4・film/<id>.jpg・au/cue-*.wav・au/sfx.wav・au/sfx.json・movies.json）
  語りがあれば vv/<id><0-4>.wav（say.py が作る）を場面の頭へ置き、そのあいだ曲と効果音を下げる。無ければ語り無しで仕上げる。
  声の大きさは全場面でそろえ、曲と効果音は声より13dB小さくなるまで下げる（一律の割合で下げると、戦の場面で声が埋もれる）。
  語りの入った動画には印（comment=VOICEVOX:青山龍星）を付け、入りと終わりの秒を narration/times.json に残す（検査が見る）"""
import sys, os, json, glob, subprocess, numpy as np
from scipy.io import wavfile
from scipy import signal
from PIL import Image
W, IDS = sys.argv[1], sys.argv[2:]; SR, N = 44100, 44100 * 30
rms = lambda x: float(np.sqrt((x ** 2).mean())); VO, GAP = .15, 10 ** (-13 / 20)  # 声の大きさ（鳴っている所のRMS）と、声に対する曲・効果音の大きさ（-13dB）
HERE = os.path.abspath(os.environ.get('MEDIA_DIR') or os.path.dirname(os.path.abspath(__file__)))  # 別のゲームは MEDIA_DIR と MEDIA_OUT で行き先を替える
OUT = os.environ.get('MEDIA_OUT') or os.path.join(HERE, '../../assets/bakumatsu/video'); os.makedirs(OUT, exist_ok=True)
def wav(f):
    sr, x = wavfile.read(f); x = x / 32768 if x.dtype == np.int16 else x.astype(float); x = np.stack([x, x], 1) if x.ndim == 1 else x
    return signal.resample_poly(x, SR, sr) if sr != SR else x
M, TAB, FX = json.load(open(f'{W}/movies.json')), json.load(open(f'{W}/au/sfx.json')), wav(f'{W}/au/sfx.wav')
for k in IDS:
    m = M[k]; bed = wav(f'{W}/au/cue-{m["cue"]}.wav')[:N].copy()
    for t, n, v in m['sfx']:
        a, d = TAB[n]; x = FX[int(a * SR):int((a + d) * SR)]; i = int(t * SR); x = x[:N - i]; bed[i:i + len(x)] += x * v * .62
    vo = np.zeros((N, 2)); duck = np.ones(N); at = []
    if all(os.path.exists(f'{W}/vv/{k}{i}.wav') for i in range(5)):
        end = 0
        for i in range(5):
            x = wav(f'{W}/vv/{k}{i}.wav'); q = max(end + .25, i * 6 + .55); end = q + len(x) / SR; at.append([round(q, 2), round(end, 2)])
            if end > min(30 - .4, i * 6 + 6.4): raise SystemExit(f'{k} の語り{i}が長すぎる {len(x) / SR:.1f}秒')
            j = int(q * SR); x = x * VO / rms(x[np.abs(x[:, 0]) > .01]); vo[j:j + len(x)] += x; a, b = max(0, j - int(.25 * SR)), int((end + .15) * SR)
            duck[a:b] = np.clip(VO * GAP / max(1e-6, rms(bed[j:j + len(x)])), .07, .5)  # 曲の大きさは場面で違うので、声との差で決める
        duck = signal.filtfilt(*signal.butter(1, 3 / (SR / 2)), duck)
    x = bed * duck[:, None] + vo; x = np.tanh(x * 1.15 / .95) * .95; x = x * min(1, .93 / np.abs(x).max()); f = int(.7 * SR); x[-f:] *= np.linspace(1, 0, f)[:, None]
    wavfile.write(f'{W}/film/{k}.wav', SR, (x * 32767).astype(np.int16))
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{W}/film/{k}.mp4', '-i', f'{W}/film/{k}.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-t', '30', *(['-metadata', 'comment=VOICEVOX:青山龍星'] if at else []), '-movflags', '+faststart', f'{OUT}/{k}.mp4'], check=True)
    Image.open(f'{W}/film/{k}.jpg').convert('RGB').save(f'{OUT}/{k}.webp', quality=86, method=6)
    print(k, round(os.path.getsize(f'{OUT}/{k}.mp4') / 1e6, 2), 'MB 最大', round(float(np.abs(x).max()), 2), 'RMS', round(float(np.sqrt((x ** 2).mean())), 3), '語り', at or 'なし', flush=True)
    if at: json.dump(at, open(f'{W}/vv/{k}.json', 'w'))
T = {os.path.basename(f)[:-5]: json.load(open(f)) for f in sorted(glob.glob(f'{W}/vv/*.json'))}
if T: open(os.path.join(HERE, 'narration/times.json'), 'w').write('{\n' + ',\n'.join(f' "{k}": {json.dumps(v)}' for k, v in T.items()) + '\n}\n')

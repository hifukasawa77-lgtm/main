#!/usr/bin/env python3
"""志士編の斬り合いの背景を、手元の絵から作り直す（新しい画像は生成しない）。

  python3 scripts/bakumatsu-media/duel-backdrops.py [--out assets/bakumatsu/duel]

素材（どれも以前このサイト用に作った、人の写っていない絵）
  yoru     月夜の門前町 … 百鬼演武録 stage-0-temple-street。赤い月と赤い照り返しを、月白と行灯の色へ直す
  chikurin 朝の竹林     … 百鬼演武録 stage-1-bamboo-forest。夜の青を、朝焼けの色へ直す
  yugure   夕暮れの大舞台 … 志士編 journey の右側（山・寺・塔）と、門前町の濡れた床を合わせる
"""
import argparse, os
import numpy as np
from PIL import Image, ImageFilter
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
W, H = 1600, 800
SRC = {k: os.path.join(ROOT, v) for k, v in {
    'temple': 'assets/hyakki-gpt/stages/stage-0-temple-street-gpt-image-2.webp',
    'bamboo': 'assets/hyakki-gpt/stages/stage-1-bamboo-forest-gpt-image-2.webp',
    'journey': 'assets/character-events/journey.webp'}.items()}

def load(k, box=None, size=(W, H)):
    im = Image.open(SRC[k]).convert('RGB'); w, h = im.size
    if box: im = im.crop((int(box[0] * w), int(box[1] * h), int(box[2] * w), int(box[3] * h)))
    w, h = im.size; r = size[0] / size[1]
    if w / h > r: n = int(h * r); im = im.crop(((w - n) // 2, 0, (w - n) // 2 + n, h))
    else: n = int(w / r); im = im.crop((0, h - n, w, h))          # 足もとを残し、空の側を切る
    return np.asarray(im.resize(size, Image.LANCZOS), np.float32) / 255
lum = lambda a: (a * [0.3, 0.59, 0.11]).sum(-1, keepdims=True)
def blur(a, r): return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)), np.float32) / 255
def ramp(y0, y1): return np.clip((np.linspace(0, 1, H)[:, None, None] - y0) / (y1 - y0), 0, 1)
def save(name, a, out): Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')).save(os.path.join(out, name + '.webp'), quality=88, method=6)

def yoru():
    a = load('temple'); l = lum(a); red = np.clip((a[..., :1] - a[..., 1:].max(-1, keepdims=True)) * 3.2, 0, 1)   # 赤いところほど1
    top = 1 - ramp(0.48, 0.6); moon = red * top; glow = red * (1 - top); base = l + (a - l) * 0.55
    pale = np.clip(a.max(-1, keepdims=True) * 1.25, 0, 1) * np.array([0.98, 0.96, 0.86]); lamp = a.max(-1, keepdims=True) * np.array([1.0, 0.72, 0.4])
    b = base * (1 - red) + pale * moon + lamp * glow
    return np.clip(b * 1.6, 0, 1) ** 0.82 * np.array([0.92, 0.97, 1.1])

def chikurin():
    a = load('bamboo'); l = np.clip(lum(a) * 2.3, 0, 1) ** 0.74; y = np.linspace(0, 1, H)[:, None, None]
    dark, mid, light = np.array([0.10, 0.15, 0.10]), np.array([0.47, 0.55, 0.30]), np.array([1.0, 0.95, 0.80])   # 影は深い緑、日なたは生成り
    b = np.where(l < 0.5, dark + (mid - dark) * l * 2, mid + (light - mid) * (l * 2 - 1))
    sky = np.clip(1 - np.abs(np.linspace(-1, 1, W))[None, :, None] * 1.9, 0, 1) ** 1.4 * np.clip(1 - y / 0.62, 0, 1) ** 0.5   # 中央の空だけ朝焼け
    b = b * (1 - sky * 0.62) + (np.array([1.0, 0.80, 0.58]) * (0.55 + l * 0.5)) * sky * 0.62
    earth = ramp(0.70, 0.78); b = b * (1 - earth) + (l * np.array([0.86, 0.74, 0.52]) + np.array([0.05, 0.045, 0.03])) * earth
    mist = np.exp(-((y - 0.60) / 0.11) ** 2) * 0.30; return b * (1 - mist) + np.array([0.98, 0.92, 0.80]) * mist

def yugure():
    im = Image.open(SRC['journey']).convert('RGB'); w, h = im.size; far = im.crop((int(0.415 * w), int(0.17 * h), w, int(0.565 * h)))
    n = int(W * far.height / far.width); f = np.asarray(far.resize((W, n), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.2)), np.float32) / 255; k = int(H * 0.76)
    up = np.zeros((H, W, 3), np.float32); up[:k] = f[n - k:] if n >= k else np.concatenate([np.repeat(f[:1], k - n, 0), f]); up[k:] = up[k - 1:k]
    g = np.clip(lum(load('temple')) * 2.3, 0, 1) ** 0.85; warm = g * np.array([1.0, 0.68, 0.42]) + np.array([0.10, 0.055, 0.04])
    m = ramp(0.68, 0.725); return up * (1 - m) + warm * m
if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('--out', default=os.path.join(ROOT, 'assets/bakumatsu/duel')); o = p.parse_args().out; os.makedirs(o, exist_ok=True)
    for f in (yoru, chikurin, yugure): save(f.__name__, f(), o); print(f.__name__, os.path.getsize(os.path.join(o, f.__name__ + '.webp')) // 1024, 'KB')

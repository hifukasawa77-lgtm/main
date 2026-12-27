"""築城の絵（assets/sengoku/gpt/castles/build-<種>.webp と、建つ前の地面 build-<種>-bare.webp）を焼く。
  python3 scripts/bake-sengoku-build.py <素材フォルダ>     素材: hirajiro・hirayamajiro・yamajiro の .png と umajiro.webp
素材の取り出し方: assets/sengoku/gpt/map-castles/sengoku-map-castle-<種>-gpt-image-2.png は履歴にある
（git log --all --diff-filter=D --format=%H -1 -- <道> で消した版を探し、git show <版>^:<道>）。umajiro は assets/sengoku/gpt/map-sites/castle.webp。
要 Pillow・numpy・opencv-python-headless。地形で絵が替わる: 平地=平城、丘=平山城、山=山城、海辺=海城 """
from PIL import Image, ImageDraw, ImageFilter
import numpy as np, cv2, os, sys
S=sys.argv[1].rstrip('/')+'/'; O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/sengoku/gpt/castles/build-'); rng=np.random.default_rng(3)
def load(t):
    m=Image.open(S+t+('.webp' if t=='umajiro' else '.png')).convert('RGBA'); m=m.crop(m.getchannel('A').point(lambda v:255 if v>12 else 0).getbbox()); m.thumbnail((900,760),Image.LANCZOS); return m
def noise(h,w,s):
    a=np.zeros((h,w)); k=1
    for o in s: a+=k*np.asarray(Image.fromarray(rng.random((h//o+3,w//o+3)).astype('f4')).resize((w,h),Image.BICUBIC)); k*=.62
    return (a-a.min())/(a.max()-a.min())
def poly(m,P): im=Image.new('L',m.size,0); d=ImageDraw.Draw(im); [d.polygon(p,fill=255) for p in P]; return np.asarray(im)>0
def soil(h,w,c): return np.clip(np.array(c)*(.72+.4*noise(h,w,[60,24,9])[...,None]+.22*noise(h,w,[5,2])[...,None]),0,255)
def fill(m,mask):   # 建物の所を、まわりの地面から写し取って埋める
    a=np.asarray(m).astype('u1'); al=a[...,3]; mk=(cv2.dilate(mask.astype('u1'),np.ones((5,5)))&(al>40)).astype('u1'); hole=mk|(al<=40).astype('u1'); r=cv2.inpaint(a[...,:3],hole*255,5,cv2.INPAINT_TELEA).astype(float)
    good=np.argwhere((mk==0)&(al>200)); h,w=mk.shape; T=a[...,:3].astype(float)-cv2.GaussianBlur(a[...,:3],(0,0),7).astype(float); ys,xs=np.where(mk); g=good[rng.integers(0,len(good),1)]   # 細かいざらつきは地面から借りる
    tex=np.zeros_like(r); B=16
    for y in range(0,h,B):
        for x in range(0,w,B):
            if mk[y:y+B,x:x+B].any():
                for _ in range(40):
                    q=good[rng.integers(len(good))]; p=T[q[0]:q[0]+B,q[1]:q[1]+B]
                    if p.shape[:2]==(B,B) and not mk[q[0]:q[0]+B,q[1]:q[1]+B].any() and (al[q[0]:q[0]+B,q[1]:q[1]+B]>200).all(): t=tex[y:y+B,x:x+B]; t[:]=p[:t.shape[0],:t.shape[1]]; break
    out=a.copy(); f=cv2.GaussianBlur(mk.astype('f4'),(0,0),1.2)[...,None]; out[...,:3]=np.clip(a[...,:3]*(1-f)+(r+tex*.8)*f,0,255); return Image.fromarray(out,'RGBA')
def top(im,cx,y0,r,d,e=1.62):   # 天守の形に残った影を、なだらかな頂へ削る
    a=np.asarray(im).copy(); h,w=a.shape[:2]; Y,X=np.mgrid[0:h,0:w]; q=(X-cx)/r; c=y0+q*q*d+(noise(h,w,[24,9])-.5)*8; k=np.where(abs(q)<e,np.clip((Y-c)/2.5,0,1),1); a[...,3]=(a[...,3]*k).astype('u1'); return Image.fromarray(a,'RGBA')
for t in ('hirajiro','hirayamajiro','yamajiro','umajiro'):
    m=load(t); w,h=m.size; a=np.asarray(m).astype(float); R,G,B=a[...,0],a[...,1],a[...,2]; hi,lo=np.maximum(np.maximum(R,G),B),np.minimum(np.minimum(R,G),B); sat=(hi-lo)/np.maximum(hi,1); m.save(O+t+'.webp',quality=88,method=6)
    if t=='hirayamajiro':
        k=((sat<.34)|(B>R)).astype('u1'); k=cv2.morphologyEx(k,cv2.MORPH_OPEN,np.ones((3,3))); k=cv2.morphologyEx(k,cv2.MORPH_CLOSE,np.ones((13,13))); k|=poly(m,[[(168,60),(200,20),(262,0),(300,30),(318,110),(262,158),(160,120)],[(58,232),(120,240),(155,258),(235,268),(275,318),(338,254),(344,312),(272,380),(150,342),(56,312)],[(108,150),(180,158),(275,190),(290,130),(385,110),(392,184),(290,264),(200,246),(108,224)]]); b=top(fill(m,k>0),245,106,95,24)
    elif t=='yamajiro': b=fill(m,poly(m,[[(205,40),(232,2),(276,2),(310,62),(306,92),(262,112),(230,112),(186,80)],[(72,112),(120,84),(150,100),(146,130),(100,152),(72,138)],[(322,92),(352,64),(400,84),(404,108),(436,128),(442,172),(410,178),(340,136)],[(218,108),(256,108),(256,132),(218,130)]])); b=top(b,255,50,55,12,1.05)
    elif t=='hirajiro':
        b=np.asarray(m).copy(); k=poly(m,[[(54,82),(424,82),(444,192),(34,192)]]); up=np.arange(h)[:,None]<81; e=soil(h,w,(146,122,82)); f=cv2.GaussianBlur(k.astype('f4'),(0,0),1.5)[...,None]; b[...,:3]=b[...,:3]*(1-f)+e*f; b[...,3]=np.where(up&~k,0,b[...,3]); g=poly(m,[[(214,186),(262,186),(262,h),(214,h)]]); b[g&(b[...,3]>0),:3]=e[g&(b[...,3]>0)]*.92; b=Image.fromarray(b,'RGBA')
    else:
        Y,X=np.mgrid[0:h,0:w]; r=np.hypot((X-w/2)/(w*.5),(Y-h*.80)/(h*.19))+(noise(h,w,[70,30,12])-.5)*.3; b=Image.fromarray(np.dstack([soil(h,w,(150,128,90)),np.clip((1-r)/.12,0,1)*255]).astype('u1'),'RGBA')
    b.save(O+t+'-bare.webp',quality=84,method=6); print(t,m.size,os.path.getsize(O+t+'.webp'),os.path.getsize(O+t+'-bare.webp'))

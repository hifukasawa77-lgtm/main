import sys,numpy as np
from PIL import Image,ImageFilter
N=sys.argv[1];W,H=1672,941;SS=2;rng=np.random.default_rng(7)
hz=196  # 水平線
w,h=W*SS,(H-hz)*SS
yy=(np.arange(h)+.8)/SS;xx=(np.arange(w)/SS-W/2)
D=(260/(yy/ (H-hz) *9+.35))[:,None]     # 奥行き
X=xx[None,:]*D/520;Z=np.repeat(D,w,1)
sx=np.zeros((h,w),np.float32);sz=sx.copy();ht=sx.copy()
px=(D/520)*2.2                            # 1画素の広さ。細かい波は遠くで消す
for i in range(150):
    L=.55*(1.033**i);a=rng.normal(1.15,.75);k=2*np.pi/L;kx,kz=np.cos(a)*k,np.sin(a)*k
    amp=.0052*L**.78*rng.uniform(.5,1.2);ph=rng.uniform(0,6.28);f=np.exp(-(px*1.5/L)**2).astype(np.float32)
    t=(kx*X+kz*Z+ph).astype(np.float32);c=np.cos(t)*f;sx+=amp*kx*c;sz+=amp*kz*c;ht+=amp*np.sin(t)*f
n=np.sqrt(sx**2+sz**2+1);ny=1/n
view=np.clip(yy/(H-hz),0,1)[:,None];cosv=np.clip(.16+.55*view,0,1)
ci=np.clip(cosv*ny+(-sz/n)*np.sqrt(1-cosv**2),.02,1);fr=.02+.98*(1-ci)**5
deep=np.array([12,48,78]);lit=np.array([26,104,126]);sky0=np.array([214,206,190]);sky1=np.array([112,146,176])
up=np.clip(.55+sz*1.6+view*.4,0,1)[...,None];sky=sky0*(1-up)+sky1*up
body=deep+(lit-deep)*np.clip(.34+ht*2.6+sz*.9,0,1)[...,None]
im=body*(1-fr[...,None])+sky*fr[...,None]
sun=np.clip(1-np.abs((xx[None,:]-430)/ (150+yy[:,None]*.55)),0,1)
gl=np.clip((sx*.6+sz*1.2)*3.4-.5,0,1)**2*sun*1.5;im+=gl[...,None]*np.array([255,232,190])
g=np.gradient(ht,axis=0);foam=np.clip((ht-ht.std()*2.35)*14,0,1)*np.clip(rng.normal(.75,.3,(h,w)),0,1)*np.clip(view*2.4,0,1);im=im*(1-.7*foam[...,None])+np.array([236,243,246])*.7*foam[...,None]
haze=np.exp(-yy/26)[:,None,None];im=im*(1-haze*.72)+np.array([176,190,200])*haze*.72
im=Image.fromarray(np.clip(im,0,255).astype(np.uint8)).resize((W,H-hz),Image.LANCZOS)
src=Image.open('assets/battlefields/satuei.webp').convert('RGB')
out=Image.new('RGB',(W,H));top=src.crop((560,0,1672,214)).resize((W,int(214*W/1112)),Image.LANCZOS);print(top.size,'ht',ht.std(),'sz',sz.std())
cut=top.size[1]-hz-0;out.paste(top.crop((0,cut-0,W,cut+hz)),(0,0));out.paste(im,(0,hz))
a=np.asarray(out).astype(float)
def rock(box,at,scale,flip=False):
    r=src.crop(box);r=r.resize((int(r.width*scale),int(r.height*scale)),Image.LANCZOS)
    if flip:r=r.transpose(Image.FLIP_LEFT_RIGHT)
    p=np.asarray(r).astype(float);R,G,B=p[...,0],p[...,1],p[...,2]
    m=((B-R<14)|((p.min(-1)>150))).astype(np.uint8)*255          # 青い海でない所＝岩と白波
    m=Image.fromarray(m).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(3.2));m=np.asarray(m)/255.
    hh,ww=m.shape;ex=np.minimum(np.linspace(0,1,ww),np.linspace(1,0,ww));ey=np.minimum(np.linspace(0,1,hh),np.linspace(1,0,hh));m=m*np.clip(ex*12,0,1)[None,:]*np.clip(ey*9,0,1)[:,None]
    y,x=at[1]-hh//2,at[0]-ww//2;s=a[y:y+hh,x:x+ww];a[y:y+hh,x:x+ww]=s*(1-m[...,None])+p*m[...,None]
B=[(1080,280,1330,345),(560,455,1030,560)]
S=[(B[0],(1096,375),1.5,0),(B[0],(520,575),1.75,1),(B[1],(1330,770),.62,0)]
for b,p,s,f in S:rock(b,p,s,f)
o=Image.fromarray(np.clip(a,0,255).astype(np.uint8));o.save('assets/battlefields/umi.webp',quality=90,method=6);o.save(N+'/umi.jpg',quality=88);src.crop((540,250,1400,600)).save(N+'/rk.jpg')

# 効果音の合成（打楽器・ホルンは VSCO 2 CE〔CC0〕、ほかは数式で合成）
import sys,numpy as np,glob,json,re,warnings;warnings.simplefilter('ignore')
from scipy.io import wavfile
from scipy import signal
S=sys.argv[1];SR=44100;rng=np.random.default_rng(5)
def T(d):return np.arange(int(d*SR))/SR
def ns(d):return rng.standard_normal(int(d*SR))
def bp(x,a,b,o=2):return signal.sosfilt(signal.butter(o,[a,b],'band',fs=SR,output='sos'),x)
def lp(x,a,o=2):return signal.sosfilt(signal.butter(o,a,'low',fs=SR,output='sos'),x)
def hp(x,a,o=2):return signal.sosfilt(signal.butter(o,a,'high',fs=SR,output='sos'),x)
def mix(d,parts):
  o=np.zeros((int(d*SR),2))
  for t,x,g,p in parts:
    i=int(t*SR);n=min(len(x),len(o)-i)
    if n<=0:continue
    if x.ndim==1:x=np.stack([x*np.sqrt((1-p)/2)*1.41,x*np.sqrt((1+p)/2)*1.41],1)
    o[i:i+n]+=x[:n]*g
  return o
irn={}
def rev(x,d=1.2,w=.25,br=4500):
  k=(d,br)
  if k not in irn:
    t=T(d*1.3);h=np.stack([lp(rng.standard_normal(len(t)),br)*np.exp(-6.9*t/d) for _ in 'LR'],1);h/=np.sqrt((h**2).sum(0));irn[k]=h
  h=irn[k];y=np.stack([signal.fftconvolve(x[:,c],h[:,c]) for c in (0,1)],1);y=np.pad(x,((0,len(y)-len(x)),(0,0)))+y*w;return y
def smp(pat,rate=1,d=None):
  f=[f for f in glob.glob(S+'/vsco/*.wav') if re.search(pat,f)][0];sr,x=wavfile.read(f);x=x.astype(float)/(2**31 if x.dtype==np.int32 else 32768)
  if x.ndim>1:x=x.mean(1)
  on=np.argmax(np.abs(x)>np.abs(x).max()*.06);x=x[on:];n=int(len(x)*SR/sr/rate)
  if d:n=min(n,int(d*SR))
  y=np.interp(np.arange(n)*rate*sr/SR,np.arange(len(x)),x);y/=np.abs(y).max()
  if d:k=int(min(.25,d*.4)*SR);y[-k:]*=np.linspace(1,0,k)
  return y
def metal(f0,d,n=16,br=1.):  # 刃の鳴り（非整数倍音）
  t=T(d);o=np.zeros(len(t))
  for i in range(n):
    f=f0*(1+i*rng.uniform(.53,.71)+.04*i*i)
    if f>16000:break
    o+=np.sin(2*np.pi*f*t+rng.uniform(0,6.3))*np.exp(-t*(5+i*1.7*rng.uniform(.7,1.3))/d*1.1)*(br**i)/(1+i*.12)
  return o/np.abs(o).max()
def clash(f0=1450,d=.7,heavy=.5):
  t=T(.06);cl=hp(ns(.06),2500)*np.exp(-t*90);cl/=np.abs(cl).max()
  ts=T(.16);sc=bp(ns(.16),3500,9500)*np.exp(-ts*18);sc/=np.abs(sc).max()
  th=np.sin(2*np.pi*(150*np.exp(-T(.18)*14)+60)*T(.18))*np.exp(-T(.18)*22)
  return mix(d+.05,[(0,cl,.9,0),(0,metal(f0,d,16,.93),.55,-.15),(.004,metal(f0*1.31,d*.8,12,.92),.35,.2),(.01,sc,.28,0),(0,th,heavy,0)])
def whoosh(d=.35,a=400,b=3800):
  n=ns(d);t=T(d);o=np.zeros(len(t));k=16
  for i in range(k):
    c=a*(b/a)**(i/(k-1));e=np.exp(-((t/d-.55-.25*(i/(k-1)-.5))/.16)**2);o+=bp(n,c*.8,min(c*1.25,20000),1)*e*(1-i/k*.5)
  return o/np.abs(o).max()
def thud(f=70,d=.4,dr=20,n=.3):
  t=T(d);x=np.sin(2*np.pi*np.cumsum(f*(1+1.6*np.exp(-t*30)))/SR)*np.exp(-t*dr)+lp(ns(d),900)*np.exp(-t*45)*n;return x/np.abs(x).max()
def hoofs(d,rate=5.2,n=7,v0=.4,v1=1):
  P=[]
  for h in range(n):
    p=rng.uniform(-.8,.8);t=rng.uniform(0,.15);r=rate*rng.uniform(.93,1.07);k=0
    while t<d-.12:
      ph=k%3;g=(v0+(v1-v0)*t/d)*rng.uniform(.6,1)*(1 if ph<2 else 1.25)
      hx=mix(.14,[(0,thud(rng.uniform(75,120),.14,34,.8),1,0),(0,hp(ns(.02),1800)*np.linspace(1,0,int(.02*SR)),.08,0)])
      P.append((t,hx,g*.42,0) if False else (t,hx.mean(1),g*.42,p));t+=(1/r)*(.26 if ph<2 else .48);k+=1
  P.append((0,lp(ns(d),180)*np.linspace(v0,v1,int(d*SR)),1.3,0));return mix(d,P)
VOW=[(730,1150,2600),(600,980,2500),(450,880,2450)]
def voice(d,f0,v0,v1,rise=.12,bend=1.25):
  t=T(d);f=f0*(1+(bend-1)*np.sin(np.pi*np.clip(t/d,0,1)**.6))*(1+.012*np.sin(2*np.pi*rng.uniform(4,7)*t+rng.uniform(0,6)))*(1+.01*np.cumsum(rng.standard_normal(len(t)))/np.sqrt(len(t)))
  ph=np.cumsum(f)/SR;src=2*(ph%1)-1+.35*rng.standard_normal(len(t))*(.5+.5*((ph%1)<.4));o=0;w=t/d
  for j in range(3):
    a,b=v0[j]*rng.uniform(.93,1.07),v1[j]*rng.uniform(.93,1.07);x=0
    for F,e in((a,1-w),(b,w)):
      bb,aa=signal.iirpeak(F,F/(90+j*55),fs=SR);x=x+signal.lfilter(bb,aa,src)*e
    o=o+x*[1,.75,.38][j]
  e=np.minimum(1,t/rise)*np.minimum(1,(d-t)/(d*.35));return np.tanh(o*e*3)*.5
def crowd(d,n,call=False,v=(0,1)):
  P=[]
  for i in range(n):
    f=rng.uniform(125,245);dd=d*rng.uniform(.8,1);P.append((rng.uniform(0,.1),voice(dd,f,VOW[v[0]],VOW[v[1]],rng.uniform(.04,.14),rng.uniform(1.1,1.45)),rng.uniform(.4,1)/np.sqrt(n)*1.6,rng.uniform(-.9,.9)))
  return mix(d+.12,P)
def arrow(d=.5):
  t=T(d);x=bp(ns(d),1500,7000)*np.exp(-((t/d-.35)/.22)**2);tone=np.sin(2*np.pi*np.cumsum(2300*np.exp(-t*1.1))/SR)*np.exp(-((t/d-.35)/.2)**2);return x/np.abs(x).max()*.8+tone*.08
def bow():
  t=T(.14);return np.sin(2*np.pi*np.cumsum(190*np.exp(-t*6))/SR)*np.exp(-t*34)+hp(ns(.14),1500)*np.exp(-t*110)*.5
def fire(d):
  t=T(d);r=lp(ns(d),420)*(1+.5*lp(ns(d),6)*20)+bp(ns(d),500,2600)*.35;r/=np.abs(r).max();c=np.zeros(len(t))
  for _ in range(int(d*42)):
    i=rng.integers(0,len(t)-900);k=rng.integers(120,800);c[i:i+k]+=rng.standard_normal(k)*np.exp(-np.arange(k)/k*7)*rng.uniform(.15,1)
  return r*.8+hp(c,1400)*.4
def rumble(d,lo=90):x=lp(ns(d),lo,3);return x/np.abs(x).max()
tk=lambda r=1,d=1.4:smp('LargeMallet_hit_ff_1',r,d)
X={}
for i,(f,h) in enumerate([(1380,.6),(1720,.4),(1130,.8)]):X[f'sword{i+1}']=rev(clash(f,.75,h),.9,.16)
X['melee']=rev(mix(1.7,[(rng.uniform(0,1.05),clash(rng.uniform(1000,2100),.5,.6),rng.uniform(.35,.8),0) for _ in range(9)]+[(0,crowd(1.2,12,v=(0,2)),.4,0)]+[(t,thud(95,.2,25,.8),.5,0) for t in(.05,.3,.55,.8)]),1,.18)
X['slash']=rev(mix(.75,[(0,whoosh(.3,500,5200),.8,-.2),(.17,clash(1600,.5,.9).mean(1),.8,.1)]),.7,.15)
X['whoosh']=mix(.4,[(0,whoosh(.36),.8,0)])
X['guard']=rev(mix(.6,[(0,clash(780,.5,1.1),1,0),(0,thud(140,.25,24,.8),.6,0)]),.7,.15)
X['arrows']=rev(mix(1.9,[(rng.uniform(0,.22),bow(),rng.uniform(.3,.7),rng.uniform(-.8,.8)) for _ in range(12)]+[(rng.uniform(.12,.55),arrow(rng.uniform(.4,.65)),rng.uniform(.25,.6),rng.uniform(-.9,.9)) for _ in range(16)]+[(rng.uniform(.75,1.2),thud(rng.uniform(160,300),.12,45,1.4),rng.uniform(.2,.5),rng.uniform(-.8,.8)) for _ in range(12)]),.8,.14)
X['charge']=rev(mix(2.3,[(0,hoofs(1.9),1,0),(.55,crowd(1.3,18,v=(1,0)),.55,0),(1.55,clash(1200,.6,1),.7,0),(1.62,clash(1700,.5,.6),.5,0),(1.5,thud(60,.6,9,.8),1,0)]),1.1,.18)
X['march']=rev(mix(1.5,[(k*.36+rng.uniform(0,.05),thud(rng.uniform(80,140),.16,30,1.3),rng.uniform(.12,.3),rng.uniform(-.8,.8)) for k in range(4) for _ in range(9)]+[(k*.36+.1+rng.uniform(0,.06),metal(rng.uniform(2600,4200),.12,6),.05,rng.uniform(-.6,.6)) for k in range(4) for _ in range(3)]+[(0,tk(.95,.7),.35,0),(.72,tk(.95,.7),.35,0)]),.8,.12)
X['horse']=rev(hoofs(1.3,5.4,5,.8,.6),.8,.1)
X['cry']=rev(mix(2.4,[(0,crowd(.75,30,v=(2,1)),.55,0),(.8,crowd(1.45,34,v=(1,0)),1,0),(.78,tk(1,1.3),.5,0)]),1.5,.25)
X['cheer']=rev(mix(2.6,[(k*.72,crowd(.62,30,v=(1,0)),.8+.1*k,0) for k in range(3)]+[(k*.72,tk(1,1),.45,0) for k in range(3)]+[(1.44,smp('crash_hit_ff_loose',1,1.6),.25,0)]),1.5,.25)
X['drum']=rev(mix(1.5,[(0,tk(.92),1,0),(0,smp('bdrum_ff_1',1,1.4),.6,0)]),1.4,.2)
X['drums']=rev(mix(2.4,[(t,tk(r,1.2),g,p) for t,r,g,p in[(0,.92,1,0),(.36,1.05,.6,.3),(.54,1.05,.6,-.3),(.72,.92,.9,0),(1.08,.92,1,0)]]+[(1.08,smp('bdrum_fff_1',1,1.3),.7,0)]),1.4,.2)
X['gong']=mix(3.6,[(0,smp('gong_hit_f\\.',1,3.6),1,.1),(0,smp('bdrum_mp_1',1,1.5),.3,0)])
X['horn']=rev(mix(2.4,[(0,smp('MOHorn_sus_F2_v3',2**(-3/12),.62),.7,-.2),(0,smp('MOHorn_sus_C3_v3',2**(-3/12),.62),.45,.2),(.5,smp('MOHorn_sus_A2_v3',1,1.7),.85,-.2),(.5,smp('MOHorn_sus_D2_v3',1,1.7),.6,.2)]),2,.4)
X['fire']=rev(mix(2.6,[(0,whoosh(.7,120,1500),.8,0),(0,fire(2.5)*np.minimum(1,T(2.5)/.25)*np.minimum(1,(2.5-T(2.5))/.9),1,0),(.02,thud(55,.6,7,.8),.6,0)]),.8,.1)
X['ram']=rev(mix(1.8,[(0,thud(48,.9,6,.6),1,0),(0,smp('bdrum_fff_1',.85,1.4),.8,0),(.01,bp(ns(.25),250,1900)*np.exp(-T(.25)*22),.35,.1),(.05,bp(ns(.4),700,3200)*np.exp(-T(.4)*12)*(rng.random(int(.4*SR))>.985)*6,.4,-.2)]),1.3,.22)
X['collapse']=rev(mix(3,[(0,thud(42,1,5,.8),1,0),(0,rumble(2.8,170)*np.exp(-T(2.8)*1.2),1,0)]+[(abs(rng.normal(.1,.6)),thud(rng.uniform(70,220),.25,22,1.5),rng.uniform(.15,.6),rng.uniform(-.8,.8)) for _ in range(34)]+[(.02,bp(ns(1.8),400,2600)*np.exp(-T(1.8)*2.2),.16,0)]),1.4,.2)
tt=T(3.2);X['thunder']=rev(mix(3.4,[(0,bp(ns(.3),900,6000)*np.exp(-T(.3)*16),.3,0),(.03,rumble(3.2,130)*(np.exp(-tt*1.3)+.5*np.exp(-((tt-.9)/.35)**2)),1,0),(.05,thud(45,1.1,4,.7),.7,0)]),1.8,.25)
w=T(2.4);X['water']=mix(2.5,[(0,(lp(ns(2.4),700)+bp(ns(2.4),900,4500)*.35)*np.sin(np.pi*w/2.4)**.7,.8,-.4),(0,(lp(ns(2.4),500)+bp(ns(2.4),1200,5500)*.3)*np.sin(np.pi*w/2.4)**.9,.8,.4),(0,rumble(2.4,90)*np.sin(np.pi*w/2.4),.7,0)])
X['ambush']=rev(mix(1.9,[(k*.09,bp(ns(.14),2200,8000)*np.sin(np.pi*T(.14)/.14),.22,(-1)**k*.5) for k in range(5)]+[(.5,crowd(.9,22,v=(2,0)),.9,0),(.5,tk(1.05,1),.8,0),(.62,clash(1500,.5,.5),.5,0)]),1.1,.2)
q=T(1.4);X['confuse']=rev(mix(1.5,[(0,sum(np.sin(2*np.pi*f*q*(1-.05*q)+2.5*np.sin(2*np.pi*4.3*q)) for f in(311,330,466))*np.exp(-q*2)/3,.45,0),(0,smp('gong_scrape_3',1.1,1.4),.5,.2),(.1,crowd(.9,10,v=(0,2)),.25,0)]),1.5,.35)
X['rally']=rev(mix(2.2,[(0,smp('MOHorn_sus_A2_v3',2**(5/12),1),.6,-.2),(0,smp('MOHorn_sus_D2_v3',2**(5/12),1),.45,.2),(.45,crowd(1.2,26,v=(1,0)),.8,0),(0,tk(1,1),.5,0),(.45,tk(1,1.2),.6,0)]),1.5,.28)
X['rout']=rev(mix(2,[(0,crowd(1.2,16,v=(0,2)),.6,0),(.2,hoofs(1.5,4.6,4,.8,.2),.6,0),(0,smp('gong_hit_mf_2',.9,1.8),.6,0)]),1.3,.22)
X['duel']=rev(mix(2.2,[(0,smp('gong_hit_f\\.',1.15,2),.8,0),(.05,tk(.9),.9,0),(.35,tk(1.1),.6,.3),(.5,tk(1.1),.6,-.3),(.65,tk(.9),1,0)]),1.5,.22)
X['crit']=rev(mix(1.6,[(0,whoosh(.28,500,6000),.7,0),(.16,clash(1250,.9,1.3),1,0),(.17,clash(1850,.7,.6),.6,0),(.16,smp('bdrum_fff_1',1,1.2),.8,0)]),1.3,.25)
X['levy']=rev(mix(.9,[(0,smp('tenor_ff_1',1,.4),.5,0),(.14,smp('tenor_f_1',1,.4),.4,.2),(.28,smp('tenor_ff_1',1,.6),.7,0)]),.8,.18)
def kot(m,d=1.2):
  f=440*2**((m-69)/12);t=T(d);return sum(np.sin(2*np.pi*f*h*t*(1+.0002*h*h))*np.exp(-t*(3+h*1.4))/h**1.1 for h in range(1,12))
X['click']=mix(.16,[(0,smp('slitdrum2',1.25,.14),.7,0)])
X['ok']=rev(mix(.8,[(0,kot(74),.22,-.1),(.07,kot(81),.22,.1)]),.9,.2)
X['open']=rev(mix(1.1,[(j*.045,kot(m),.16,-.4+j*.16) for j,m in enumerate((62,67,69,74,79))]),1.1,.25)
X['gain']=rev(mix(1.5,[(j*.08,kot(m,1.4),.2,-.4+j*.16) for j,m in enumerate((67,69,74,76,79,86))]+[(.45,smp('susp_hit_metal',1.6,.9),.08,0)]),1.4,.3)
X['bad']=rev(mix(1.1,[(0,kot(50),.35,0),(.12,kot(49),.35,0),(0,smp('bdrum_mp_1',1,1),.5,0)]),1,.2)
X['turn']=rev(mix(1.4,[(0,tk(.95,1.2),.6,0),(.02,kot(62,1.4),.2,-.2),(.02,kot(69,1.4),.2,.2)]),1.3,.25)
LV={'click':.32,'ok':.4,'open':.4,'turn':.55,'whoosh':.5,'march':.6,'horse':.6,'levy':.6,'gain':.55,'bad':.55,'fire':.8,'water':.75}
parts=[np.zeros((int(.25*SR),2))];mk=np.zeros((int(.05*SR),2));mk[:40]=.95;parts[0][int(.1*SR):int(.1*SR)+40]=.95
pos=.25;tab={};rep=[]
for k,x in X.items():
  a=np.sqrt(np.convolve((x**2).mean(1),np.ones(2205)/2205,'same'));e=a>a.max()*.006;n=len(e)-np.argmax(e[::-1]);x=x[:n].copy();fd=min(int(.12*SR),n//3);x[-fd:]*=np.linspace(1,0,fd)[:,None]
  r=np.sqrt(np.convolve((x**2).mean(1),np.ones(4410)/4410,'same').max());g=.26*LV.get(k,1)/r;x=np.tanh(x*g/.9)*.9
  assert np.isfinite(x).all() and np.abs(x).max()>.03,k
  tab[k]=[round(pos,3),round(len(x)/SR,3)];rep.append((k,round(len(x)/SR,2),round(float(np.abs(x).max()),2),round(float(r),2)));parts+=[x,np.zeros((int(.12*SR),2))];pos+=len(x)/SR+int(.12*SR)/SR
o=np.concatenate(parts);wavfile.write(S+'/music/wav/sfx.wav',SR,(np.clip(o,-1,1)*32767).astype(np.int16));json.dump({'marker':.1,'s':tab},open(S+'/music/sfx.json','w'))
print(len(X),'sounds',round(pos,1),'s',rep)

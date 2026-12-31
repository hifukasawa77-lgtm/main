"""戦国風雲記の町と関所の一枚絵を、ゲーム内の写実画の切り抜きから組む。 python3 scripts/bake-sengoku-towns.py <素材フォルダ> [絵の名 …]
絵の名（castle-odawara・smith・port など）を並べると、その絵だけを書き出す。
素材（1254px）: assets/sengoku/gpt/map-sites/ の castle・port-town.webp と、履歴にある同じフォルダの
town・temple・samurai-residence・fishing-village・sengoku-map-checkpoint-gpt-image-2 の .png
（git log --all --diff-filter=D --format=%H -1 -- <道> で消した版を探し、git show <版>^:<道> で取り出す）。要 Pillow・numpy。
"""
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageOps, ImageChops
import numpy as np, os, sys
H=sys.argv[1].rstrip('/')+'/'; ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')+'/'; W,Hh=1440,1000; rng=np.random.default_rng(7)
def load(n): return Image.open(H+n).convert('RGBA')
def fit(im,w): im=im.crop(im.getchannel('A').getbbox()); return im.resize((int(w),int(im.height*w/im.width)),Image.LANCZOS)
def cut(im,pts,feet=30):
    k=3; m=Image.new('L',(im.width*k//1,im.height*k//1),0); ImageDraw.Draw(m).polygon([(x*k,y*k) for x,y in pts],fill=255); m=m.resize(im.size,Image.LANCZOS).filter(ImageFilter.GaussianBlur(.8)); a=np.asarray(ImageChops.multiply(im.getchannel('A'),m)).astype(float)
    ys=np.arange(a.shape[0])[:,None]; low=np.where(a>60,ys,0).max(0); a*=np.clip((low-ys)/feet+.15,0,1); o=im.copy(); o.putalpha(Image.fromarray(a.astype('u1'))); return o   # 足元は土へ溶かす
def noise(s):
    a=np.zeros((Hh,W)); amp=1
    for o in s: a+=amp*np.asarray(Image.fromarray(rng.random((Hh//o+2,W//o+2)).astype('f4')).resize((W,Hh),Image.BICUBIC)); amp*=.62
    return (a-a.min())/(a.max()-a.min())
NB=None
def ground(cx,cy,rx,ry,road=(),op=.5):
    """踏み固めた土だけを、うすく置く。草の色は塗らず、地図の地表をそのまま透かす"""
    global NB; y,x=np.mgrid[0:Hh,0:W]; n=noise([90,40,18,8,3]); f=noise([5,2]); NB=noise([26,11,5,2]); r=np.hypot((x-cx)/rx,(y-cy)/ry)+(n-.5)*.5
    a=np.clip((1-r)/.45,0,1)*op*np.clip(.35+(n-.3)*1.9,0,1); c=np.array([150,130,88])*(.66+.55*f[...,None])
    for p,w in road:
        q=Image.new('L',(W,Hh),0); ImageDraw.Draw(q).line(p,fill=255,width=w,joint='curve'); q=np.asarray(q.filter(ImageFilter.GaussianBlur(12)))/255.; e=np.clip((1.12-np.hypot((x-cx)/rx,(y-cy)/ry))/.3,0,1); a=np.maximum(a,q*e*.86)
    return Image.fromarray(np.dstack([np.clip(c,0,255),a*255]).astype('u1'),'RGBA')
def put(S,im,cx,by,sh=.55,soil=.8):
    x,y=int(cx-im.width/2),int(by-im.height); a=im.getchannel('A'); m=Image.new('L',S.size,0); m.paste(a,(x,y)); A=np.asarray(m); ys=np.arange(Hh)[:,None]; low=np.where(A>60,ys,0).max(0)
    foot=((ys<=low+12)&(ys>=low-55)&(low>0)); fm=np.asarray(Image.fromarray((foot*255).astype('u1')).filter(ImageFilter.GaussianBlur(15)))/255.
    if soil: g=np.clip(fm*1.5*(.25+1.2*NB),0,1)*soil; S.alpha_composite(Image.fromarray(np.dstack([np.array([128,110,74])*(.6+.6*NB[...,None]),g*255]).astype('u1'),'RGBA'))   # 軒下の踏み土
    s=Image.new('RGBA',S.size,(16,16,8,0)); m2=Image.new('L',S.size,0); m2.paste(Image.fromarray(((A>60)&(ys>low-90)).astype('u1')*255),(20,9)); m2=m2.filter(ImageFilter.GaussianBlur(9)).point(lambda v:int(v*sh)); s.putalpha(m2); S.alpha_composite(s)   # 影は右下へ（地図の光は左上から）
    L=Image.new('RGBA',S.size,(0,0,0,0)); L.paste(im,(x,y)); S.alpha_composite(L)
ONLY=set(sys.argv[2:]); want=lambda n: not ONLY or n in ONLY
def done(S,name,scale=None):   # scale を渡すと、切り詰めずにその倍率のまま置く（家の大きさをほかの町とそろえる）
    if not want(name): return
    b=S.getchannel('A').point(lambda v:255 if v>10 else 0).getbbox(); c=S if scale else S.crop(b); w,h=900,600; k=scale or min(w/c.width,h/c.height); c=c.resize((int(c.width*k),int(c.height*k)),Image.LANCZOS); o=Image.new('RGBA',(w,h),(0,0,0,0)); o.paste(c,((w-c.width)//2,(h-c.height)//2)); rgb=ImageEnhance.Contrast(ImageEnhance.Color(ImageEnhance.Brightness(o.convert('RGB')).enhance(1.12)).enhance(.9)).enhance(1.02); rgb.putalpha(o.getchannel('A')); os.makedirs(ROOT+'assets/sengoku/gpt/towns',exist_ok=True); rgb.save(ROOT+'assets/sengoku/gpt/towns/'+name+'.webp',quality=88,method=6)
town,temple,port,castle,sam,fish=[load(n) for n in('town.png','temple.png','port-town.webp','castle.webp','samurai-residence.png','fishing-village.png')]
# 建物ごとの輪郭（元絵の座標）
A=cut(town,[(174,538),(178,528),(265,478),(272,472),(445,403),(456,399),(468,406),(566,487),(553,500),(553,538),(604,568),(597,585),(596,640),(588,672),(540,716),(470,744),(440,743),(402,722),(314,694),(290,722),(262,754),(178,733),(174,652),(151,640),(202,592),(210,590),(210,545)])
B=cut(town,[(654,534),(660,526),(752,474),(760,470),(862,418),(870,413),(882,420),(958,494),(942,506),(940,540),(992,572),(922,640),(902,664),(852,708),(800,746),(776,742),(640,714),(634,652),(652,640),(649,616),(672,584),(668,546)])
KURA=cut(town,[(734,232),(738,222),(778,196),(782,182),(906,190),(912,202),(958,232),(944,250),(946,290),(948,318),(915,327),(846,326),(747,318),(746,246)])
F=cut(port,[(224,508),(243,480),(236,458),(268,417),(278,420),(396,460),(412,484),(414,522),(402,568),(350,610),(246,584),(236,542)])
G=cut(port,[(390,538),(413,514),(416,440),(462,386),(472,384),(618,436),(664,462),(650,484),(612,548),(602,580),(568,634),(523,640),(420,607),(400,574)])
Hh_=cut(port,[(560,636),(590,611),(604,560),(602,540),(655,478),(664,482),(798,526),(794,554),(773,604),(762,632),(744,664),(720,698),(704,720),(620,710),(580,660)])
I=cut(port,[(761,670),(776,650),(774,626),(766,606),(812,552),(822,554),(950,596),(993,618),(984,645),(984,704),(904,771),(826,755),(773,706)])
J=cut(port,[(862,490),(878,476),(878,452),(890,430),(888,412),(870,406),(922,380),(948,336),(1074,378),(1145,414),(1123,438),(1153,458),(1152,480),(1170,502),(1149,512),(1149,548),(1046,607),(874,552)])
T1=cut(fish,[(190,546),(250,422),(262,424),(388,470),(434,518),(420,524),(394,540),(462,577),(456,640),(350,665),(206,622)])
T2=cut(fish,[(430,452),(478,350),(492,356),(616,408),(662,449),(640,465),(636,532),(574,578),(450,540)])
P1=cut(fish,[(415,200),(664,200),(664,288),(600,300),(545,338),(488,338),(415,305)],14)
P2=cut(town,[(86,552),(100,415),(205,415),(234,470),(228,492),(196,520),(200,600),(184,606),(172,560)],14)
def base(im,f=.1):   # 石垣の裾を土へ溶かす
    im=im.crop(im.getchannel('A').getbbox()); a=np.asarray(im.getchannel('A')).astype(float); ys=np.arange(a.shape[0])[:,None]; low=np.where(a>60,ys,0).max(0); a*=np.clip((low-ys)/(im.height*f)+.05,0,1); im.putalpha(Image.fromarray(a.astype('u1'))); return im
def lay(S,L):
    for im,w,x,y in sorted(L,key=lambda v:v[3]): put(S,fit(im,w),x,y)
castle,sam,temple=base(castle),base(sam,.08),base(temple,.05)
# 寺内町: 堀をめぐらせた町のまん中に御坊
S=ground(720,560,700,430,[([(720,640),(690,740),(620,1000)],84),([(260,640),(720,690),(1180,640)],44)]); y,x=np.mgrid[0:Hh,0:W]
r=np.hypot((x-720)/625,(y-565)/372)**1.0; sq=(np.abs((x-720)/625)**2.6+np.abs((y-565)/372)**2.6)**(1/2.6)+(noise([70,30])-.5)*.045; rip=noise([14,5,2]); v=abs(sq-1); wa=np.clip((.045-v)/.01,0,1); bank=np.clip((.085-v)/.035,0,1)*.85; tx=noise([9,4,2])[...,None]
S.alpha_composite(Image.fromarray(np.dstack([np.array([98,92,58])*(.5+.75*tx),bank*255]).astype('u1'),'RGBA')); lit=np.where(sq<1,.72,1.0)[...,None]; S.alpha_composite(Image.fromarray(np.dstack([np.clip(np.array([44,72,74])*(.65+.6*rip[...,None])*lit+60*np.clip(rip-.62,0,1)[...,None],0,255),wa*240]).astype('u1'),'RGBA'))
br=Image.new('RGBA',(W,Hh),(0,0,0,0)); d=ImageDraw.Draw(br); d.polygon([(610,888),(700,888),(672,976),(578,976)],fill=(120,94,62,255))
for i in range(15): d.line([(609-i*2.2,889+i*6.2),(700-i*2,889+i*6.2)],fill=(78,58,38,255),width=2)
for q in((610,888,578,976),(700,888,672,976)): d.line(q,fill=(70,48,30,255),width=8); d.line((q[0],q[1]-9,q[2],q[3]-9),fill=(142,110,72,255),width=5)
S.alpha_composite(br); S0=S.copy(); jin=[(temple,560,720,610),(P1,170,360,350),(P2,95,1090,350),(J,215,1010,440),(B,175,430,440),(A,205,260,530),(G,220,1180,530),(B,190,215,670),(A,215,400,690),(F,180,1010,690),(Hh_,205,1200,680),(T1,155,260,800),(A,225,450,840),(B,190,620,810),(G,225,840,830),(I,205,1020,840),(T2,150,1180,800)]; lay(S,jin); done(S,'jinai')
S=S0; S.alpha_composite(ground(720,500,330,190,(),.9)); lay(S,jin[1:]); done(S,'jinai-machi')   # 石山: まん中の御坊は、地図の城の印が立つ
# 市町: 十字の通りに店がならぶ、新しく開いた町（SengokuBuild の街づくり）
if want('market'):
    S=ground(720,560,700,420,[([(720,140),(716,560),(690,1000)],96),([(60,600),(720,570),(1380,560)],88)],.8)
    lay(S,[(KURA,150,330,300),(B,190,520,300),(A,215,930,300),(J,215,1140,330),(P1,120,150,330),(G,235,240,480),(F,190,480,500),(I,205,960,480),(B,190,1190,500),(P2,85,1350,470),(A,225,260,730),(Hh_,215,520,740),(J,220,930,730),(G,245,1190,740),(T1,165,150,880),(F,200,400,900),(B,195,870,890),(A,215,1100,910),(T2,150,1290,880)]); done(S,'market')
# 門前の町並み: 参道の両側の店だけ。寺社は描かない（地図に本物の寺社の印が、参道の奥や山の上に別に立つ。描くと二重になる）
if want('monzen-machi'):
    S=ground(720,610,430,400,[([(724,190),(716,560),(690,1000)],84)],.62)
    lay(S,[(P1,120,470,330),(P2,80,985,320),(B,170,590,380),(J,190,860,385),(T1,140,430,470),(A,200,565,525),(G,210,890,525),(T2,140,1050,480),(F,180,410,640),(B,185,570,670),(Hh_,195,870,670),(I,180,1050,650),(G,205,540,815),(J,200,880,815),(T1,150,380,790),(T2,145,1060,800),(A,200,550,950),(F,185,850,950),(P1,130,1030,930)]); done(S,'monzen-machi',.625)
# 門前町（普請でつくる町。寺を招いて開くので、寺も描く）
for nm,im,w in(('monzen',temple,640),):
    S=ground(720,580,720,430,[([(690,540),(680,720),(600,1000)],120)]); lay(S,[(im,w,720,570),(P1,230,330,300),(P2,130,1090,320),(P1,210,1190,420),(P2,120,190,440),(B,200,250,560),(J,240,1150,570),(A,250,350,720),(G,255,960,710),(F,205,1190,730),(T1,170,150,740),(B,225,470,850),(Hh_,240,880,860),(I,230,1090,860),(T2,180,250,880),(A,240,400,985),(T1,180,940,985)]); done(S,nm)
# 港町: 元絵の海は半ば透かし、縁をぼかして地図の海へつなぐ
p=np.asarray(port).astype(float); R,Gc,Bc,Al=[p[...,i] for i in range(4)]; Y,X=np.mgrid[0:1254,0:1254]; tq=((np.minimum(Gc,Bc)-R)>16)&(Y>690)&~((Y<745)&(X>880)&(X<1010)); tq=np.asarray(Image.fromarray((tq*255).astype('u1')).filter(ImageFilter.MedianFilter(7)).filter(ImageFilter.GaussianBlur(1.2)))/255.
E=np.asarray(Image.fromarray(((Al>120)*255).astype('u1')).filter(ImageFilter.GaussianBlur(34)))/255.; edge=np.clip((E-.5)/.42,0,1); lum=(R+Gc+Bc)/3
for i,c in enumerate((26,96,120)): p[...,i]=p[...,i]*(1-tq)+tq*np.clip(c*(.55+lum/110),0,255)
p[...,3]=Al*(1-tq)+Al*tq*edge*.8; q=Image.fromarray(p.astype('u1'),'RGBA')
S=Image.new('RGBA',(W,Hh),(0,0,0,0)); NB=noise([26,11,5,2]); S.alpha_composite(ground(720,430,700,300)); put(S,fit(q,1240),720,960,0,0); done(S,'port')
# 関所: 黒地を抜く
g=Image.open(H+'sengoku-map-checkpoint-gpt-image-2.png').convert('RGB'); a=np.asarray(g).astype(int); d=np.abs(a-a[5,5]).max(2); bg=Image.fromarray(((d<9)*255).astype('u1')); mk=bg.copy()
for p in((3,3),(1250,3),(3,1250),(1250,1250)): ImageDraw.floodfill(mk,p,128)
sol=Image.new('L',g.size,0); ImageDraw.Draw(sol).polygon([(x*1254/640,y*1254/640) for x,y in [(298,83),(452,111),(460,127),(480,139),(501,137),(482,164),(480,190),(512,198),(508,236),(518,264),(536,300),(566,312),(586,336),(586,395),(604,420),(596,468),(480,545),(330,565),(200,530),(60,440),(38,390),(60,345),(112,335),(84,300),(80,262),(94,236),(68,214),(130,190),(174,214),(176,228),(200,235),(210,180),(232,160),(244,158),(266,140)]],fill=255)
al=ImageChops.lighter(Image.fromarray(((np.asarray(mk)!=128)*255).astype('u1')).filter(ImageFilter.MedianFilter(5)),sol).filter(ImageFilter.GaussianBlur(1)); g=g.convert('RGBA'); g.putalpha(al); g=ImageEnhance.Brightness(g).enhance(1.22)
Y,X=np.mgrid[0:1254,0:1254]; rr=np.hypot((X-640)/540,(Y-640)/410)+(np.asarray(Image.fromarray(noise([40,16,6]).astype('f4')).resize((1254,1254)))-.5)*.16; fall=1-np.clip((Y-640)/170,0,1)*(1-np.clip((1.04-rr)/.2,0,1)); g.putalpha(Image.fromarray((np.asarray(g.getchannel('A'))*fall).astype('u1')))
S=ground(720,700,640,290); q=fit(g,1000); put(S,q,720,960,0,0); done(S,'gate')
pal=Image.open(ROOT+'assets/sengoku/gpt/tiles/sengoku-castle-palisade-h.webp').convert('RGBA'); pal=fit(pal,430); pal=pal.rotate(-13,expand=True,resample=Image.BICUBIC); pal=ImageEnhance.Brightness(pal).enhance(.8); put(S,pal,700,800,.5); done(S,'gate-shut')
# 城下町: 城は描かず、地図の城の絵の足もとを囲む町だけを焼く（castle-<町>.webp）。海・川・街道・隣の寺社や畑には家を建てない。
# 城の座標を動かしたら、下の足もとの座標（SengokuTowns.spotOf の値。元の地図絵の画素）を直して焼き直す: python3 scripts/bake-sengoku-towns.py <素材> castle-<町>
import json
CT={'odawara':(1241.5,607.1,3),'sunpu':(1117.3,618.8,2),'kofu':(1157.4,552.7,2),'kiyosu':(946.4,569.6,2),'inokuchi':(936.0,542.4,2),'ichijodani':(895.9,462.1,3),'kasugayama':(1145.7,384.4,2),'yamaguchi':(335.3,565.7,3),'funai':(275.7,677.0,2),'kagoshima':(125.6,819.4,2)}
AVOID={'ichijodani':[(2.7,-11.7,3)],'kasugayama':[(-8.9,.5,3)],'yamaguchi':[(13.7,-9.5,4)]}   # 足もとからのずれ x,y と半径
W,Hh=1440,1200; PX=W/26; PY=PX*1.5   # 26=SengokuTowns.CSIZE、1.5=地図の縦の伸び
fld=np.asarray(Image.open(ROOT+'assets/sengoku/map/terrain-field.webp').convert('RGB').resize((1672,941),Image.BICUBIC))[...,0].astype(float)-129
js=open(ROOT+'assets/js/sengoku-map-network.js',encoding='utf8').read(); NET=json.loads(js[js.index('{',js.index('SENGOKU_NETWORK')):js.rindex('}')+1])
def lines(L,cx,cy,w): 
    im=Image.new('L',(W,Hh),0); d=ImageDraw.Draw(im)
    for r in L: d.line([((x-cx)*PX+W/2,(y-cy)*PY+Hh/2) for x,y in (q[:2] for q in r['p'])],fill=255,width=w,joint='curve')
    return np.asarray(im)>0
HOUSE=[(A,132),(B,112),(F,118),(G,142),(Hh_,132),(I,130),(J,136),(KURA,84)]; HUT=[(T1,104),(T2,100)]
for name,(cx,cy,rank) in CT.items():
    if not want('castle-'+name): continue
    rng=np.random.default_rng(int(cx*10)); R=np.random.default_rng(int(cy*10)); y,x=np.mgrid[0:Hh,0:W]; mx,my=(x-W/2)/PX+cx,(y-Hh/2)/PY+cy
    land=np.asarray(Image.fromarray(fld.astype('f4')).transform((W,Hh),Image.AFFINE,(1/PX,0,cx-W/2/PX,0,1/PY,cy-Hh/2/PY),Image.BICUBIC)); wet=(land<10)|lines(NET['rivers'],cx,cy,46); road=lines([r for r in NET['roads'] if r.get('k')!=9],cx,cy,34)
    for ax,ay,ar in AVOID.get(name,[]): wet|=np.hypot(mx-cx-ax,(my-cy-ay)*1.5)<ar
    ox,oy=(640,500) if rank==3 else (580,440); wob=noise([260,120]); lim=.86+.26*wob; q=np.hypot((x-W/2)/ox,(y-Hh/2)/oy)/lim
    S=ground(W//2,Hh//2,ox*1.12,oy*1.12,[([(720,700),(712,860),(690,1090)],54),([(150,660),(430,730),(1010,730),(1290,640)],40)],.62); g=np.asarray(S).copy(); g[...,3]=(g[...,3]*np.clip((land+4)/22,0,1)).astype('u1'); S=Image.fromarray(g,'RGBA')
    L=[]; row=0; Y=150
    while Y<1130:
        d=Y/Hh; X=60+(row%2)*52+R.integers(0,24)
        while X<1400:
            r=np.hypot((X-W/2)/ox,(Y-24-Hh/2)/oy)/lim[min(Hh-1,int(Y)),int(X)]; hut=R.random()<np.clip((r-.55)*1.5,.04,.7); im,w=(HUT if hut else HOUSE)[R.integers(0,2 if hut else 8)]; w=int(w*(.92+.16*R.random())); h=w*.8
            bx=(slice(max(0,int(Y-h*.55)),min(Hh,int(Y+8))),slice(max(0,int(X-w/2)),min(W,int(X+w/2)))); core=np.hypot((X-W/2)/235,(Y-20-Hh/2-10)/158)<1; street=abs(X-(720-(Y-700)*.075))<w*.5+16 and Y>690
            if r<1 and not core and not street and not wet[bx].any() and road[bx].mean()<.16 and R.random()>.02+.5*max(0,r-.8): L.append((im,w,int(X),int(Y+R.integers(-9,10))))
            elif r<1.08 and not core and not wet[bx].any() and not road[bx].any() and not street and R.random()<.4: L.append((P1 if R.random()<.5 else P2,int(58+30*R.random()),int(X),int(Y)))
            X+=w*(1.0+.10*R.random())
        Y+=62; row+=1
    for sx in (-1,1):   # 城のそばに家臣の屋敷
        X,Yy,w=720+sx*345,610,215; bx=(slice(Yy-150,Yy),slice(X-105,X+105))
        if not wet[bx].any() and road[bx].mean()<.12: L=[v for v in L if not (abs(v[2]-X)<w/2+v[1]*.42 and Yy-150<v[3]<Yy+62)]+[(sam,w,X,Yy)]
    lay(S,L); o=S.resize((900,750),Image.LANCZOS); rgb=ImageEnhance.Contrast(ImageEnhance.Color(ImageEnhance.Brightness(o.convert('RGB')).enhance(1.12)).enhance(.9)).enhance(1.02); rgb.putalpha(o.getchannel('A')); rgb.save(ROOT+'assets/sengoku/gpt/towns/castle-'+name+'.webp',quality=86,method=6); print(name,len(L))
# 鍛冶町（国友・雑賀の鉄砲鍛冶）: 町家の土間で炉が赤く燃え、煙が上がる。炭の山・鉄の山・立てかけた銃身
if want('smith'):
    W,Hh=1440,1000; rng=np.random.default_rng(1543); y,x=np.mgrid[0:Hh,0:W]
    fg=Image.open(ROOT+'assets/sengoku/scenes/goods-forge.webp').convert('RGBA')
    def heap(cx,cy,rx,ry):
        c=fg.crop((cx-rx,cy-ry,cx+rx,cy+ry)); Y,X=np.mgrid[0:2*ry,0:2*rx]; an=np.arctan2(Y-ry,X-rx); m=np.clip((1-np.hypot((X-rx)/rx,(Y-ry)/ry)-.07-.06*np.sin(an*3+rx)-.05*np.sin(an*7+1)-.03*np.sin(an*17))*9,0,1); c.putalpha(Image.fromarray((np.asarray(c.getchannel('A'))*m).astype('u1'))); return c
    COAL,ORE=heap(200,434,68,45),heap(760,328,56,34)
    def rack(n=11):   # 銃身を並べて立てかけた台
        k=4; im=Image.new('RGBA',(300*k,170*k),(0,0,0,0)); d=ImageDraw.Draw(im)
        for yy in (62,128): d.line((14*k,yy*k,286*k,(yy-26)*k),fill=(66,44,26,255),width=9*k); d.line((14*k,(yy-3)*k,286*k,(yy-29)*k),fill=(140,102,62,255),width=2*k)
        for i in range(n):
            a=26+i*24; b=a+10; yo=-i*2.3
            for o,c,w in ((0,(28,29,32),8),(-1.4,(92,97,104),4),(-2.2,(196,203,210),1.4)): d.line(((a+o)*k,(160+yo)*k,(b+o)*k,(24+yo)*k),fill=c+(255,),width=int(w*k))
            d.line(((a-1)*k,(160+yo)*k,(a+2)*k,(128+yo)*k),fill=(112,66,34,255),width=10*k)
        return im.resize((300,170),Image.LANCZOS)
    S=ground(720,560,740,440,[([(60,700),(520,690),(960,640),(1400,560)],96),([(700,660),(660,1000)],70)],.95)
    lay(S,[(KURA,165,250,330),(A,300,520,370),(B,240,800,335),(G,290,1080,370),(P2,95,1290,330),(P1,200,90,360),(T1,190,120,560),(F,270,360,560),(J,290,1230,545),(T2,180,980,520),(COAL,150,640,560),(A,330,250,850),(COAL,120,480,800),(rack(),250,730,770),(I,320,1010,840),(ORE,150,800,880),(COAL,130,1230,800),(B,250,560,985),(T1,200,1290,985),(P2,90,60,880)])
    a=np.asarray(S).astype(float)
    def glow(X,Y,rx,ry,k):   # 炉の火: 芯は白く、まわりは赤く
        r=np.hypot((x-X)/rx,(y-Y)/ry); g=(np.exp(-r**2*2.2)*k)[...,None]; h=(np.exp(-r**2*9)*k)[...,None]; vis=np.clip(a[...,3:]/255,0,1); a[...,:3]=np.clip(a[...,:3]+(g*np.array([235,96,18])+h*np.array([90,150,90]))*vis,0,255)
    FIRE=[(642,312,.9),(352,468,1),(1036,296,1),(1292,470,.85),(392,776,1),(985,748,1),(782,286,.8)]
    for X,Y,k in FIRE: glow(X,Y,50,34,k); glow(X+4,Y+34,105,36,k*.26)
    for X,Y,k in FIRE:   # 火花
        for _ in range(26):
            q,d=rng.uniform(-2.9,-.2),rng.uniform(8,62); px,py=int(X+np.cos(q)*d),int(Y+np.sin(q)*d*.8); a[py-1:py+1,px-1:px+1]=[255,rng.integers(150,230),70,255]
    S=Image.fromarray(a.astype('u1'),'RGBA'); n=noise([150,70,34,16,8])
    for X,Y,ht,lean in ((560,170,170,60),(1130,180,175,66),(330,650,210,70),(1070,640,220,74),(420,390,150,50)):   # 屋根の煙出しから立つ煙
        t=np.clip((Y-y)/ht,0,1); c=X+lean*t**1.3+(n-.5)*70*t; wd=16+56*t; f=np.exp(-((x-c)/wd)**2)*np.clip((Y-y)/14,0,1)*(1-t)**1.1*np.clip(.25+1.5*(n-.22),0,1); S.alpha_composite(Image.fromarray(np.dstack([np.array([206,204,200])*(.72+.4*n[...,None]),np.clip(f*340,0,235)]).clip(0,255).astype('u1'),'RGBA'))
    done(S,'smith')

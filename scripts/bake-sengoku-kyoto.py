"""戦国風雲記の「京の碁盤の目の町」と「二条御所（御殿）」の絵を、立体を組んで光を計算して焼く（Blender の Cycles）。
  pip install bpy pillow numpy   （リポジトリの外の仮想環境でよい）
  python3 scripts/bake-sengoku-kyoto.py city|palace [--quick]
出力: assets/sengoku/gpt/towns/castle-kyo.webp（中央は御所の絵を重ねるので空けてある）、assets/sengoku/gpt/castles/special/nijo-palace.webp
町は南を手前に、まっすぐな通りで区切る。通りに面して町家が並び、公家の屋敷・寺・五重塔を置き、中央から南へ朱雀大路を通す。"""
import sys
if 'city' in sys.argv: sys.exit('町は縦6・横6に変えた。node scripts/bake-sengoku-scenes.mjs kyo で焼く（ここで焼くと前の広い町へ戻る）')
import bpy, math, random, os
import numpy as np
from PIL import Image
KIND=sys.argv[1]; QUICK='--quick' in sys.argv; ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); TMP=os.environ.get('TMPDIR','/tmp'); R=random.Random(1569)
bpy.ops.wm.read_factory_settings(use_empty=True); SC=bpy.context.scene

# ---- 材質 ----
def mat(name,cols,scale=2.,bump=None,rough=.85,noise2=0):
    """cols=明暗の幅の色2〜3。bump=(間隔,強さ) なら瓦や檜皮の筋を UV の横方向へ付ける"""
    m=bpy.data.materials.new(name); m.use_nodes=True; N=m.node_tree.nodes; K=m.node_tree.links; B=N['Principled BSDF']; B.inputs['Roughness'].default_value=rough
    geo=N.new('ShaderNodeNewGeometry'); n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=8; n.inputs['Roughness'].default_value=.65; K.new(geo.outputs['Position'],n.inputs['Vector'])
    r=N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.32; r.color_ramp.elements[1].position=.68; r.color_ramp.elements[0].color=(*cols[0],1); r.color_ramp.elements[1].color=(*cols[-1],1)
    if len(cols)>2: e=r.color_ramp.elements.new(.5); e.color=(*cols[1],1)
    K.new(n.outputs['Fac'],r.inputs['Fac']); oi=N.new('ShaderNodeObjectInfo'); hs=N.new('ShaderNodeHueSaturation'); mp=N.new('ShaderNodeMapRange'); mp.inputs['To Min'].default_value=.72; mp.inputs['To Max'].default_value=1.25; K.new(oi.outputs['Random'],mp.inputs['Value']); K.new(mp.outputs['Result'],hs.inputs['Value']); K.new(r.outputs['Color'],hs.inputs['Color']); out=hs.outputs['Color']
    if bump:
        uv=N.new('ShaderNodeUVMap'); sx=N.new('ShaderNodeSeparateXYZ'); K.new(uv.outputs['UV'],sx.inputs[0]); hs2=[]
        for ax,gap,amp in ((0,bump[0],1.),(1,bump[0]*1.15,bump[2] if len(bump)>2 else .45)):
            a=N.new('ShaderNodeMath'); a.operation='MULTIPLY'; a.inputs[1].default_value=2*math.pi/gap*(.12 if len(bump)>2 and ax==0 else 1); K.new(sx.outputs[ax],a.inputs[0]); s=N.new('ShaderNodeMath'); s.operation='SINE'; K.new(a.outputs[0],s.inputs[0]); q=N.new('ShaderNodeMath'); q.operation='MULTIPLY'; q.inputs[1].default_value=amp; K.new(s.outputs[0],q.inputs[0]); hs2.append(q)
        ad=N.new('ShaderNodeMath'); K.new(hs2[0].outputs[0],ad.inputs[0]); K.new(hs2[1].outputs[0],ad.inputs[1]); b=N.new('ShaderNodeBump'); b.inputs['Strength'].default_value=bump[1]; b.inputs['Distance'].default_value=bump[0]*.35; K.new(ad.outputs[0],b.inputs['Height']); K.new(b.outputs['Normal'],B.inputs['Normal'])
        mr=N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=-1.4; mr.inputs['From Max'].default_value=1.; mr.inputs['To Min'].default_value=.55; mr.inputs['To Max'].default_value=1.1; K.new(ad.outputs[0],mr.inputs['Value']); mx=N.new('ShaderNodeVectorMath'); mx.operation='SCALE'; K.new(out,mx.inputs[0]); K.new(mr.outputs['Result'],mx.inputs['Scale']); out=mx.outputs[0]
    K.new(out,B.inputs['Base Color']); return m
KAWARA=mat('瓦',[(.046,.049,.052),(.080,.085,.090),(.130,.135,.138)],1.2,(.42,.9),.55); ITA=mat('板葺',[(.10,.075,.052),(.17,.13,.092),(.25,.205,.155)],1.6,(.55,.5)); KAYA=mat('茅葺',[(.15,.105,.055),(.24,.175,.095),(.33,.25,.14)],3.5,(.16,.6),1.)
HIWADA=mat('檜皮',[(.085,.050,.030),(.135,.084,.052),(.19,.125,.080)],1.5,(.24,.45,.9),.95); SHIRO=mat('白壁',[(.46,.42,.35),(.64,.60,.52)],1.2); TSUCHI=mat('土壁',[(.30,.22,.13),(.44,.34,.215)],1.5); KI=mat('木',[(.055,.034,.020),(.12,.075,.044)],3.); KI2=mat('白木',[(.22,.14,.075),(.34,.23,.135)],3.); SHU=mat('朱',[(.33,.060,.030),(.46,.095,.045)],2.)
KURO=mat('陰',[(.012,.010,.008),(.03,.024,.018)],2.); JARI=mat('白砂',[(.36,.33,.26),(.50,.465,.385)],6.); MICHI=mat('道',[(.150,.125,.062),(.215,.176,.096),(.285,.230,.135)],.35); NIWA=mat('庭土',[(.10,.115,.040),(.17,.155,.070),(.24,.195,.110)],.5); KOKE=mat('苔',[(.045,.075,.020),(.10,.14,.040)],1.2); ISHI=mat('石',[(.16,.155,.145),(.30,.29,.27)],3.)
HA=[mat('松',[(.010,.028,.010),(.030,.064,.020)],1.,rough=.9),mat('葉',[(.022,.048,.010),(.060,.100,.022)],1.,rough=.9),mat('葉2',[(.040,.060,.012),(.095,.115,.028)],1.,rough=.9)]
MIZU=mat('水',[(.018,.040,.040),(.030,.062,.058)],.6,rough=.08); KIN=mat('金具',[(.45,.30,.08),(.60,.42,.13)],3.,rough=.35); AI=mat('暖簾',[(.022,.045,.11),(.05,.09,.18)],2.); BENI=mat('幕',[(.24,.035,.025),(.36,.06,.04)],2.)

# ---- 形 ----
class M:
    def __init__(s): s.v=[]; s.f=[]; s.m=[]; s.uv=[]; s.mats=[]
    def mi(s,m):
        if m not in s.mats: s.mats.append(m)
        return s.mats.index(m)
    def quad(s,p,m,uv=None): i=len(s.v); s.v+=p; s.f.append(tuple(range(i,i+len(p)))); s.m.append(s.mi(m)); s.uv+=uv or [(0,0)]*len(p)
    def box(s,x,y,z,w,d,h,m,rot=0):
        c,n=math.cos(rot),math.sin(rot); P=[(x+a*c*w/2-b*n*d/2,y+a*n*w/2+b*c*d/2,z+k*h) for k in(0,1) for a,b in((-1,-1),(1,-1),(1,1),(-1,1))]
        for q in((0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)): s.quad([P[i] for i in q],m)
    def roof(s,x,y,z,w,d,h,m,kind='gable',lift=0.,th=.16,sag=.28,gab=None,ridge=True,ends=SHIRO):
        """w=棟方向の軒の長さ, d=奥行き。gable=切妻, hip=入母屋, pyr=宝形。反り(sag)と軒先の跳ね(lift)つき"""
        a,b=w/2,d/2; g=gab if gab is not None else a-b*.52; ny=18 if d>3 else 8; nx=max(6,int(w/d*10)) if kind!='gable' else 2+int(w>5)*4
        if kind=='pyr': g=0
        xs=sorted(set([round(-a+2*a*i/nx,4) for i in range(nx+1)]+([-g-.02,-g+.02,g-.02,g+.02] if kind=='hip' else []))); ys=[-b+2*b*i/ny for i in range(ny+1)]
        cur=lambda t:(1-sag)*t+sag*t*t
        def zz(X,Y):
            t=1-abs(Y)/b
            if kind!='gable' and abs(X)>g: t=min(t,(a-abs(X))/(b if kind=='hip' else a))
            k=(abs(X)/a)**5*max(0,abs(Y)/b)**5 if kind!='gable' else (abs(X)/a)**4*.35; return z+h*cur(max(0,t))+lift*k
        i0=len(s.v); W_=len(xs)
        for Y in ys:
            for X in xs: s.v.append((x+X,y+Y,zz(X,Y)))
        for j in range(ny):
            for i in range(W_-1):
                q=[i0+j*W_+i,i0+j*W_+i+1,i0+(j+1)*W_+i+1,i0+(j+1)*W_+i]; X=(xs[i]+xs[i+1])/2; Y=(ys[j]+ys[j+1])/2; gable=kind=='hip' and abs(abs(X)-g)<.03 and (a-abs(X))<b-abs(Y)-.05
                side=kind!='gable' and abs(X)>g and (a-abs(X))/(b if kind=='hip' else a)<1-abs(Y)/b; s.f.append(tuple(q)); s.m.append(s.mi(ends if gable else m))
                s.uv+=[((s.v[k][1],s.v[k][0]) if side else (s.v[k][0],s.v[k][1])) for k in q]
        E=[(X,-b) for X in xs]+[(a,Y) for Y in ys]+[(X,b) for X in xs[::-1]]+[(-a,Y) for Y in ys[::-1]]
        for p,q in zip(E,E[1:]):
            if p!=q: s.quad([(x+p[0],y+p[1],zz(*p)-th),(x+q[0],y+q[1],zz(*q)-th),(x+q[0],y+q[1],zz(*q)),(x+p[0],y+p[1],zz(*p))],KI if kind!='gable' else m)
        if kind=='gable':
            for sx in(-1,1): X=sx*(a-.35 if w>2.5 else a-.1); s.quad([(x+X,y-b*.86,z+h*.10),(x+X,y+b*.86,z+h*.10),(x+X,y,z+h*.96)],ends)
        if ridge and kind!='pyr':
            r=a if kind=='gable' else g; t=max(.10,h*.075); s.box(x,y,z+h-t*.3,r*2,t*1.7,t*2,KAWARA if m is not KAYA else KAYA)
            if m is not ITA:
                for e in(-1,1): s.box(x+e*r,y,z+h-t*.2,t*1.4,t*2.3,t*3.2,KAWARA if m is not KAYA else KAYA)
        if kind=='hip':
            for sx in(-1,1):
                for sy in(-1,1): # 隅の降り棟
                    P=[(sx*(a-k*(a-g)),sy*(b-k*(a-g))) for k in[i/6 for i in range(7)]]
                    for p,q in zip(P,P[1:]):
                        t=h*.030+.03; n=(-sy*t,sx*t); A=(x+p[0],y+p[1],zz(*p)); B=(x+q[0],y+q[1],zz(*q)); s.quad([(A[0]-n[0],A[1]-n[1],A[2]+t*1.6),(A[0]+n[0],A[1]+n[1],A[2]+t*1.6),(B[0]+n[0],B[1]+n[1],B[2]+t*1.6),(B[0]-n[0],B[1]-n[1],B[2]+t*1.6)],KAWARA if m is not HIWADA else HIWADA)
    def mesh(s,name):
        me=bpy.data.meshes.new(name); me.from_pydata(s.v,[],s.f); u=me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv',np.array(s.uv,'f').ravel()); [me.materials.append(m) for m in s.mats]; me.polygons.foreach_set('material_index',s.m); me.update(); return me
def place(me,x,y,z=0,rot=0,sc=1): o=bpy.data.objects.new(me.name,me); o.location=(x,y,z); o.rotation_euler=(0,0,rot); o.scale=(sc,)*3 if not isinstance(sc,tuple) else sc; SC.collection.objects.link(o); return o

def machiya(w,d,roof,two=0,cloth=None,wall=TSUCHI):
    """間口 w、奥行き d の町家。正面は -y"""
    s=M(); h=2.3+two*1.5; s.box(0,0,0,w*.94,d*.88,h,wall); y=-d*.44
    for i in range(int(w/1.0)+1): s.box(-w*.47+i*(w*.94)/max(1,int(w/1.0)),y-.03,0,.13,.13,h,KI)
    s.box(-w*.15,y-.02,.05,w*.5,.06,1.75,KURO); s.box(w*.28,y-.05,.35,w*.3,.08,1.3,KI); s.box(0,y-.04,h-.35,w*.94,.12,.16,KI)
    if two: s.box(0,y-.03,2.75,w*.7,.08,.6,KI)
    if cloth: s.box(-w*.12,y-.32,1.35,w*.55,.05,.62,cloth)
    s.quad([(-w*.5,y-1.0,1.95),(w*.5,y-1.0,1.95),(w*.5,y,2.42),(-w*.5,y,2.42)],roof if roof is not KAYA else ITA,[(0,0),(w,0),(w,1),(0,1)])
    s.roof(0,0,h-.05,w*1.06,d*1.1,d*.27 if roof is not KAYA else d*.42,roof,'gable',sag=.12 if roof is not KAYA else 0,ends=wall)
    if roof is ITA:
        for i in range(9): s.box(R.uniform(-w*.45,w*.45),R.choice([-1,1])*d*R.uniform(.12,.42),h+d*.10,.2,.2,.16,ISHI)
    return s.mesh('町家')
def tree(kind,n=2600):
    s=M(); m=HA[kind]; h=[3.4,3.0,2.6][kind]; s.box(0,0,0,.28,.28,h*.75,KI); C=[]
    if kind==0: C=[(R.uniform(-1.1,1.1)*(1.25-k*.2),R.uniform(-1.1,1.1)*(1.25-k*.2),h*.55+k*.62,1.05-k*.12,.30) for k in range(5) for _ in range(2)]
    else: C=[(R.uniform(-.95,.95),R.uniform(-.95,.95),h*.70+R.uniform(-.7,.9),R.uniform(.8,1.15),R.uniform(.65,.95)) for _ in range(10)]
    for i in range(n):
        c=R.choice(C); t,p=R.uniform(0,6.283),math.acos(R.uniform(-.5,1)); q=(c[0]+c[3]*math.sin(p)*math.cos(t),c[1]+c[3]*math.sin(p)*math.sin(t),c[2]+c[4]*math.cos(p)); z=.24
        e=[[R.uniform(-z,z) for _ in range(3)] for _ in range(4)]; s.quad([tuple(q[k]+v[k] for k in range(3)) for v in e[:3]],m)
    return s.mesh('木')
def hall(w,d,h=2.6,rh=2.4,roof=HIWADA,porch=0,col=KI2,wall=SHIRO,lift=.45,over=1.5,base=.8,kind='hip',hisashi=False,ends=KI2):
    """高床の御殿。縁側・柱・蔀戸・大屋根"""
    s=M(); s.box(0,0,base-.18,w+1.7,d+1.7,.18,KI2); s.box(0,0,0,w+.6,d+.6,base-.2,KURO); s.box(0,0,base,w*.93,d*.90,h,wall)
    nx,ny=max(3,round(w/1.7)),max(2,round(d/1.7))
    for i in range(nx+1):
        for sy in(-1,1): s.box(-w/2+i*w/nx,sy*d/2,0,.22,.22,base+h,col)
        if i<nx: # 正面の蔀戸と障子
            X=-w/2+(i+.5)*w/nx; s.box(X,-d*.45-.03,base+.1,w/nx*.80,.06,h*.66,KURO if (i+nx)%3==0 else SHIRO); s.box(X,-d*.45-.09,base+h*.44,w/nx*.84,.05,h*.30,KI)
    for j in range(ny+1):
        for sx in(-1,1): s.box(sx*w/2,-d/2+j*d/ny,0,.22,.22,base+h,col)
    s.box(0,-d/2,base+h-.25,w+.3,.26,.25,col); s.box(0,d/2,base+h-.25,w+.3,.26,.25,col)
    for sy in(-1,1): s.box(0,sy*(d/2+.78),base+.42,w+1.6,.07,.07,SHU if lift>.6 else KI2)
    s.box(0,-d/2-1.35,0,min(3.2,w*.3),1.1,base*.5,KI2); s.box(0,-d/2-.95,0,min(3.2,w*.3),.7,base*.8,KI2)
    if hisashi: s.roof(0,0,base+h-.55,w+over*2+1.5,d+over*2+1.5,1.5,roof,'hip',lift*.8,.2,.2,gab=w/2+.2,ridge=False,ends=roof); s.box(0,0,base+h+.1,w*.88,d*.8,1.2,wall); s.roof(0,0,base+h+1.15,w+over*.9,d+over*.9,rh,roof,'hip',lift,.24,.34,ends=ends)
    else: s.roof(0,0,base+h-.1,w+over*2,d+over*2,rh,roof,kind,lift,.24,.34,ends=ends)
    if porch: # 唐破風ふうの車寄
        s.box(-1.5,-d/2-2.3,0,.24,.24,base+h*.8,col); s.box(1.5,-d/2-2.3,0,.24,.24,base+h*.8,col); K=12
        for i in range(K):
            f=lambda k:(-2.3+4.6*k/K,base+h*.78+1.05*math.exp(-((-2.3+4.6*k/K)/1.0)**2)+.10*abs(-2.3+4.6*k/K)); a,b=f(i),f(i+1); s.quad([(a[0],-d/2-3.1,a[1]),(b[0],-d/2-3.1,b[1]),(b[0],-d/2+.6,b[1]+.15),(a[0],-d/2+.6,a[1]+.15)],roof,[(a[0],0),(b[0],0),(b[0],3),(a[0],3)]); s.quad([(a[0],-d/2-3.1,a[1]-.28),(b[0],-d/2-3.1,b[1]-.28),(b[0],-d/2-3.1,b[1]),(a[0],-d/2-3.1,a[1])],KIN)
    return s
def gate(w=4.2,d=2.4,h=3.,roof=HIWADA,col=KI2):
    s=M()
    for x in(-w*.42,-w*.16,w*.16,w*.42):
        for y in(-d*.35,d*.35): s.box(x,y,0,.28,.28,h,col)
    s.box(0,0,h-.5,w*.92,.3,.5,col); s.box(-w*.29,0,0,w*.24,.12,h-.5,SHIRO); s.box(w*.29,0,0,w*.24,.12,h-.5,SHIRO); s.box(0,.05,0,w*.3,.1,h-.6,KI); s.roof(0,0,h-.05,w+1.5,d+1.6,1.6,roof,'gable',.35,.22,.3,ends=col); return s
def wall(s,x0,y0,x1,y1,h=1.7,m=SHIRO,roof=KAWARA):
    L=math.hypot(x1-x0,y1-y0); x,y=(x0+x1)/2,(y0+y1)/2; ns=abs(x1-x0)<abs(y1-y0); w,d=((.42,L) if ns else (L,.42)); s.box(x,y,0,w+.08,d+.08,.3,ISHI); s.box(x,y,.3,w,d,h-.3,m)
    if ns:
        for e in(-1,1): s.quad([(x+e*.55,y0,h-.05),(x+e*.55,y1,h-.05),(x,y1,h+.38),(x,y0,h+.38)],roof,[(0,0),(L,0),(L,.7),(0,.7)])
    else:
        for e in(-1,1): s.quad([(x0,y+e*.55,h-.05),(x1,y+e*.55,h-.05),(x1,y,h+.38),(x0,y,h+.38)],roof,[(0,0),(L,0),(L,.7),(0,.7)])
    s.box(x,y,h+.30,.2 if ns else L,L if ns else .2,.16,roof)
def pagoda():
    s=M(); s.box(0,0,0,5.4,5.4,.6,ISHI); z=.6
    for i in range(5): w=3.5-i*.34; s.box(0,0,z,w,w,1.25,SHU if i%2==0 else SHU); s.box(0,0,z+.25,w*.6,w+.06,.8,SHIRO); s.box(0,0,z+1.1,w+.7,w+.7,.18,KI); s.roof(0,0,z+1.25,w+2.7,w+2.7,1.15,KAWARA,'pyr',.35,.16,.35); z+=1.95
    s.box(0,0,z-.4,.16,.16,3.2,KIN); [s.box(0,0,z+.4+i*.28,.62-i*.04,.62-i*.04,.09,KIN) for i in range(7)]; return s
def flat(x,y,w,d,z,m): s=M(); s.quad([(x-w/2,y-d/2,z),(x+w/2,y-d/2,z),(x+w/2,y+d/2,z),(x-w/2,y+d/2,z)],m); return place(s.mesh('地'),0,0)
TREES=[tree(k) for k in(0,0,0,1,1,2)]
def trees(pts,ks=(0,1,2,3,4,5),lo=.6,hi=1.1): [place(TREES[R.choice(ks)],x,y,0,R.uniform(0,6.28),R.uniform(lo,hi)) for x,y in pts]
FLATS=[]

def city():
    BX,BY,ST=17.,17.,4.2; NX,NY=9,8; X=lambda i:(i-(NX-1)/2)*(BX+ST); Y=lambda j:(j-(NY-1)/2)*(BY+ST)
    HV=[machiya(w,d,r,t,c,wl) for w,d,r,t,c,wl in((3.6,5.6,ITA,0,None,TSUCHI),(4.4,5.8,ITA,0,AI,TSUCHI),(3.3,5.4,ITA,0,BENI,TSUCHI),(4.8,6.,KAWARA,1,AI,SHIRO),(4.2,5.8,KAWARA,0,None,TSUCHI),(5.2,6.,KAWARA,1,BENI,SHIRO),(3.8,5.6,KAWARA,0,AI,SHIRO),(4.4,5.6,KAYA,0,None,TSUCHI),(3.6,5.2,ITA,1,None,TSUCHI))]; WD=[3.6,4.4,3.3,4.8,4.2,5.2,3.8,4.4,3.6]
    TEMPLE=hall(9.,6.5,2.6,3.0,KAWARA,0,KI,SHIRO,.55,1.5,.6).mesh('本堂'); SHINDEN=hall(7.5,5.,2.2,2.2,HIWADA,0,KI2,SHIRO,.35,1.2,.6).mesh('寝殿'); TAI=hall(4.2,5.4,2.,1.7,HIWADA,0,KI2,SHIRO,.25,1.,.5).mesh('対屋'); GT=gate(3.4,2.,2.6,KAWARA,KI).mesh('門'); PG=pagoda().mesh('塔'); RASHO=hall(8.5,3.6,3.6,2.4,KAWARA,0,SHU,SHIRO,.6,1.4,.4).mesh('羅城門')
    FLATS.append(flat(0,0,400,400,0,MICHI)); mid=(NX-1)//2
    for i in range(NX):
        for j in range(NY):
            cx,cy=X(i),Y(j); hole=abs(cx)<BX*2 and abs(cy-Y(4)+ (BY+ST)/2)<BY*1.25
            if hole: continue
            edge=(i in(0,NX-1))+(j in(0,NY-1)); lx=BX; ox=0.
            if i==mid: # 朱雀大路のところは両脇へ寄せて広い道を通す（北は町のまま）
                if j<3: continue
            if j<3 and i in(mid-1,mid+1): ox=-6. if i<mid else 6.; lx=BX; ox=-(-6.) if i<mid else -6.; cx+=ox
            FLATS.append(flat(cx,cy,lx,BY,.03,NIWA)); r=R.random()
            if edge==2 and R.random()<.75: trees([(cx+R.uniform(-7,7),cy+R.uniform(-7,7)) for _ in range(7)]); [place(HV[7],cx+R.uniform(-5,5),cy+R.uniform(-5,5),0,R.choice([0,math.pi/2]),.95) for _ in range(3)]; continue
            sp={(mid-2,0):'寺塔',(mid+2,0):'寺',(mid+1,6):'内裏',(1,5):'寺',(mid+3,3):'寺',(mid-3,2):'屋敷',(mid-2,6):'屋敷',(mid+2,5):'屋敷',(2,7):'屋敷',(mid+3,6):'屋敷',(1,3):'屋敷',(mid+2,2):'屋敷',(mid,7):'屋敷'}.get((i,j))
            if sp:
                s=M(); a,b=lx/2-.4,BY/2-.4
                for q in((-a,-b,-2,-b),(2,-b,a,-b),(-a,b,a,b),(-a,-b,-a,b),(a,-b,a,b)): wall(s,cx+q[0],cy+q[1],cx+q[2],cy+q[3],1.7,SHIRO if sp!='寺' else TSUCHI)
                place(s.mesh('塀'),0,0); place(GT,cx,cy-b); FLATS.append(flat(cx,cy-3.4,lx-2.4,7.4,.06,JARI))
                if sp[0]=='寺': place(TEMPLE,cx+(2.2 if sp=='寺塔' else 0),cy+2.8,0,0,.88); sp=='寺塔' and place(PG,cx-5.2,cy-2.6,0,0,.92); place(HV[4],cx-6.2 if sp=='寺' else cx+6,cy-2.5,0,math.pi/2,.8)
                else: place(SHINDEN,cx,cy+2.2); place(TAI,cx-6,cy+1,0,0,.8); place(TAI,cx+6,cy+1,0,0,.8)
                trees([(cx+R.uniform(-7,7),cy+R.choice([R.uniform(6.4,7.4),R.uniform(-6.8,-4.6)])) for _ in range(9)],(0,1,2,3),.5,.8); continue
            # 町家: 四辺に沿って通りへ向けて並べ、中は庭と畑
            for side in range(4):
                L=lx if side%2==0 else BY-11.6; t=-L/2+.1
                while t<L/2-2.6:
                    k=R.choices(range(9),[5,5,4,3,4,2,3,1.4 if edge else .3,4])[0]; w=WD[k]
                    if t+w>L/2+.5: k=2; w=3.3
                    if t+w>L/2+.7: break
                    c=t+w/2; t+=w+R.choice([.05,.1,.15,.7]);
                    if R.random()<(.20 if edge else .03): continue
                    dpt=(BY/2-3.4) if side%2==0 else (lx/2-3.4); p,rot={0:((c,-dpt),0),2:((-c,dpt),math.pi),1:((dpt,c),math.pi/2),3:((-dpt,-c),-math.pi/2)}[side]; place(HV[k],cx+p[0],cy+p[1],0,rot,(1,1,R.uniform(.92,1.1)))
            trees([(cx+R.uniform(-3.6,3.6),cy+R.uniform(-2.8,2.8)) for _ in range(R.randint(4,7))],(3,4,5,0),.5,.95)
    # 朱雀大路の柳と松、南の羅城門
    trees([(e*6.3,Y(0)-7+k*4.6) for e in(-1,1) for k in range(13)],(3,4,0),.5,.72); place(RASHO,0,Y(0)-BY/2-1.5); s=M()
    for e in(-1,1): wall(s,e*5.6,Y(0)-BY/2-1.5,e*(X(NX-1)*.62),Y(0)-BY/2-1.5,2.1,SHIRO)
    place(s.mesh('羅城'),0,0); trees([(R.choice([-1,1])*R.uniform(X(NX-1)+8,X(NX-1)+15),R.uniform(Y(0),Y(NY-1))) for _ in range(26)]); trees([(R.uniform(X(0),X(NX-1)),Y(NY-1)+R.uniform(10,16)) for _ in range(26)])
    # 通りを行く人と荷車
    P=[]
    for c in(AI,BENI,TSUCHI,SHIRO): s=M(); s.box(0,0,0,.42,.34,1.25,c); s.box(0,0,1.25,.24,.24,.28,KURO); P.append(s.mesh('人'))
    for _ in range(260):
        if R.random()<.35: x,y=R.uniform(-5,5),R.uniform(Y(0)-6,Y(2)+8)
        elif R.random()<.5: x,y=X(R.randrange(NX-1))+(BX+ST)/2+R.uniform(-1.4,1.4),R.uniform(Y(0),Y(NY-1))
        else: x,y=R.uniform(X(0),X(NX-1)),Y(R.randrange(NY-1))+(BY+ST)/2+R.uniform(-1.4,1.4)
        place(R.choice(P),x,y,0,R.uniform(0,6))
    return 226,(0,-2,0),1500,1200

def palace():
    FLATS.append(flat(0,0,200,200,0,MICHI)); FLATS.append(flat(0,0,56,42,.03,NIWA)); FLATS.append(flat(-3,-8.6,34,11.5,.07,JARI))
    main=hall(17.,10.,3.1,4.6,HIWADA,0,KI2,SHIRO,.9,1.9,1.1,hisashi=True); place(main.mesh('主殿'),-3,4.5)
    place(hall(9.5,8.,2.8,3.4,HIWADA,1,KI2,SHIRO,.6,1.5,1.).mesh('車寄'),13.5,-.5); place(hall(9.,7.,2.5,2.9,HIWADA,0,KI2,SHIRO,.55,1.4,.9).mesh('対面所'),-18.5,2.5); place(hall(8.,6.5,2.4,2.7,HIWADA,0,KI2,SHIRO,.5,1.3,.9).mesh('常御殿'),-17,13.); place(hall(9.,6.,2.4,2.6,HIWADA,0,KI2,SHIRO,.5,1.3,.9).mesh('奥'),0,15.4); place(hall(8.,6.,2.3,2.6,KAWARA,0,KI,SHIRO,.4,1.2,.5).mesh('台所'),16.5,12.)
    s=M() # 渡り廊下
    for x,y,w,d in((-12.6,3.4,3.6,2.),(7.2,1.4,4.4,2.),(-8.5,14.4,8.,1.8),(8.4,13.6,8.,1.8)):
        s.box(x,y,.7,w,d,.16,KI2); [s.box(x-w/2+.2+i*(w-.4)/3,y+e*(d/2-.12),0,.16,.16,2.9,KI2) for i in range(4) for e in(-1,1)]; s.roof(x,y,2.85,w+.4,d+1.3,.95,HIWADA,'gable',0,.16,.15,ends=KI2)
    a,b=26.5,20.
    for q in((-a,-b,-3.1,-b),(3.1-0,-b,a,-b),(-a,b,a,b),(-a,-b,-a,b),(a,-b,a,b),(-19.5,-14.2,-19.5,-3.),(18.6,-19.6,18.6,-7.)): wall(s,*q,2.1,SHIRO)
    place(s.mesh('塀と廊'),0,0); place(gate(6.4,3.4,3.9,HIWADA).mesh('四足門'),0,-b); place(gate(4.,2.4,2.9,HIWADA).mesh('脇門'),a,-3,0,math.pi/2)
    # 池と中島
    p=M(); K=40; q=[(-11.5+8.6*math.cos(t)*(1+.22*math.sin(2*t+.6)),-13.6+3.6*math.sin(t)*(1+.25*math.cos(3*t))) for t in[2*math.pi*i/K for i in range(K)]]; p.quad([(x,y,.10) for x,y in q],MIZU); place(p.mesh('池'),0,0); s=M(); [s.box(x+R.uniform(-.2,.2),y+R.uniform(-.2,.2),0,R.uniform(.5,1.),R.uniform(.4,.8),R.uniform(.25,.75),ISHI,R.uniform(0,3)) for x,y in q]; s.box(-10.6,-13.4,0,2.8,1.4,.3,KOKE); s.box(-6.6,-13.2,.55,4.4,1.1,.14,SHU); [s.box(-6.6+k,-13.2+e*.5,.6,.1,.1,.6,SHU) for k in(-2,-.7,.7,2) for e in(-1,1)]; place(s.mesh('石組と橋'),0,0)
    trees([(-10.6,-13.4),(-20,-16.6),(-23.4,-12),(-23.6,-5),(-15.4,-17.8),(-6,-17.6),(-22,-17.6),(8,-16.6),(12.6,-17.4),(15.8,-14.),(22.4,-17),(23.4,-11.5),(22.6,-6),(23.6,4),(23.8,9),(23,17),(-23.8,8),(-23.6,17.6),(-10,18.),(8.,18.2),(-19,-9.6)],(0,1,2),.95,1.35); trees([(R.uniform(-25,25),R.uniform(17.4,18.8)) for _ in range(16)]+[(R.uniform(-25,-21),R.uniform(-18,16)) for _ in range(10)]+[(R.uniform(20.5,25),R.uniform(-18,17)) for _ in range(12)],(3,4,5,0),.55,.95)
    P=[]
    for c in(AI,SHIRO,BENI,KURO): s=M(); s.box(0,0,0,.6,.45,1.2,c); s.box(0,0,1.2,.28,.28,.34,KURO); P.append(s.mesh('人'))
    [place(R.choice(P),R.uniform(-2,14),R.uniform(-17,-5),0,R.uniform(0,6)) for _ in range(11)]; return 62,(0,0,1.5),1300,1050

span,look,RW,RH=(city if KIND=='city' else palace)()
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=span; cam.clip_end=2000; co=bpy.data.objects.new('c',cam); EL=math.radians(47 if KIND=='city' else 40); co.location=(look[0],look[1]-400*math.cos(EL),look[2]+400*math.sin(EL)); co.rotation_euler=(math.pi/2-EL,0,0); SC.collection.objects.link(co); SC.camera=co
su=bpy.data.lights.new('日','SUN'); su.energy=4.3; su.angle=math.radians(1.5); su.color=(1,.91,.77); so=bpy.data.objects.new('日',su); so.rotation_euler=(math.radians(44),0,math.radians(-52)); SC.collection.objects.link(so)
wd=bpy.data.worlds.new('空'); SC.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[0].default_value=(.55,.68,.92,1); wd.node_tree.nodes['Background'].inputs[1].default_value=.62
SC.render.engine='CYCLES'; SC.cycles.device='CPU'; SC.cycles.samples=12 if QUICK else 72; SC.cycles.use_denoising=True; SC.cycles.max_bounces=4; SC.render.film_transparent=True; k=.5 if QUICK else 1; SC.render.resolution_x=int(RW*k); SC.render.resolution_y=int(RH*k); SC.view_settings.view_transform='AgX'; SC.view_settings.look='AgX - Medium High Contrast'; SC.view_settings.exposure=.35; SC.render.image_settings.color_mode='RGBA'
def shot(n): SC.render.filepath=os.path.join(TMP,n+'.png'); bpy.ops.render.render(write_still=True); return np.asarray(Image.open(SC.render.filepath).convert('RGBA')).astype(float)
full=shot('ky_full'); [setattr(f,'hide_render',True) for f in FLATS]; SC.cycles.samples=8; SC.cycles.use_denoising=False; body=shot('ky_body')[...,3]/255
# 地面は縁へ向けて地図へ溶かす。建物はそのまま
H_,W_=body.shape; rng=np.random.default_rng(3); y,x=np.mgrid[0:H_,0:W_]; n=sum(np.asarray(Image.fromarray(rng.random((max(2,H_//s),max(2,W_//s))).astype('f4')).resize((W_,H_),Image.BICUBIC))*w for s,w in((int(90*k),.5),(int(34*k),.3),(int(11*k),.2)))
py=span/RW; ex,ey=(97,86*math.sin(EL)) if KIND=='city' else (26.6,20.4*math.sin(EL)); u=np.abs(x-W_/2)*py/k; v=np.abs(y-H_/2)*py/k-(0 if KIND=='city' else 0); d=np.maximum(u-ex,v-ey); fade=11 if KIND=='city' else 1.6; g=np.clip(.5-(d+(n-.5)*fade*2.4)/fade,0,1); g=g*g*(3-2*g)
A=np.maximum(body,g*(.96 if KIND=='palace' else .90)); out=full.copy(); out[...,3]=A*255; im=Image.fromarray(np.clip(out,0,255).astype('u1'),'RGBA'); im=im.crop(im.getchannel('A').point(lambda q:255 if q>8 else 0).getbbox())
dst='assets/sengoku/gpt/towns/castle-kyo.webp' if KIND=='city' else 'assets/sengoku/gpt/castles/special/nijo-palace.webp'
if QUICK: im.save(os.path.join(TMP,KIND+'.png'))
else: im.save(os.path.join(ROOT,dst),quality=86,method=6)
print(KIND,im.size)

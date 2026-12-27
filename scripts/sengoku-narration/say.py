"""歴史絵巻の語りを VOICEVOX CORE で作る。声は「青山龍星」。鍵も課金も無し。
  python3 say.py <VOICEVOXの置き場所> <作業フォルダ> [--kana] [出来事id …]
  原稿は lines.json（一文ずつ）、読み違える語は read.json（書き→読み）。--kana は合成せず読みだけを書き出す（確かめ用）
  出力: assets/sengoku/narration/<id>.mp3 と、<作業フォルダ>/times/<id>.json（一文ごとの頭と終わりの秒）。そろったら index.py が一覧 assets/js/sengoku-narration.js を作る
  VOICEVOXの取り方: 公式の Docker 画像 voicevox/voicevox_engine:cpu-latest に全部入っている（libvoicevox_core.so・libvoicevox_onnxruntime.so・open_jtalk_dic_utf_8-1.11・15.vvm）。リポジトリには入れない
  表記「VOICEVOX:青山龍星」は利用条件なので消さない"""
import ctypes as C,json,sys,os,wave,io,glob,subprocess
import numpy as np
R=os.path.dirname(os.path.abspath(__file__)); A=[a for a in sys.argv[3:] if a!='--kana']; KANA='--kana' in sys.argv; W=sys.argv[2]
OUT=R+'/../../assets/sengoku/narration'; os.makedirs(OUT,exist_ok=True); os.makedirs(W+'/times',exist_ok=True)
STYLE=13; Q=dict(speedScale=.98,pitchScale=-.03,intonationScale=1.15,volumeScale=1,prePhonemeLength=.05,postPhonemeLength=.15,outputSamplingRate=24000,outputStereo=False)
LEAD,GAP=1.1,.55   # 語り出しまでの間と、文と文の間（秒）
find=lambda n:(sorted(glob.glob(sys.argv[1]+'/**/'+n,recursive=True)) or sys.exit(n+' が見つからない'))[0]
L=C.CDLL(find('libvoicevox_core.so')); P=C.c_void_p
class LO(C.Structure):_fields_=[('f',C.c_char_p)]
class IO_(C.Structure):_fields_=[('a',C.c_int32),('n',C.c_uint16)]
class VO(C.Structure):_fields_=[('e',C.c_int32)]
class SO(C.Structure):_fields_=[('u',C.c_bool)]
L.voicevox_error_result_to_message.restype=C.c_char_p
def ck(c):
    if c: raise SystemExit(L.voicevox_error_result_to_message(c).decode())
def df(n,T): f=getattr(L,n); f.restype=T; return f()
ort,oj,sy,m=P(),P(),P(),P()
ck(L.voicevox_onnxruntime_load_once(LO(find('libvoicevox_onnxruntime.so*').encode()),C.byref(ort)))
ck(L.voicevox_open_jtalk_rc_new(find('open_jtalk_dic_utf_8-1.11').encode(),C.byref(oj)))
o=df('voicevox_make_default_initialize_options',IO_); o.n=1
ck(L.voicevox_synthesizer_new(ort,oj,o,C.byref(sy)))
ck(L.voicevox_voice_model_file_open(find('15.vvm').encode(),C.byref(m)))
ck(L.voicevox_synthesizer_load_voice_model(sy,m,df('voicevox_make_default_load_voice_model_options',VO)))
so=df('voicevox_make_default_synthesis_options',SO)
L.voicevox_synthesizer_synthesis.argtypes=[P,C.c_char_p,C.c_uint32,SO,C.POINTER(C.c_size_t),C.POINTER(P)]
D=json.load(open(R+'/lines.json',encoding='utf8')); READ=sorted(json.load(open(R+'/read.json',encoding='utf8')).items(),key=lambda v:-len(v[0]))
for k in A or D:
    out=[np.zeros(int(24000*LEAD))]; at=LEAD; T=[]
    for t in D[k]:
        r=t
        for a,b in READ: r=(r.replace(a+'は',b+'わ') if b.endswith('じょう') else r).replace(a,b)   # 仮名に続く「は」は助詞と読まれないので「わ」にする
        q=C.c_char_p(); ck(L.voicevox_synthesizer_create_audio_query(sy,r.encode(),C.c_uint32(STYLE),C.byref(q)))
        j=json.loads(q.value.decode()); j.update(Q)
        if KANA: print(k+'\t'+t+'\t'+j['kana'].replace("'",'').replace('/',''),flush=True); continue
        n,w=C.c_size_t(),P(); ck(L.voicevox_synthesizer_synthesis(sy,json.dumps(j).encode(),STYLE,so,C.byref(n),C.byref(w)))
        h=wave.open(io.BytesIO(C.string_at(w,n.value))); x=np.frombuffer(h.readframes(h.getnframes()),'<i2').astype(float)
        L.voicevox_bytes_free(w); T.append([round(at,2),round(at+len(x)/24000,2)]); out+=[x,np.zeros(int(24000*GAP))]; at+=len(x)/24000+GAP
    if KANA: continue
    x=np.concatenate(out); x*=.79*32767/np.abs(x).max()
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','s16le','-ar','24000','-ac','1','-i','-','-c:a','libmp3lame','-b:a','40k','-metadata','comment=VOICEVOX:青山龍星',f'{OUT}/{k}.mp3'],input=x.astype('<i2').tobytes(),check=True)
    json.dump(T,open(f'{W}/times/{k}.json','w')); print(k,round(at,1),flush=True)

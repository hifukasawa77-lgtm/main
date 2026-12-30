"""歴史絵巻の語りを VOICEVOX CORE で作る。鍵も課金も無し。声は「青山龍星」（低く重い男性の声）。
  python3 say.py <VOICEVOXの置き場所> <作業フォルダ> [事件id か 事件id:番号 …]   … 原稿は narration/lines.json、出力は <作業フォルダ>/vv/<id><番号>.wav
  置き場所の中身（どこに在っても探す）: libvoicevox_core.so・libvoicevox_onnxruntime.so*・open_jtalk_dic_utf_8-1.11/・15.vvm（青山龍星を含む音声モデル）
  取り方: 公式の Docker 画像 voicevox/voicevox_engine:cpu-latest に全部入っている（GitHub の配布ページへ届かない環境でも Docker Hub から取れる）。リポジトリには入れない
  三国志・天下三分（scripts/sanguo-media/narration/）と同じ声。表記「VOICEVOX:青山龍星」は利用条件なので消さない"""
import ctypes as C,json,sys,os,wave,io,glob
R=os.path.abspath(os.environ.get('MEDIA_DIR') or os.path.dirname(os.path.abspath(__file__)));  # 別のゲームの原稿は MEDIA_DIR で渡す
OUT=sys.argv[2].rstrip('/')+'/vv';ONLY=sys.argv[3:]
find=lambda n:(sorted(glob.glob(sys.argv[1]+'/**/'+n,recursive=True)) or sys.exit(n+' が見つからない'))[0]
L=C.CDLL(find('libvoicevox_core.so'))
class LO(C.Structure):_fields_=[('f',C.c_char_p)]
class IO_(C.Structure):_fields_=[('a',C.c_int32),('n',C.c_uint16)]
class VO(C.Structure):_fields_=[('e',C.c_int32)]
class SO(C.Structure):_fields_=[('u',C.c_bool)]
P=C.c_void_p
L.voicevox_error_result_to_message.restype=C.c_char_p
def ck(c):
    if c: raise SystemExit(L.voicevox_error_result_to_message(c).decode())
def df(n,T):f=getattr(L,n);f.restype=T;return f()
ort,oj,sy,m=P(),P(),P(),P()
ck(L.voicevox_onnxruntime_load_once(LO(find('libvoicevox_onnxruntime.so*').encode()),C.byref(ort)))
ck(L.voicevox_open_jtalk_rc_new(find('open_jtalk_dic_utf_8-1.11').encode(),C.byref(oj)))
o=df('voicevox_make_default_initialize_options',IO_)
ck(L.voicevox_synthesizer_new(ort,oj,o,C.byref(sy)))
ck(L.voicevox_voice_model_file_open(find('15.vvm').encode(),C.byref(m)))
ck(L.voicevox_synthesizer_load_voice_model(sy,m,df('voicevox_make_default_load_voice_model_options',VO)))
so=df('voicevox_make_default_synthesis_options',SO)
L.voicevox_synthesizer_synthesis.argtypes=[P,C.c_char_p,C.c_uint32,SO,C.POINTER(C.c_size_t),C.POINTER(P)]
D=json.load(open(os.environ.get('LINES') or R+'/narration/lines.json',encoding='utf8'));os.makedirs(OUT,exist_ok=True)
for k,v in D['lines'].items():
    if ONLY and k not in ONLY and not any(x.startswith(k+':') for x in ONLY): continue
    for i,t in enumerate(v):
        if ONLY and k not in ONLY and f'{k}:{i}' not in ONLY: continue   # toba:2 のように書けば、その1文だけ
        q=C.c_char_p();ck(L.voicevox_synthesizer_create_audio_query(sy,(D['read'].get(t,t)).encode(),C.c_uint32(D['style']),C.byref(q)))
        j=json.loads(q.value.decode());j.update(D['q'])
        n,w=C.c_size_t(),P();ck(L.voicevox_synthesizer_synthesis(sy,json.dumps(j).encode(),D['style'],so,C.byref(n),C.byref(w)))
        b=C.string_at(w,n.value);open(f'{OUT}/{k}{i}.wav','wb').write(b);h=wave.open(io.BytesIO(b));print(k,i,'%.2f'%(h.getnframes()/h.getframerate()),j.get('kana'),flush=True)

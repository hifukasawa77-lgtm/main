"""歴史絵巻の語りを VOICEVOX CORE で作る（手元のPC用。クラウドでは配布元へ届かないため未収録）。
  python3 say.py <VOICEVOXの置き場所> <作業フォルダ>   … 原稿は narration/lines.json、出力は <作業フォルダ>/vv/<id><0-4>.wav
  置き場所の中身: core/（voicevox_core 0.17.2）・ort/（voicevox_onnxruntime 1.23.2）・dic/（open_jtalk 辞書）・15.vvm（青山龍星を含む音声モデル）
  三国志・天下三分（scripts/sanguo-media/narration/）と同じ組み合わせ。語りの表記「VOICEVOX:青山龍星」は利用条件なので消さない"""
import ctypes as C,json,sys,os,wave,io
R=os.path.dirname(os.path.abspath(__file__));X=sys.argv[1].rstrip('/')+'/';OUT=sys.argv[2].rstrip('/')+'/vv'
L=C.CDLL(X+'core/voicevox_core-linux-x64-0.17.2/lib/libvoicevox_core.so')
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
ck(L.voicevox_onnxruntime_load_once(LO((X+'ort/voicevox_onnxruntime-linux-x64-1.23.2/lib/libvoicevox_onnxruntime.so.1.23.2').encode()),C.byref(ort)))
ck(L.voicevox_open_jtalk_rc_new((X+'dic/open_jtalk_dic_utf_8-1.11').encode(),C.byref(oj)))
o=df('voicevox_make_default_initialize_options',IO_)
ck(L.voicevox_synthesizer_new(ort,oj,o,C.byref(sy)))
ck(L.voicevox_voice_model_file_open((X+'15.vvm').encode(),C.byref(m)))
ck(L.voicevox_synthesizer_load_voice_model(sy,m,df('voicevox_make_default_load_voice_model_options',VO)))
so=df('voicevox_make_default_synthesis_options',SO)
L.voicevox_synthesizer_synthesis.argtypes=[P,C.c_char_p,C.c_uint32,SO,C.POINTER(C.c_size_t),C.POINTER(P)]
D=json.load(open(R+'/narration/lines.json',encoding='utf8'));os.makedirs(OUT,exist_ok=True)
for k,v in D['lines'].items():
    for i,t in enumerate(v):
        q=C.c_char_p();ck(L.voicevox_synthesizer_create_audio_query(sy,(D['read'].get(t,t)).encode(),C.c_uint32(D['style']),C.byref(q)))
        j=json.loads(q.value.decode());j.update(D['q'])
        n,w=C.c_size_t(),P();ck(L.voicevox_synthesizer_synthesis(sy,json.dumps(j).encode(),D['style'],so,C.byref(n),C.byref(w)))
        b=C.string_at(w,n.value);open(f'{OUT}/{k}{i}.wav','wb').write(b);h=wave.open(io.BytesIO(b));print(k,i,'%.2f'%(h.getnframes()/h.getframerate()),j.get('kana'),flush=True)

"""絵巻の語り（日本語）を VOICEVOX の「青山龍星」で合成する。鍵も通信も課金も無し。出力は wav/<絵巻><0-2>.wav
  置くもの（同梱していない。各配布元の規約に同意して取得する）:
    dl/15.vvm                         … VOICEVOX/voicevox_vvm の音声モデル
    x/core/voicevox_core-linux-x64-0.17.2 , x/ort/voicevox_onnxruntime-linux-x64-1.23.2 , x/dic/open_jtalk_dic_utf_8-1.11
  実行: Linux（WSL 可）で python3 -I say.py → film.mjs の /vv/wav/ から読めるように置いて絵巻を書き出し直す
  読み違い（烏巣・白帝城・初平 など）は lines.json の read で読み仮名に差し替える。
  公開するときは「VOICEVOX:青山龍星」の表記が必ず要る（assets/js/sanguo-movies.js の NARRATOR）。"""
import ctypes as C,json,sys,os,wave,io
R=os.path.dirname(os.path.abspath(__file__));X=R+'/x/'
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
ck(L.voicevox_voice_model_file_open((R+'/dl/15.vvm').encode(),C.byref(m)))
ck(L.voicevox_synthesizer_load_voice_model(sy,m,df('voicevox_make_default_load_voice_model_options',VO)))
so=df('voicevox_make_default_synthesis_options',SO)
L.voicevox_synthesizer_synthesis.argtypes=[P,C.c_char_p,C.c_uint32,SO,C.POINTER(C.c_size_t),C.POINTER(P)]
D=json.load(open(R+'/lines.json',encoding='utf8'));os.makedirs(R+'/wav',exist_ok=True)
for k,v in D['lines'].items():
    for i,t in enumerate(v):
        q=C.c_char_p();ck(L.voicevox_synthesizer_create_audio_query(sy,(D['read'].get(t,t)).encode(),C.c_uint32(D['style']),C.byref(q)))
        j=json.loads(q.value.decode());j.update(D['q'])
        n,w=C.c_size_t(),P();ck(L.voicevox_synthesizer_synthesis(sy,json.dumps(j).encode(),D['style'],so,C.byref(n),C.byref(w)))
        b=C.string_at(w,n.value);open(f'{R}/wav/{k}{i}.wav','wb').write(b);h=wave.open(io.BytesIO(b));print(k,i,'%.2f'%(h.getnframes()/h.getframerate()),j.get('kana'),flush=True)

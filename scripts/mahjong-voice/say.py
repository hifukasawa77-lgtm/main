"""AI麻雀の掛け声（リーチ・ロン・ツモ・ポン・チー・カン）を VOICEVOX で合成する。鍵も課金も無し。通信もしない。
  使い方（Linux / WSL）: python3 -I say.py <部品の置き場所> <出力先>   … 出力先に <人>.wav（6つの声を同じ長さの枠に詰めた1本）
  部品（同梱しない。公式の配布元から、規約に同意して取得する）:
    dl/2.vvm 4.vvm 12.vvm 15.vvm                         … github.com/VOICEVOX/voicevox_vvm（0.18.0）
    x/core/voicevox_core-linux-x64-0.17.2                … github.com/VOICEVOX/voicevox_core
    x/ort/voicevox_onnxruntime-linux-x64-1.23.2          … github.com/VOICEVOX/onnxruntime-builder
    x/dic/open_jtalk_dic_utf_8-1.11                      … github.com/r9y9/open_jtalk（v1.11.1）
  公開するときは「VOICEVOX:声の名前」の表記が必ず要る（mahjong.html の .credit と、game.js の設定画面）。"""
import array, ctypes as C, io, json, math, os, sys, wave

X, OUT = sys.argv[1], sys.argv[2]
SLOT, RATE = 0.7, 24000  # 1つの声の枠（秒）。game.js の VOICE.slot と同じ値にする
WORDS = ["リ'イチ", "ロ'ン", "ツ'モ", "ポ'ン", "チ'イ", "カ'ン"]  # game.js の VOICE.words と同じ順
CAST = {  # 人: (声のファイル, スタイル番号, 読み方の調整)
    'hayate': ('2.vvm', 16, dict(speedScale=1.12, intonationScale=1.35, pitchScale=-0.03)),   # 九州そら
    'gensai': ('12.vvm', 53, dict(speedScale=0.92, intonationScale=1.15)),                    # 麒ヶ島宗麟
    'go': ('15.vvm', 13, dict(speedScale=1.0, intonationScale=1.45)),                         # 青山龍星
    'you': ('4.vvm', 11, dict(speedScale=1.05, intonationScale=1.25)),                        # 玄野武宏
}
L = C.CDLL(X + '/x/core/voicevox_core-linux-x64-0.17.2/lib/libvoicevox_core.so'); P = C.c_void_p
class LO(C.Structure): _fields_ = [('f', C.c_char_p)]
class IO_(C.Structure): _fields_ = [('a', C.c_int32), ('n', C.c_uint16)]
class VO(C.Structure): _fields_ = [('e', C.c_int32)]
class SO(C.Structure): _fields_ = [('u', C.c_bool)]
L.voicevox_error_result_to_message.restype = C.c_char_p
def ck(c):
    if c: raise SystemExit(L.voicevox_error_result_to_message(c).decode())
def df(n, T): f = getattr(L, n); f.restype = T; return f()
ort, oj, sy = P(), P(), P()
ck(L.voicevox_onnxruntime_load_once(LO((X + '/x/ort/voicevox_onnxruntime-linux-x64-1.23.2/lib/libvoicevox_onnxruntime.so.1.23.2').encode()), C.byref(ort)))
ck(L.voicevox_open_jtalk_rc_new((X + '/x/dic/open_jtalk_dic_utf_8-1.11').encode(), C.byref(oj)))
ck(L.voicevox_synthesizer_new(ort, oj, df('voicevox_make_default_initialize_options', IO_), C.byref(sy)))
L.voicevox_synthesizer_synthesis.argtypes = [P, C.c_char_p, C.c_uint32, SO, C.POINTER(C.c_size_t), C.POINTER(P)]
so = df('voicevox_make_default_synthesis_options', SO); os.makedirs(OUT, exist_ok=True)
for who, (vvm, style, tune) in CAST.items():
    m = P(); ck(L.voicevox_voice_model_file_open((X + '/dl/' + vvm).encode(), C.byref(m)))
    ck(L.voicevox_synthesizer_load_voice_model(sy, m, df('voicevox_make_default_load_voice_model_options', VO)))
    n = int(SLOT * RATE); track = array.array('h', bytes(2 * n * len(WORDS)))
    for i, kana in enumerate(WORDS):
        q = C.c_char_p(); ck(L.voicevox_synthesizer_create_audio_query_from_kana(sy, kana.encode(), C.c_uint32(style), C.byref(q)))
        j = json.loads(q.value.decode()); j.update(prePhonemeLength=0.02, postPhonemeLength=0.08, outputSamplingRate=RATE, outputStereo=False, **tune)
        z, w = C.c_size_t(), P(); ck(L.voicevox_synthesizer_synthesis(sy, json.dumps(j).encode(), style, so, C.byref(z), C.byref(w)))
        h = wave.open(io.BytesIO(C.string_at(w, z.value))); a = array.array('h', h.readframes(h.getnframes()))
        if len(a) > n: raise SystemExit(f'{who} {kana}: {len(a) / RATE:.2f}秒 は枠 {SLOT}秒 に入らない')
        peak = max(map(abs, a)); loud = [v for v in a if abs(v) > peak * .05]; rms = math.sqrt(sum(v * v for v in loud) / len(loud))
        g = min(5200 / rms, 30000 / peak)  # 人と言葉で大きさをそろえる。割れる手前で止める
        track[i * n:i * n + len(a)] = array.array('h', (int(v * g) for v in a)); print(who, kana, f'{len(a) / RATE:.2f}秒 rms {rms * g:.0f} peak {peak * g:.0f}', flush=True)
    with wave.open(f'{OUT}/{who}.wav', 'wb') as f: f.setnchannels(1); f.setsampwidth(2); f.setframerate(RATE); f.writeframes(track.tobytes())

"""語りの一覧 assets/js/sengoku-narration.js を作る（say.py の後）。  python3 index.py <作業フォルダ> <版>   音声を差し替えたら版を上げる"""
import json,os,sys
R=os.path.dirname(os.path.abspath(__file__)); D=json.load(open(R+'/lines.json',encoding='utf8')); T={k:json.load(open(f'{sys.argv[1]}/times/{k}.json')) for k in D}
for k in D: assert len(T[k])==len(D[k]) and os.path.getsize(f'{R}/../../assets/sengoku/narration/{k}.mp3')>20000,k
open(R+'/../../assets/js/sengoku-narration.js','w',encoding='utf8').write('/* scripts/sengoku-narration/index.py が作る。手で直さない（文は scripts/sengoku-narration/lines.json）。語り VOICEVOX:青山龍星 */\nwindow.SengokuNarrationData='+json.dumps(dict(v=int(sys.argv[2]),text=D,times=T),ensure_ascii=False,separators=(',',':'))+';\n')
print(len(D),'本 平均',round(sum(t[-1][1] for t in T.values())/len(T),1),'秒 最長',max(t[-1][1] for t in T.values()))

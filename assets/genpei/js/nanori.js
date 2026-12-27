/* 源平争乱記 — 一騎打ちの名乗り。声は VOICEVOX:青山龍星（assets/genpei/audio/nanori/<id>.m4a。作り方は scripts/genpei-media/README.md）。
 * 巴御前だけは合う声が無いので文字だけ。史料の引用ではなく、このゲームのための書き下ろし */
(function (root) {
  'use strict';
  const L = {
    taira_kiyomori: '六波羅の入道、平清盛なるぞ。頭が高い。', taira_munemori: '平家の棟梁、平宗盛である。退くがよい。', taira_tomomori: '新中納言、平知盛。見るべきものを、見せてやろう。',
    taira_shigehira: '本三位中将、平重衡。お相手いたす。', taira_koremori: '小松の三位、平維盛。ま、参るぞ。', taira_noritsune: '能登守教経なるぞ。われと思わん者は、寄って組め。',
    taira_tadanori: '薩摩守、平忠度。歌も戦も、おくれは取らぬ。', taira_atsumori: '無官の大夫、平敦盛。敵に後ろは見せぬ。', taira_tokitada: '平家にあらずんば、人にあらず。時忠が参る。',
    ito_tadakiyo: '上総介、伊藤忠清。老いの一太刀、受けてみよ。', moritoshi: '越中前司盛俊。力ならば、誰にも負けぬ。', taguchi_shigeyoshi: '阿波の民部、田口成良。海の男の、腕を見よ。', harada_tanenao: '太宰少弐、原田種直。九国の武者を、侮るな。',
    minamoto_yoritomo: '清和源氏の嫡流、源頼朝である。', minamoto_yoshitsune: '鎌倉殿の弟、九郎義経。いざ、参る。', minamoto_noriyori: '蒲の冠者、源範頼。いざ、尋常に勝負。', hojo_tokimasa: '伊豆の住人、北条時政。一戦、つかまつる。', hojo_yoshitoki: '江間の小四郎、義時にござる。', kajiwara_kagetoki: '梶原平三景時。理も刃も、鋭いぞ。',
    hatakeyama_shigetada: '武蔵の国の住人、畠山重忠。正々堂々、参る。', wada_yoshimori: '侍所別当、和田義盛。さあ、かかって来い。', miura_yoshizumi: '三浦介義澄。三浦の意地、見せてくれよう。', chiba_tsunetane: '下総の国の住人、千葉常胤。年寄りと、侮るな。', kazusa_hirotsune: '上総介広常。二万騎の主とは、わしのことよ。', doi_sanehira: '相模の国の住人、土肥実平。お相手いたそう。',
    sasaki_takatsuna: '近江の国の住人、佐々木高綱。先陣は、譲らぬ。', kumagai_naozane: '武蔵の国の住人、熊谷次郎直実。返せ、返せ。', nasu_yoichi: '下野の国の住人、那須与一。この矢、外さぬ。', musashibo_benkei: '西塔の武蔵坊、弁慶。ここは、一歩も通さぬ。', adachi_morinaga: '藤九郎盛長。佐殿のために、参る。',
    minamoto_yoshinaka: '朝日将軍、源義仲ぞ。討ち取って、名を上げよ。', tomoe_gozen: '木曽殿の家人、巴。最後の戦して、見せ奉らん。', imai_kanehira: '木曽殿の乳母子、今井四郎兼平。命は、惜しまぬ。', higuchi_kanemitsu: '樋口次郎兼光。木曽の山が、育てた腕ぞ。', nenoi_yukichika: '信濃の国の住人、根井行親。いざ、組まん。',
    takeda_nobuyoshi: '甲斐源氏の棟梁、武田信義。推して参る。', ichijo_tadayori: '甲斐の一条次郎忠頼。相手に、不足なし。', yasuda_yoshisada: '遠江守、安田義定。いざ、勝負。',
    fujiwara_hidehira: '奥州の主、藤原秀衡。みちのくの力、思い知れ。', fujiwara_yasuhira: '奥州藤原の四代、泰衡である。', fujiwara_kunihira: '西木戸太郎、国衡。北の荒馬、止めてみよ。', sato_tsugunobu: '奥州の住人、佐藤三郎継信。この身、盾とならん。', sato_tadanobu: '佐藤四郎兵衛、忠信。兄の分まで、戦わん。',
    minamoto_yukiie: '新宮十郎、源行家。令旨を、伝えに参った。', saito_sanemori: '思うところあって、名は名乗らぬ。いざ。', kono_michinobu: '伊予の国の住人、河野通信。水軍の太刀、見せようぞ。', ogata_koreyoshi: '豊後の国の住人、緒方惟栄。大蛇の、末裔なり。', kikuchi_takanao: '肥後の国の住人、菊池隆直。九国の、意地を見よ。', jo_sukemochi: '越後の住人、城助職。越後の雪は、重いぞ。', satake_hideyoshi: '常陸の国の住人、佐竹秀義。いざ、参れ。',
  };
  root.GENPEI_NANORI = { lines: L, silent: new Set(['tomoe_gozen']), credit: 'VOICEVOX:青山龍星' };
})(typeof window === 'undefined' ? globalThis : window);

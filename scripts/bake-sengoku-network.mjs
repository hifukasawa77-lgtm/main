#!/usr/bin/env node
/**
 * bake-sengoku-network.mjs — 戦国風雲記の地図に引く「実在の川」と「実在の街道」を作る。
 *
 * 川と街道は実際の緯度経度の経由地で書き（下の RIVERS / ROADS が正本）、絵地図のゆがみへ合わせて曲げる。
 * 絵地図は実際の緯度経度と一致しないので、岬・湾・湖を基準にした換算（sengoku-geo.mjs）で曲げる。城の位置も同じ換算で決めている。
 * 川は海へ注ぐところで切り、街道は海へはみ出した点を陸へ寄せる（海の渡しは ferry として別に持つ）。
 *
 *   node scripts/bake-sengoku-network.mjs     → assets/js/sengoku-map-network.js
 *   node scripts/bake-sengoku-network.mjs --only=大谷川,渡良瀬川  … その川だけ差し替え、ほかの川・街道・航路・山は今のまま動かさない
 * 城の座標（siro_ichi.csv）や地図の絵を変えたら焼き直すこと。検査: scripts/verify-sengoku-presentation.mjs
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { castleGeo, geoToPx, FOOT, SHIFT } from './sengoku-geo.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/* 川: 名前|英名|幅(1〜3)|上流 → 河口 */
const RIVERS = `
利根川|Tone|3|139.00,36.86 139.03,36.75 139.04,36.65 139.00,36.55 139.03,36.45 139.08,36.36 139.17,36.27 139.32,36.22 139.45,36.20 139.60,36.18 139.70,36.15 139.79,36.09 139.88,35.98 139.95,35.93 140.05,35.87 140.20,35.85 140.38,35.88 140.50,35.90 140.62,35.86 140.72,35.79 140.86,35.74
渡良瀬川|Watarase|1|139.38,36.53 139.30,36.44 139.36,36.37 139.46,36.31 139.58,36.24 139.69,36.19 139.71,36.15
鬼怒川|Kinu|2|139.50,36.88 139.65,36.82 139.80,36.75 139.93,36.65 139.95,36.55 139.96,36.42 139.96,36.28 139.96,36.12 139.99,36.00 139.96,35.93
荒川|Arakawa|2|138.85,35.95 138.98,35.98 139.09,36.02 139.18,36.12 139.30,36.13 139.42,36.10 139.52,36.02 139.58,35.90 139.70,35.80 139.80,35.75 139.85,35.65
江戸川|Edo|1|139.79,36.09 139.85,36.00 139.90,35.88 139.89,35.76 139.93,35.69 139.95,35.66
多摩川|Tama|2|138.92,35.80 139.05,35.80 139.20,35.79 139.32,35.72 139.42,35.67 139.55,35.63 139.67,35.58 139.77,35.53
相模川|Sagami|2|138.80,35.48 138.92,35.60 139.05,35.61 139.20,35.60 139.32,35.56 139.36,35.47 139.38,35.38 139.37,35.31
那珂川|Naka|2|140.00,37.10 140.05,36.97 140.13,36.87 140.13,36.73 140.20,36.60 140.32,36.52 140.42,36.42 140.52,36.36 140.60,36.33
久慈川|Kuji|1|140.38,36.98 140.41,36.85 140.40,36.70 140.37,36.60 140.47,36.52 140.60,36.48
阿武隈川|Abukuma|3|140.02,37.18 140.20,37.14 140.32,37.20 140.38,37.30 140.38,37.42 140.42,37.55 140.48,37.68 140.48,37.78 140.52,37.88 140.70,37.95 140.78,37.98 140.83,38.03 140.92,38.05
北上川|Kitakami|3|141.20,40.00 141.17,39.85 141.15,39.70 141.17,39.55 141.13,39.39 141.12,39.28 141.13,39.13 141.12,38.98 141.17,38.90 141.27,38.75 141.28,38.64 141.29,38.55 141.38,38.55 141.46,38.57
鳴瀬川|Naruse|1|140.68,38.56 140.82,38.55 140.95,38.55 141.05,38.50 141.12,38.42 141.17,38.37 141.20,38.31
馬淵川|Mabechi|1|141.35,40.05 141.30,40.20 141.26,40.32 141.32,40.42 141.42,40.48 141.53,40.54
岩木川|Iwaki|2|140.20,40.55 140.35,40.57 140.45,40.62 140.50,40.70 140.46,40.82 140.40,40.93 140.36,41.02
米代川|Yoneshiro|2|140.95,40.15 140.80,40.22 140.65,40.27 140.55,40.27 140.40,40.23 140.25,40.21 140.10,40.21 140.00,40.21
雄物川|Omono|3|140.55,39.03 140.48,39.15 140.47,39.27 140.45,39.40 140.45,39.52 140.35,39.60 140.25,39.67 140.12,39.68 140.05,39.72
子吉川|Koyoshi|1|140.12,39.10 140.18,39.22 140.12,39.33 140.05,39.38
最上川|Mogami|3|140.12,37.80 140.13,37.93 140.06,38.05 140.07,38.18 140.20,38.30 140.32,38.38 140.38,38.50 140.35,38.62 140.28,38.73 140.12,38.75 139.98,38.78 139.90,38.87 139.82,38.92
阿賀野川|Agano|3|139.62,37.05 139.75,37.20 139.85,37.45 139.85,37.58 139.68,37.62 139.55,37.68 139.42,37.70 139.28,37.75 139.20,37.83 139.13,37.95
荒川(越後)|Ara (Echigo)|1|139.80,38.08 139.65,38.10 139.52,38.12 139.40,38.15
信濃川|Shinano|3|138.45,35.97 138.42,36.12 138.40,36.27 138.27,36.39 138.17,36.50 138.18,36.61 138.27,36.72 138.35,36.84 138.45,36.96 138.60,37.03 138.75,37.13 138.80,37.25 138.83,37.38 138.85,37.48 138.95,37.62 139.02,37.72 139.03,37.85 139.06,37.94
犀川|Sai|2|137.65,36.20 137.78,36.18 137.93,36.24 137.94,36.38 138.00,36.50 138.10,36.57 138.18,36.61
魚野川|Uono|1|138.93,36.88 138.85,36.97 138.88,37.08 138.93,37.20 138.83,37.28
関川|Seki|1|138.10,36.85 138.20,36.93 138.25,37.03 138.25,37.12 138.24,37.19
姫川|Hime|1|137.87,36.70 137.87,36.85 137.86,36.97 137.86,37.04
黒部川|Kurobe|1|137.60,36.45 137.65,36.58 137.68,36.72 137.62,36.82 137.52,36.88 137.42,36.92
神通川|Jinzu|2|137.25,36.12 137.22,36.25 137.22,36.40 137.23,36.52 137.21,36.65 137.22,36.76
庄川|Sho|2|136.93,36.03 136.90,36.18 136.90,36.32 136.95,36.45 137.00,36.58 137.03,36.68 137.08,36.79
手取川|Tedori|1|136.68,36.17 136.63,36.27 136.60,36.40 136.53,36.46 136.48,36.49
九頭竜川|Kuzuryu|2|136.65,35.88 136.55,35.98 136.42,36.05 136.30,36.10 136.22,36.12 136.17,36.20 136.12,36.22
足羽川|Asuwa|1|136.45,35.92 136.32,36.00 136.20,36.06 136.17,36.12
富士川|Fuji|3|138.33,35.80 138.42,35.72 138.48,35.60 138.44,35.50 138.44,35.35 138.50,35.22 138.62,35.13
笛吹川|Fuefuki|1|138.72,35.78 138.68,35.68 138.58,35.60 138.48,35.57
安倍川|Abe|1|138.38,35.25 138.37,35.10 138.36,34.99 138.39,34.93
大井川|Oi|2|138.20,35.50 138.20,35.30 138.12,35.12 138.08,34.98 138.13,34.86 138.24,34.80 138.29,34.77
天竜川|Tenryu|3|138.05,36.03 137.98,35.90 137.94,35.75 137.88,35.60 137.82,35.48 137.80,35.32 137.79,35.15 137.82,35.00 137.81,34.86 137.80,34.74 137.79,34.65
豊川|Toyo|1|137.65,35.10 137.58,34.93 137.45,34.82 137.38,34.77 137.32,34.76
矢作川|Yahagi|2|137.50,35.25 137.38,35.20 137.22,35.12 137.16,35.00 137.12,34.90 137.03,34.82
木曽川|Kiso|3|137.75,35.95 137.70,35.84 137.62,35.70 137.50,35.58 137.33,35.50 137.12,35.45 136.98,35.42 136.88,35.39 136.75,35.34 136.68,35.22 136.72,35.08
飛騨川|Hida|1|137.40,36.05 137.25,35.95 137.22,35.80 137.17,35.62 137.05,35.48 137.00,35.44
長良川|Nagara|2|136.90,35.93 136.95,35.75 136.93,35.62 136.92,35.52 136.80,35.44 136.70,35.38 136.65,35.25 136.68,35.10
揖斐川|Ibi|2|136.48,35.65 136.57,35.50 136.60,35.40 136.62,35.30 136.65,35.18 136.67,35.09
宮川|Miya|1|136.20,34.32 136.35,34.40 136.52,34.45 136.66,34.50 136.72,34.54
雲出川|Kumozu|1|136.22,34.55 136.35,34.60 136.45,34.63 136.54,34.65
淀川|Yodo|3|135.90,34.96 135.82,34.89 135.74,34.90 135.68,34.86 135.62,34.79 135.55,34.73 135.50,34.70 135.44,34.69
桂川|Katsura|1|135.65,35.18 135.52,35.13 135.60,35.03 135.68,35.00 135.72,34.94 135.73,34.89
木津川|Kizu|2|136.20,34.72 136.10,34.78 135.98,34.77 135.85,34.75 135.79,34.80 135.75,34.88
大和川|Yamato|1|135.88,34.55 135.80,34.60 135.70,34.59 135.62,34.58 135.53,34.60 135.45,34.61
紀の川|Kino|3|136.03,34.33 135.93,34.39 135.80,34.38 135.65,34.33 135.50,34.30 135.35,34.26 135.22,34.24 135.14,34.23
有田川|Arida|1|135.58,34.12 135.45,34.08 135.30,34.07 135.17,34.08
熊野川|Kumano|2|135.90,34.20 135.80,34.05 135.80,33.93 135.88,33.85 135.95,33.76 136.01,33.73
由良川|Yura|2|135.60,35.28 135.42,35.28 135.27,35.30 135.13,35.30 135.15,35.40 135.28,35.52
円山川|Maruyama|1|134.82,35.28 134.80,35.40 134.82,35.52 134.82,35.65
加古川|Kako|2|135.05,35.15 134.98,35.02 134.95,34.90 134.87,34.80 134.80,34.74
揖保川|Ibo|1|134.55,35.20 134.55,35.02 134.55,34.88 134.57,34.77
千種川|Chikusa|1|134.38,35.12 134.35,34.95 134.38,34.82 134.39,34.74
吉井川|Yoshii|2|133.90,35.23 134.00,35.06 134.08,34.95 134.08,34.80 134.05,34.68 134.03,34.61
旭川|Asahi|2|133.68,35.22 133.75,35.07 133.80,34.92 133.88,34.80 133.94,34.68 133.96,34.60
高梁川|Takahashi|2|133.45,35.05 133.53,34.93 133.61,34.80 133.67,34.70 133.71,34.60 133.68,34.52
芦田川|Ashida|1|133.05,34.63 133.20,34.58 133.33,34.53 133.40,34.45
太田川|Ota|2|132.20,34.55 132.33,34.60 132.45,34.55 132.50,34.46 132.45,34.38
江の川|Gonokawa|3|132.55,34.62 132.72,34.68 132.85,34.80 132.75,34.90 132.60,34.92 132.55,35.02 132.38,35.00 132.25,35.01
千代川|Sendai (Inaba)|1|134.22,35.25 134.22,35.38 134.20,35.48 134.19,35.54
天神川|Tenjin|1|133.80,35.35 133.83,35.43 133.85,35.50
日野川|Hino|1|133.30,35.13 133.42,35.22 133.40,35.35 133.37,35.44
斐伊川|Hii|2|133.05,35.15 132.95,35.25 132.90,35.33 132.85,35.38 132.93,35.43
高津川|Takatsu|1|131.90,34.42 131.87,34.55 131.82,34.68
錦川|Nishiki|1|131.95,34.25 132.05,34.22 132.15,34.17 132.23,34.15
佐波川|Saba|1|131.70,34.25 131.62,34.12 131.55,34.03
吉野川|Yoshino|3|133.20,33.78 133.38,33.75 133.55,33.76 133.72,33.80 133.80,33.92 133.82,34.03 134.00,34.05 134.20,34.06 134.35,34.08 134.48,34.10 134.60,34.09
那賀川|Naka (Awa)|2|134.10,33.82 134.25,33.80 134.42,33.84 134.55,33.90 134.68,33.94
仁淀川|Niyodo|2|133.05,33.68 133.12,33.60 133.25,33.55 133.38,33.55 133.45,33.50 133.49,33.45
四万十川|Shimanto|3|133.10,33.42 133.08,33.28 132.95,33.22 132.78,33.22 132.72,33.12 132.82,33.03 132.93,32.98 132.98,32.93
肱川|Hiji|1|132.65,33.35 132.55,33.42 132.55,33.52 132.48,33.61
遠賀川|Onga|2|130.75,33.52 130.72,33.65 130.72,33.78 130.68,33.88
筑後川|Chikugo|3|131.10,33.15 131.05,33.25 130.95,33.32 130.80,33.35 130.62,33.36 130.50,33.33 130.42,33.25 130.36,33.15
山国川|Yamakuni|1|131.05,33.42 131.12,33.50 131.18,33.58 131.20,33.62
大分川|Oita|1|131.28,33.22 131.45,33.18 131.58,33.20 131.62,33.26
大野川|Ono|2|131.30,32.95 131.45,32.98 131.58,33.02 131.65,33.12 131.70,33.26
五ヶ瀬川|Gokase|2|131.20,32.70 131.32,32.70 131.45,32.63 131.58,32.60 131.70,32.57
耳川|Mimi|1|131.15,32.48 131.32,32.43 131.48,32.38 131.62,32.33
一ツ瀬川|Hitotsuse|1|131.15,32.25 131.30,32.15 131.42,32.10 131.51,32.05
大淀川|Oyodo|3|131.02,31.70 131.08,31.80 131.15,31.92 131.28,31.93 131.40,31.92 131.46,31.89
川内川|Sendai (Satsuma)|3|130.95,32.08 130.78,32.05 130.62,32.02 130.52,31.92 130.42,31.88 130.30,31.82 130.18,31.85
球磨川|Kuma|3|130.98,32.28 130.88,32.23 130.76,32.21 130.65,32.24 130.62,32.35 130.62,32.47 130.55,32.50
緑川|Midori|1|131.00,32.65 130.88,32.70 130.75,32.71 130.62,32.72
白川|Shira|1|131.08,32.85 130.95,32.88 130.80,32.86 130.70,32.80 130.60,32.77
菊池川|Kikuchi|1|130.88,33.00 130.78,32.98 130.68,33.00 130.55,32.93 130.55,32.86
大谷川|Daiya|1|139.468,36.692 139.515,36.698 139.55,36.728 139.585,36.768 139.625,36.773 139.665,36.760 139.72,36.735 139.77,36.720 139.82,36.713 139.852,36.700
`;
/* 街道: 名前|英名|格(1主要 2脇)|宿場をたどる経由地。~ の後は海の渡し */
const ROADS = `
東海道|Tokaido|1|139.77,35.68 139.74,35.62 139.70,35.53 139.63,35.46 139.52,35.40 139.40,35.33 139.31,35.31 139.16,35.25 139.03,35.20 138.92,35.12 138.80,35.11 138.68,35.15 138.52,35.07 138.38,34.97 138.26,34.87 138.18,34.83 138.09,34.80 137.98,34.77 137.85,34.72 137.72,34.71 137.56,34.69 137.39,34.77 137.30,34.83 137.16,34.95 137.00,35.02 136.91,35.12
東海道|Tokaido|1|136.69,35.06 136.62,34.97 136.55,34.88 136.45,34.85 136.35,34.86 136.17,34.96 136.02,35.02 135.92,35.01 135.86,35.00 135.77,35.01
七里の渡し|Shichiri ferry|9|136.91,35.12 136.82,35.05 136.69,35.06
中山道|Nakasendo|1|139.77,35.68 139.72,35.76 139.65,35.87 139.55,35.97 139.39,36.14 139.19,36.24 139.07,36.33 138.88,36.32 138.74,36.33 138.63,36.35 138.52,36.32 138.42,36.27 138.30,36.27 138.20,36.23 138.14,36.15 138.08,36.07 137.98,36.10 137.87,36.00 137.80,35.95 137.69,35.85 137.68,35.70 137.60,35.60 137.55,35.52 137.40,35.45 137.25,35.37 137.13,35.42 137.00,35.44 136.85,35.42 136.75,35.40 136.60,35.38 136.47,35.36 136.35,35.32 136.25,35.22 136.17,35.13 136.02,35.02
奥州街道|Oshu Kaido|1|139.77,35.69 139.80,35.80 139.78,35.95 139.70,36.10 139.70,36.19 139.76,36.33 139.88,36.55 140.01,36.70 140.05,36.87 140.15,37.02 140.21,37.13 140.37,37.29 140.38,37.40 140.43,37.58 140.47,37.75 140.55,37.90 140.62,38.00 140.83,38.10 140.88,38.26 140.95,38.45 140.96,38.58 141.05,38.75 141.12,38.93 141.13,39.14 141.12,39.29 141.12,39.40 141.17,39.55 141.15,39.70 141.20,39.95 141.28,40.22 141.26,40.38 141.17,40.55 141.14,40.72 141.10,40.87 140.95,40.90 140.75,40.83
日光街道|Nikko Kaido|2|139.88,36.55 139.75,36.66 139.65,36.74 139.60,36.75
甲州街道|Koshu Kaido|1|139.76,35.69 139.62,35.67 139.48,35.67 139.33,35.66 139.20,35.62 139.05,35.61 138.95,35.61 138.75,35.64 138.58,35.66 138.42,35.72 138.30,35.83 138.22,35.90 138.14,36.00 138.08,36.07
北国街道|Hokkoku Kaido|1|138.60,36.35 138.42,36.33 138.25,36.40 138.15,36.52 138.18,36.64 138.21,36.75 138.18,36.88 138.23,37.02 138.24,37.15
北陸道|Hokurikudo|1|136.10,35.13 136.27,35.38 136.20,35.52 136.13,35.63 136.18,35.78 136.17,35.90 136.22,36.06 136.25,36.17 136.31,36.30 136.45,36.40 136.57,36.50 136.66,36.56 136.78,36.66 136.92,36.70 137.05,36.73 137.21,36.69 137.33,36.76 137.40,36.82 137.55,36.95 137.75,37.01 137.87,37.04 138.05,37.13 138.24,37.16 138.45,37.30 138.56,37.37 138.70,37.52 138.82,37.65 138.92,37.75 139.02,37.88
出羽浜街道|Dewa Hama Kaido|2|139.02,37.90 139.32,37.95 139.45,38.10 139.48,38.22 139.55,38.42 139.70,38.65 139.83,38.73 139.85,38.91 139.90,39.10 140.05,39.38 140.08,39.55 140.11,39.72
羽州街道|Ushu Kaido|1|140.47,37.87 140.45,38.00 140.28,38.15 140.33,38.25 140.38,38.42 140.32,38.58 140.30,38.76 140.32,38.95 140.48,39.15 140.56,39.31 140.48,39.45 140.35,39.60 140.12,39.72 140.03,39.90 140.05,40.10 140.10,40.20 140.37,40.23 140.56,40.27 140.57,40.42 140.47,40.60 140.55,40.72 140.70,40.82
会津街道|Aizu Kaido|2|140.21,37.13 140.10,37.28 139.95,37.40 139.93,37.49 139.92,37.65 140.03,37.80 140.10,37.90
越後街道|Echigo Kaido|2|139.93,37.49 139.80,37.58 139.62,37.62 139.45,37.70 139.33,37.85 139.32,37.95
三国街道|Mikuni Kaido|1|139.00,36.32 139.00,36.45 138.93,36.57 138.88,36.70 138.80,36.80 138.77,36.92 138.88,37.05 138.95,37.22 138.83,37.33 138.80,37.45 138.76,37.55
水戸街道|Mito Kaido|2|139.80,35.75 139.90,35.80 140.00,35.90 140.12,35.95 140.20,36.08 140.30,36.20 140.45,36.35 140.53,36.54 140.72,36.80 140.88,37.03 141.00,37.25 141.00,37.48 140.96,37.64 140.92,37.80 140.88,38.00 140.87,38.10
佐倉街道|Sakura Kaido|2|139.80,35.70 139.98,35.69 140.12,35.70 140.22,35.72 140.32,35.78 140.48,35.88 140.62,35.95
房総往還|Boso Okan|2|140.00,35.69 140.11,35.60 140.05,35.48 139.95,35.38 139.87,35.25 139.84,35.13 139.86,35.00
伊勢街道|Ise Kaido|1|136.60,34.96 136.55,34.82 136.51,34.72 136.52,34.58 136.60,34.52 136.70,34.49 136.83,34.48
美濃路|Minoji|2|136.91,35.12 136.84,35.22 136.77,35.30 136.62,35.36 136.55,35.37
飛騨街道|Hida Kaido|2|136.90,35.44 137.05,35.48 137.17,35.63 137.24,35.80 137.25,35.95 137.25,36.14 137.22,36.30 137.22,36.50 137.21,36.69
伊那街道|Ina Kaido|2|137.39,34.77 137.55,34.90 137.62,35.05 137.72,35.25 137.78,35.40 137.83,35.51 137.92,35.68 137.95,35.83 137.97,35.98 137.96,36.10
千国街道|Chikuni Kaido|2|137.97,36.24 137.88,36.38 137.85,36.50 137.86,36.70 137.90,36.85 137.86,36.98 137.87,37.04
若狭街道|Wakasa Kaido|2|135.77,35.03 135.83,35.17 135.88,35.33 135.88,35.45 135.75,35.49
山陽道|San'yodo|1|135.75,35.00 135.68,34.90 135.55,34.82 135.42,34.78 135.28,34.73 135.18,34.69 135.00,34.65 134.85,34.76 134.69,34.83 134.55,34.83 134.38,34.83 134.28,34.80 134.10,34.72 133.93,34.66 133.75,34.67 133.60,34.63 133.47,34.59 133.38,34.54 133.25,34.52 133.18,34.42 133.02,34.42 132.90,34.44 132.74,34.43 132.60,34.40 132.46,34.40 132.33,34.35 132.20,34.18 132.05,34.10 131.88,34.05 131.70,34.03 131.57,34.06 131.42,34.08 131.30,34.03 131.15,34.05 131.00,33.97
山陰道|San'indo|1|135.73,34.99 135.58,35.02 135.42,35.06 135.22,35.08 135.15,35.22 135.02,35.32 134.85,35.35 134.78,35.40 134.62,35.42 134.42,35.55 134.23,35.50 134.05,35.51 133.85,35.48 133.65,35.50 133.45,35.45 133.33,35.43 133.20,35.42 133.06,35.46 132.90,35.38 132.75,35.35 132.62,35.23 132.50,35.17 132.35,35.08 132.22,35.00 132.08,34.90 131.95,34.77 131.83,34.68 131.62,34.62 131.40,34.42
石州街道|Sekishu Kaido|2|131.55,34.06 131.48,34.18 131.55,34.32 131.75,34.45 131.85,34.65
石見銀山街道|Iwami Ginzan Kaido|2|132.45,35.12 132.62,34.98 132.78,34.88 132.86,34.80 133.02,34.62 133.18,34.42
津山街道|Tsuyama Kaido|2|134.60,34.86 134.45,35.00 134.30,35.05 134.15,35.05 134.00,35.06 133.80,35.08 133.65,35.15 133.48,35.28 133.33,35.42
奈良街道|Nara Kaido|2|135.77,34.99 135.78,34.88 135.82,34.75 135.83,34.68 135.82,34.52 135.75,34.42 135.65,34.35 135.50,34.31 135.32,34.26 135.18,34.23
伊賀街道|Iga Kaido|2|135.84,34.69 135.98,34.72 136.12,34.77 136.30,34.78 136.45,34.73 136.51,34.72
紀州街道|Kishu Kaido|2|135.52,34.68 135.47,34.58 135.38,34.46 135.30,34.37 135.24,34.28 135.18,34.23
熊野古道|Kumano Kodo|2|135.18,34.22 135.18,34.08 135.17,33.95 135.28,33.83 135.38,33.73 135.52,33.78 135.70,33.83 135.85,33.77 135.98,33.72 136.08,33.90 136.20,34.07 136.32,34.22 136.45,34.38 136.60,34.48
讃岐街道|Sanuki Kaido|2|134.55,34.10 134.45,34.22 134.30,34.28 134.10,34.32 133.95,34.28 133.80,34.23 133.68,34.12 133.57,34.02 133.35,33.95 133.18,33.92 133.00,33.92 132.88,33.87 132.77,33.83
土佐街道|Tosa Kaido|2|133.57,34.01 133.65,33.85 133.65,33.72 133.60,33.59 133.45,33.53 133.28,33.40 133.13,33.22 133.02,33.05 132.94,32.99
伊予宇和島街道|Uwajima Kaido|2|132.77,33.83 132.70,33.68 132.55,33.51 132.52,33.37 132.56,33.23
阿波街道|Awa Kaido|2|134.52,34.10 134.35,34.08 134.10,34.06 133.90,34.03 133.80,34.00 133.60,34.02
長崎街道|Nagasaki Kaido|1|130.88,33.88 130.77,33.84 130.71,33.73 130.65,33.60 130.55,33.50 130.50,33.38 130.30,33.26 130.10,33.23 130.00,33.15 129.95,33.02 129.95,32.90 130.00,32.80 129.88,32.75
薩摩街道|Satsuma Kaido|1|130.53,33.48 130.51,33.32 130.47,33.18 130.50,33.05 130.55,32.98 130.68,32.90 130.71,32.80 130.68,32.65 130.60,32.50 130.45,32.32 130.40,32.20 130.35,32.09 130.25,31.98 130.30,31.82 130.35,31.70 130.45,31.62 130.55,31.60
唐津街道|Karatsu Kaido|2|130.80,33.88 130.60,33.80 130.47,33.70 130.40,33.59 130.20,33.55 129.97,33.45
日向街道|Hyuga Kaido|1|130.88,33.87 131.00,33.72 131.18,33.60 131.35,33.53 131.50,33.38 131.61,33.24 131.70,33.08 131.80,32.95 131.70,32.75 131.66,32.58 131.62,32.42 131.55,32.22 131.43,32.03 131.42,31.92 131.25,31.85 131.08,31.73 130.85,31.73 130.65,31.73 130.57,31.61
豊後街道|Bungo Kaido|2|130.72,32.81 130.87,32.90 131.05,32.95 131.20,32.97 131.38,32.98 131.52,33.10 131.61,33.23
`;

const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(q.url.includes('favicon') ? 204 : 404); return r.end(); } r.writeHead(200, { 'Content-Type': { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${server.address().port}/sengoku.html`);
await page.waitForFunction(() => typeof game !== 'undefined' && game.scene && game.scene.constructor.name === 'TitleScene', null, { timeout: 60000 });
const G = await page.evaluate(async () => {
  game.changeScene(new MapScene(buildGameState(1560, 'date', 'normal')));
  const im = ASSETS.img.map, w = MAP.world, k = im.naturalWidth / w.w, y0 = w.y + (w.h - im.naturalHeight / k) / 2, castles = {}, sites = [];
  DATA.provinces.forEach(q => { const a = provinceScreenPoint(q); castles[castleNameForProvince(q)] = [(a[0] - w.x) * k, (a[1] - y0) * k]; });
  // 建物の絵の中心と半径（川をよけさせる範囲）。城の絵は座標の左下(-5,+9)に描かれる
  const site = (n, x, y, r) => sites.push({ n, c: [(x - w.x) * k, (y - y0) * k], r: r * k });
  DATA.provinces.forEach(q => { const a = provinceScreenPoint(q); site(castleNameForProvince(q), a[0] - 5, a[1] + 9, 8.6); });
  RESOURCE_MARKERS.forEach(m => { const a = resourceMarkerPoint(m); if (!isMarkerDeleted(m.id)) site(m.nameJP, a[0], a[1], 5.6); });
  RELIGIOUS_FORCES.forEach(m => { const a = religiousForcePoint(m); if (!isMarkerDeleted(m.id)) site(m.nameJP, a[0], a[1] + 2, 5.6); });
  const f = new Image(); f.src = 'assets/sengoku/map/terrain-field.webp'; await f.decode();
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(f, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height).data; let s = ''; for (let i = 0; i < d.length; i += 4) s += String.fromCharCode(d[i]);
  const towns = Object.fromEntries(SengokuTowns.TOWNS.filter(t => t.kind === 'port').map(t => [t.id, [t.x, t.y]]));
  return { castles, sites, towns, W: c.width, H: c.height, sdf: btoa(s) };
});
await browser.close(); server.close();
const { W, H } = G, raw = Buffer.from(G.sdf, 'base64');
const sdf = (x, y) => { x = Math.max(0, Math.min(W - 1.01, x)); y = Math.max(0, Math.min(H - 1.01, y)); const i = x | 0, j = y | 0, u = x - i, v = y - j, a = (p, q) => (raw[q * W + p] - 128) / 8; return (a(i, j) * (1 - u) + a(i + 1, j) * u) * (1 - v) + (a(i, j + 1) * (1 - u) + a(i + 1, j + 1) * u) * v; };

/* 北前船の道すじ（西廻り航路）。松前から日本海を下り、下関を回って瀬戸内を大坂へ。寄港地は河村瑞賢が定めた
   小木・福浦・柴山・温泉津・下関・大坂を軸に、北前船の主な湊を順にたどる。戦国の世の話なので、画面の名は「上方への船路」とする。
   ほかに、堺から紀伊・伊勢・伊豆・房総を回って奥州へ向かう「東国への船路」と、九州の西と南を回る「西海の船路」。
   地図にある湊は、かならずどれかの船路の寄港地にする（検査: verify-sengoku-towns.mjs）。
   @x,y は地図の画素（絵地図が実際の経緯度とずれる所） */
const SEA = `
上方への船路|Sea road to Kamigata|松前@1384,36 十三湊140.33,41.03 鰺ヶ沢140.20,40.79 深浦139.90,40.66 能代湊139.98,40.22 土崎湊140.03,39.77 酒田湊139.81,38.94 新潟139.05,37.97 小木@1176,322 柏崎湊138.55,37.37 直江津湊138.24,37.18 輪島136.90,37.42 福浦136.68,37.09 金沢湊136.60,36.57 三国湊136.12,36.24 敦賀湊136.06,35.68 小浜135.73,35.52 柴山134.66,35.66 隠岐@492,404 美保関133.33,35.58 温泉津132.34,35.10 浜田132.05,34.92 萩131.39,34.46 博多130.40,33.60 平戸129.55,33.37 下関@262,585 上関@352,622 御手洗@418,606 鞆の浦133.38,34.38 兵庫津135.17,34.66 大坂135.43,34.66 堺135.47,34.58
東国への船路|Sea road to the East|堺135.47,34.58 田辺135.37,33.72 新宮135.99,33.72 大湊136.75,34.52 桑名136.70,35.07 津島湊136.74,35.09 清水湊138.51,35.01 土肥湊138.79,34.89 下田138.95,34.67 三崎湊139.61,35.13 神奈川湊139.63,35.47 品川湊139.75,35.61 木更津湊139.92,35.38 館山139.85,34.98 勝浦湊140.32,35.15 銚子140.87,35.73 那珂湊140.60,36.34 松島湊141.07,38.38 気仙沼湊141.57,38.90
西海の船路|Western sea road|平戸129.55,33.37 長崎129.87,32.74 山川湊130.65,31.27 油津131.40,31.58 府内131.65,33.25 下関@262,585
備後への船路|Sea road to Bingo|御手洗@418,606 尾道133.20,34.40
`;
const map = geoToPx, gates = Object.entries(G.castles).filter(([n]) => castleGeo[n]).map(([n, p]) => ({ g: castleGeo[n], p: [p[0] - 4.25 + FOOT[0] - (SHIFT[n] || [0])[0], p[1] + 7.66 + FOOT[1] - (SHIFT[n] || [0, 0])[1]] }));
const parse = t => t.trim().split('\n').map(l => { const [ja, en, k, pts] = l.split('|'); return { ja, en, k: +k, ll: pts.split(' ').map(q => q.split(',').map(Number)) }; });
const toLand = (p, need) => { let [x, y] = p; for (let i = 0; i < 60 && sdf(x, y) < need; i++) { const gx = sdf(x + 1.5, y) - sdf(x - 1.5, y), gy = sdf(x, y + 1.5) - sdf(x, y - 1.5), l = Math.hypot(gx, gy); if (l < .01) break; x += gx / l * .5; y += gy / l * .5; } return [x, y]; };
const spline = (P, step) => { const o = []; for (let i = 0; i < P.length - 1; i++) { const a = P[i - 1] || P[i], b = P[i], c = P[i + 1], d = P[i + 2] || c, n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)); for (let k = 0; k < n; k++) { const t = k / n, f = q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); o.push([f(0), f(1)]); } } o.push(P[P.length - 1]); return o; };
const h = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const wiggle = (P, amp, wl, seed) => { let L = 0; const N = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (h(i + seed) * (1 - u) + h(i + 1 + seed) * u) * 2 - 1; }; return P.map((p, i) => { if (!i || i === P.length - 1) return p; const a = P[i - 1], b = P[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; L += Math.hypot(p[0] - a[0], p[1] - a[1]); const k = (N(L / wl) + .5 * N(L / wl * 2.3 + 9)) * amp * Math.min(1, i / 4, (P.length - 1 - i) / 4); return [p[0] - dy / l * k, p[1] + dx / l * k]; }); };
const r1 = P => P.map(p => [+p[0].toFixed(1), +p[1].toFixed(1)]);
// 2点の間が海をまたいでいないか（点が陸でも、湾の向こう岸へ飛んでいることがある）
const crosses = (a, b, lim = 0) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2); for (let k = 1; k < n; k++) if (sdf(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) < lim) return true; return false; };
// 海を避けて陸だけを通る道すじ（格子の最短路。岸のきわは通りにくくする）
function landPath(a, b) {
  const m = 90, x0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - m)), y0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - m)), w = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0]) + m)) - x0 + 1, hh = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1]) + m)) - y0 + 1;
  const D = new Float64Array(w * hh).fill(1e9), F = new Int32Array(w * hh).fill(-1), id = p => (Math.round(p[1]) - y0) * w + Math.round(p[0]) - x0, s = id(a), t = id(b), B = [[s]]; D[s] = 0;
  for (let q = 0; q < B.length; q++) for (const i of B[q] || []) { // 距離ごとの桶
    if (Math.floor(D[i] * 2) !== q) continue; if (i === t) { const o = []; for (let j = t; j >= 0; j = F[j]) o.push([x0 + j % w, y0 + (j / w | 0)]); return o.reverse(); }
    const x = i % w, y = i / w | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= w || ny >= hh) continue; const j = ny * w + nx, d = sdf(x0 + nx, y0 + ny); if (d < .5 && j !== t) continue; const c = D[i] + Math.hypot(dx, dy) * (d < 2 ? 2.5 : d < 4 ? 1.4 : 1); if (c < D[j]) { D[j] = c; F[j] = i; const k = Math.floor(c * 2); (B[k] ||= []).push(j); } }
  } return null;
}
function keepLand(P, name) {
  const o = [P[0]]; let last = 0;
  for (let i = 1; i < P.length; i++) {
    if (sdf(...P[i]) < .4 && i < P.length - 1) continue; const a = P[last]; last = i;
    if (!crosses(a, P[i])) { o.push(P[i]); continue; }
    let q = landPath(a, P[i]); if (!q) { console.log('陸でつながらない', name, a.map(Math.round), P[i].map(Math.round)); o.push(P[i]); continue; }
    q = q.filter((p, k) => k % 3 === 0 || k === q.length - 1);
    for (let t = 0; t < 3; t++) q = q.map((p, k) => { if (!k || k === q.length - 1) return p; const s = [(q[k - 1][0] + p[0] * 2 + q[k + 1][0]) / 4, (q[k - 1][1] + p[1] * 2 + q[k + 1][1]) / 4]; return sdf(...s) > .8 && !crosses(q[k - 1], s, .2) && !crosses(s, q[k + 1], .2) ? s : p; });
    o.push(...q.slice(1));
  } return trim(o);
}
// 同じ所へ戻ってくる、ひげのような出っ張りを落とす
const trim = P => { for (let i = 0; i < P.length - 6; i++) for (let j = Math.min(P.length - 1, i + 60); j > i + 5; j--) { const d = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]); let L = 0; for (let k = i; k < j; k++) L += Math.hypot(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]); if (d < 3 && L > 9 && !crosses(P[i], P[j])) { P = [...P.slice(0, i + 1), ...P.slice(j)]; break; } } return P; };
const rivers = [], roads = []; let sd = 1;
for (const r of parse(RIVERS)) {
  let P = wiggle(spline(r.ll.map(q => map(q[0], q[1])), 1.6), 1.1, 5, sd += 37);
  // 途中で海に触れる点は陸へ寄せ、終わりは海（または合流先）まで延ばす
  const n = P.length, joins = /渡良瀬|鬼怒|大谷|犀川|魚野|足羽|笛吹|飛騨|桂川|木津/.test(r.ja);
  P = P.map((p, i) => i < n * .93 && sdf(...p) < .8 ? toLand(p, .8) : p);
  { const m = Math.floor(P.length * .9); P = [...keepLand(P.slice(0, m), r.ja), ...P.slice(m)]; const x = P.findIndex((p, i) => i && i >= P.length * .7 && crosses(P[i - 1], p, -.6)); if (x > 0) P = P.slice(0, x); }
  if (!joins) { let cut = P.findIndex((p, i) => i >= n * .8 && sdf(...p) < -.6); if (cut > 0) P = P.slice(0, cut + 1); else { // 一番近い海へ
      let [x, y] = P[P.length - 1]; const a = P[Math.max(0, P.length - 6)]; let dx = x - a[0], dy = y - a[1], l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; for (let i = 0; i < 260 && sdf(x, y) > -.6; i++) { const gx = sdf(x - 2, y) - sdf(x + 2, y), gy = sdf(x, y - 2) - sdf(x, y + 2), g = Math.hypot(gx, gy) || 1; dx = dx * .8 + gx / g * .2; dy = dy * .8 + gy / g * .2; const m = Math.hypot(dx, dy) || 1; x += dx / m * .8; y += dy / m * .8; P.push([x, y]); } } }
  if (!joins) { const a = P[P.length - 1], b = P[Math.max(0, P.length - 3)], l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; const q = [a[0] + (a[0] - b[0]) / l, a[1] + (a[1] - b[1]) / l]; if (sdf(...q) < 0) P.push(q); } // 海岸線の細かい入り組みのぶん、少しだけ沖まで（はみ出しは描画側が海を重ねて隠す）
  // e: 海の手前で止める点の数（海を重ねられない端末用）
  let e = P.length; while (e > 2 && sdf(...P[e - 1]) < .5 + r.k * .15) e--;
  rivers.push({ ja: r.ja.replace(/\(.*/, ''), en: r.en, w: r.k, e, joins, P });
}

/* 建物の絵の上を川が通らないよう、建物の脇を回す。
   川の通る側（東か西か）は、実際の経緯度で引いた線のまま。はっきりしないものだけ SIDE に書く */
const SIDE = { '彌彦神社|信濃川': [1, .4] }; // 弥彦は信濃川の西、海との間にある
const near = (q, P) => { let b = [1e9, q]; for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], dx = P[i][0] - ax, dy = P[i][1] - ay, t = Math.max(0, Math.min(1, ((q[0] - ax) * dx + (q[1] - ay) * dy) / (dx * dx + dy * dy || 1))), c = [ax + dx * t, ay + dy * t], d = Math.hypot(q[0] - c[0], q[1] - c[1]); if (d < b[0]) b = [d, c]; } return b; };
const resample = P => { const o = [P[0]]; for (let i = 1; i < P.length; i++) { const a = o[o.length - 1], d = Math.hypot(P[i][0] - a[0], P[i][1] - a[1]); if (d > 2.4) for (let k = 1, n = Math.ceil(d / 1.6); k < n; k++) o.push([a[0] + (P[i][0] - a[0]) * k / n, a[1] + (P[i][1] - a[1]) * k / n]); if (d > .7 || i === P.length - 1) o.push(P[i]); } return o; };
const links = []; // 合流・分流: 動かしたあとも本流につなぎ直す
rivers.forEach(r => [0, 1].forEach(end => { const q = r.P[end ? r.P.length - 1 : 0]; if (end && !r.joins) return; const b = rivers.filter(o => o !== r).map(o => [near(q, o.P)[0], o]).sort((a, b) => a[0] - b[0])[0]; if (b[0] < 6) links.push([r, end, b[1]]); }));
function avoid(r) {
  for (let pass = 0; pass < 14; pass++) {
    let hit = 0;
    for (const s of G.sites) {
      const R = s.r, inside = p => Math.hypot(p[0] - s.c[0], p[1] - s.c[1]) < R; let i = r.P.findIndex(inside); if (i < 0) continue;
      let j = i; for (let k = i; k < r.P.length; k++) if (inside(r.P[k])) j = k;
      const ang = p => Math.atan2(p[1] - s.c[1], p[0] - s.c[0]), out = p => { const a = ang(p); return [s.c[0] + Math.cos(a) * R * 1.03, s.c[1] + Math.sin(a) * R * 1.03]; }; hit++;
      if (i === 0 || j === r.P.length - 1) { r.P = r.P.map(p => inside(p) ? out(p) : p); continue; }
      const a = ang(r.P[i - 1]), b = ang(r.P[j + 1]), fix = SIDE[s.n + '|' + r.ja], want = fix ? Math.atan2(fix[1], fix[0]) : ang(near(s.c, r.P.slice(i - 1, j + 2))[1]), T = Math.PI * 2, cw = ((b - a) % T + T) % T, wv = ((want - a) % T + T) % T;
      let sweep = wv <= cw ? cw : cw - T;
      const arc = sw => { const n = Math.max(3, Math.ceil(Math.abs(sw) * R / 1.4)), o = []; for (let k = 0; k <= n; k++) { const q = a + sw * k / n; o.push([s.c[0] + Math.cos(q) * R * 1.03, s.c[1] + Math.sin(q) * R * 1.03]); } return o; };
      const wet = o => o.filter(p => sdf(...p) < 1).length, alt = sweep > 0 ? cw - T : cw; let o = arc(sweep); if (wet(o) > wet(arc(alt)) + 1 && !fix) o = arc(alt);
      r.P = resample([...r.P.slice(0, i), ...o, ...r.P.slice(j + 1)]);
    }
    // 角を丸める（建物の近くだけ）
    if (pass < 12) for (let q = 0; q < 2; q++) r.P = r.P.map((p, i) => i && i < r.P.length - 1 && G.sites.some(s => Math.hypot(p[0] - s.c[0], p[1] - s.c[1]) < s.r * 2.2) ? [(r.P[i - 1][0] + p[0] * 2 + r.P[i + 1][0]) / 4, (r.P[i - 1][1] + p[1] * 2 + r.P[i + 1][1]) / 4] : p);
    if (!hit) break;
  }
}
rivers.forEach(avoid);
for (const [r, end, o] of links) { const q = near(r.P[end ? r.P.length - 1 : 0], o.P)[1]; r.P = resample(end ? [...r.P, q] : [q, ...r.P]); avoid(r); const z = near(r.P[end ? r.P.length - 1 : 0], o.P)[1]; if (end) r.P.push(z); else r.P.unshift(z); }
const over = []; for (const s of G.sites) for (const r of rivers) { const d = near(s.c, r.P)[0]; if (d < s.r * .8) over.push(s.n + '×' + r.ja + ' ' + d.toFixed(1) + '/' + s.r.toFixed(1)); }
// 建物をよけた川が、浅瀬に沿って沖を長く流れないように河口で止める（富士川）
rivers.forEach(r => { if (r.joins) return; const m = r.P.findIndex((p, i) => i >= r.P.length * .7 && sdf(...p) < -.3); if (m > 0) r.P = r.P.slice(0, m + 5); });
rivers.forEach(r => { let e = r.P.length; if (!r.joins) while (e > 2 && sdf(...r.P[e - 1]) < .5 + r.w * .15) e--; r.e = e; r.p = r1(r.P); delete r.P; delete r.joins; });

for (const r of parse(ROADS)) {
  // 城下を通る街道は、その城の位置を必ず通す
  const via = q => { const c = gates.map(c => [Math.hypot((c.g[0] - q[0]) * .82, c.g[1] - q[1]), c.p]).sort((a, b) => a[0] - b[0])[0]; return c[0] < .045 ? c[1].slice() : map(q[0], q[1]); };
  const base = r.ll.map(via), ferry = r.k === 9;
  let P = ferry ? spline(base, 2) : wiggle(spline(base.map(p => toLand(p, 2)), 2), .5, 4, sd += 37).map(p => sdf(...p) < 1.6 ? toLand(p, 1.6) : p);
  if (!ferry) P = keepLand(P, r.ja);
  roads.push({ ja: r.ja, en: r.en, k: r.k, p: r1(P) });
}
/* 日本海の航路。湊から湊へ、岸から少し離れた海だけを通る道すじを探す（陸は決して通らない） */
function seaPath(a, b) {
  const D = new Float64Array(W * H).fill(1e9), F = new Int32Array(W * H).fill(-1), id = p => Math.round(p[1]) * W + Math.round(p[0]), s = id(a), t = id(b), B = [[s]]; D[s] = 0;
  for (let q = 0; q < B.length; q++) for (const i of B[q] || []) {
    if (Math.floor(D[i] * 2) !== q) continue; if (i === t) { const o = []; for (let j = t; j >= 0; j = F[j]) o.push([j % W, j / W | 0]); return o.reverse(); }
    const x = i % W, y = i / W | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if ((!dx && !dy) || nx < 6 || ny < 6 || nx >= W - 6 || ny >= H - 6) continue; const j = ny * W + nx, d = -sdf(nx, ny); if (d < .12 || sdf(x + dx / 2, y + dy / 2) > -.1) continue; /* 関門や来島のような狭い瀬戸も通す */ const c = D[i] + Math.hypot(dx, dy) * (d < .6 ? 5 : d < 3 ? 4 : d < 7 ? 2.2 : d < 12 ? 1.3 : 1); if (c < D[j]) { D[j] = c; F[j] = i; const k = Math.floor(c * 2); (B[k] ||= []).push(j); } }
  } return null;
}
/* 噴火の舞台になる実在の火の山（経度,緯度） */
const peaks = '岩木山140.30,40.66 鳥海山140.05,39.10 磐梯山140.07,37.60 那須岳139.96,37.12 浅間山138.52,36.41 焼岳137.59,36.23 白山136.77,36.16 富士山138.73,35.36 雲仙岳130.30,32.76 阿蘇山131.10,32.88 桜島130.66,31.59'.split(' ').map(q => { const m = q.match(/^(.+?)([\d.]+),([\d.]+)$/); return { ja: m[1], p: r1([toLand(map(+m[2], +m[3]), 3)])[0] }; });
/* 名高い山（絵は scripts/bake-sengoku-peaks.py、描くのは assets/js/sengoku-peaks.js）。id|名|英名|経度,緯度|高さm|地図での幅(0=高さから決める)|煙(1)
   城や社寺の絵と重なる所は、近くの空いた所へ少しずらす */
const MOUNTS = `iwaki|岩木山|Mt. Iwaki|140.30,40.66|1625|0|0
hakkoda|八甲田山|Mt. Hakkoda|140.88,40.66|1585|0|0
iwate|岩手山|Mt. Iwate|141.00,39.85|2038|0|0
chokai|鳥海山|Mt. Chokai|140.05,39.10|2236|0|0
gassan|月山|Mt. Gassan|140.03,38.55|1984|0|0
zao|蔵王山|Mt. Zao|140.44,38.14|1841|29|0
bandai|磐梯山|Mt. Bandai|140.07,37.60|1816|0|0
nasu|那須岳|Mt. Nasu|139.96,37.12|1915|0|1
nantai|男体山|Mt. Nantai|139.49,36.76|2486|0|0
tsukuba|筑波山|Mt. Tsukuba|140.10,36.22|877|0|0
akagi|赤城山|Mt. Akagi|139.19,36.56|1828|0|0
asama|浅間山|Mt. Asama|138.52,36.41|2568|0|1
myoko|妙高山|Mt. Myoko|138.11,36.89|2454|0|0
tateyama|立山|Mt. Tateyama|137.62,36.58|3015|0|0
hotaka|穂高岳|Mt. Hotaka|137.65,36.29|3190|0|0
ontake|御嶽山|Mt. Ontake|137.48,35.89|3067|0|0
hakusan|白山|Mt. Hakusan|136.77,36.16|2702|0|0
yatsugatake|八ヶ岳|Mt. Yatsugatake|138.37,35.97|2899|0|0
fuji|富士山|Mt. Fuji|138.73,35.36|3776|0|0
ibuki|伊吹山|Mt. Ibuki|136.41,35.42|1377|0|0
daisen|大山|Mt. Daisen|133.54,35.37|1729|0|0
ishizuchi|石鎚山|Mt. Ishizuchi|133.12,33.77|1982|0|0
tsurugi|剣山|Mt. Tsurugi|134.09,33.85|1955|0|0
aso|阿蘇山|Mt. Aso|131.10,32.88|1592|40|1
unzen|雲仙岳|Mt. Unzen|130.30,32.76|1483|0|0
kirishima|霧島山|Mt. Kirishima|130.86,31.93|1700|27|0
sakurajima|桜島|Sakurajima|130.66,31.59|1117|0|1
kaimon|開聞岳|Mt. Kaimon|130.53,31.18|924|0|0`;
const mounts = MOUNTS.split('\n').map(l => { const [id, ja, en, ll, h, w0, hot] = l.split('|'), [lon, lat] = ll.split(',').map(Number), w = +w0 || +(17 + 29 * Math.pow(h / 3776, 1.6)).toFixed(1); return { id, ja, en, h: +h, w, hot: +hot, at: map(lon, lat) }; }).sort((a, b) => b.w - a.w), put = [];
for (const m of mounts) { let b = null; for (let y = -16; y <= 16; y++) for (let x = -16; x <= 16; x++) { const X = m.at[0] + x, Y = m.at[1] + y, d = Math.hypot(x, y); if (d > 16 || sdf(X, Y) < Math.min(6, m.w * .22)) continue; let c = d * .35;
    for (const s of G.sites) { const u = Math.hypot((s.c[0] - X) / (m.w * .36 + 5), (s.c[1] - Y) / ((m.w * .22 + 7) / 1.5)); if (u < 1) c += (1 - u) * 26; }
    for (const q of put) { const u = Math.hypot((q.p[0] - X) / ((q.w + m.w) * .40), (q.p[1] - Y) / ((q.w + m.w) * .20)); if (u < 1) c += (1 - u) * 30; }
    for (const r of rivers) { const e = near([X, Y], r.p)[0]; if (e < m.w * .2) c += (1 - e / (m.w * .2)) * 6; }
    if (!b || c < b.c) b = { c, X, Y, d }; }
  if (!b) throw new Error('山の置き場所が無い: ' + m.ja); m.p = [+b.X.toFixed(1), +b.Y.toFixed(1)]; m.cost = b.c; m.moved = b.d; put.push(m); }
console.log('名山', mounts.map(m => `${m.ja}${m.p} 幅${m.w} ずれ${m.moved.toFixed(0)} 重なり${m.cost.toFixed(1)}`).join(' / ')); mounts.forEach(m => { delete m.at; delete m.cost; delete m.moved; }); for (const q of peaks) { const m = mounts.find(v => v.ja === q.ja); if (m) q.p = [m.p[0], +(m.p[1] - m.w * .07).toFixed(1)]; } // 噴火の煙は絵の山頂から
const toSea = (p, deep = -1.2) => { let b = null, z = 1e9; for (let y = -30; y <= 30; y++) for (let x = -30; x <= 30; x++) { const q = [Math.round(p[0]) + x, Math.round(p[1]) + y], d = Math.hypot(x, y); if (d < z && q[0] > 6 && q[1] > 6 && q[0] < W - 6 && q[1] < H - 6 && sdf(...q) < deep) { z = d; b = q; } } if (deep < -.5 && z > 8) return toSea(p, -.3) || b; /* 尾道のような狭い瀬戸の湊 */ return b; };
/* 港町のある湊は、町の絵の目の前の海へ船を着ける（町の場所は SengokuTowns.TOWNS。動かしたら焼き直す） */
const PORT_TOWN = { 博多: 'hakata', 平戸: 'hirado', 十三湊: 'tosa', 新潟: 'niigata', 直江津湊: 'naoetsu', 三国湊: 'mikuni', 敦賀湊: 'tsuruga', 小浜: 'obama', 美保関: 'mihonoseki', 鞆の浦: 'tomo', 兵庫津: 'hyogo', 尾道: 'onomichi', 堺: 'sakai', 大湊: 'ominato', 桑名: 'kuwana', 那珂湊: 'nakaminato', 銚子: 'choshi', 館山: 'tateyama', 品川湊: 'shinagawa', 下田: 'shimoda', 津島湊: 'tsushima', 新宮: 'shingu', 大坂: 'osaka', 下関: 'shimonoseki', 長崎: 'nagasaki', 油津: 'aburatsu' };
const sea = SEA.trim().split('\n').map(l => { const [ja, en, ps] = l.split('|'), ports = ps.split(' ').map(q => { const m = q.match(/^(.+?)(@?)([\d.]+),([\d.]+)$/), town = G.towns[PORT_TOWN[m[1]]], site = town ? { c: town } : G.sites.find(s => s.n === m[1]); if (PORT_TOWN[m[1]] && !town) throw new Error('港町が無い: ' + m[1]); const at = toSea(site ? site.c : m[2] ? [+m[3], +m[4]] : map(+m[3], +m[4])); if (!at) throw new Error('湊が海に面していない: ' + m[1]); return { n: m[1], at, known: !!site }; });
  let P = [ports[0].at]; const idx = [0], bad = [];
  for (let i = 1; i < ports.length; i++) { let q = seaPath(ports[i - 1].at, ports[i].at); if (!q) throw new Error('海でつながらない: ' + ports[i].n); q = q.filter((p, k) => k % 3 === 0 || k === q.length - 1);
    for (let t = 0; t < 14; t++) q = q.map((p, k) => { if (!k || k === q.length - 1) return p; const s = [(q[k - 1][0] + p[0] * 2 + q[k + 1][0]) / 4, (q[k - 1][1] + p[1] * 2 + q[k + 1][1]) / 4]; return sdf(...s) < -.8 ? s : p; });
    const L = q.reduce((n, p, k) => k ? n + Math.hypot(p[0] - q[k - 1][0], p[1] - q[k - 1][1]) : 0, 0), D0 = Math.hypot(ports[i].at[0] - ports[i - 1].at[0], ports[i].at[1] - ports[i - 1].at[1]); console.log('  ', ports[i - 1].n, '→', ports[i].n, Math.round(L), (L / D0).toFixed(2)); if (L > D0 * 2.4 + 12) bad.push(ports[i - 1].n + '→' + ports[i].n);
    P.push(...q.slice(1)); idx.push(P.length - 1); }
  if (bad.length) throw new Error('遠回りしている: ' + bad.join(' '));
  const wet = P.filter((p, i) => i && (() => { for (let k = 0; k <= 8; k++) if (sdf(P[i - 1][0] + (p[0] - P[i - 1][0]) * k / 8, P[i - 1][1] + (p[1] - P[i - 1][1]) * k / 8) > 0) return true; return false; })()).length;
  console.log('航路', ja, P.length + '点', '陸に触れる区間', wet, '湊', ports.map(p => p.n + (p.known ? '*' : '') + p.at).join(' ')); if (wet) throw new Error('航路が陸を通っている');
  return { ja, en, p: r1(P), ports: ports.map((p, i) => [p.n, idx[i], p.known ? 1 : 0]) }; });
const only = (process.argv.find(v => v.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
if (only.length) { // 名指しした川と船路だけ新しい線にする
  const win = {}; new Function('window', fs.readFileSync(path.join(ROOT, 'assets/js/sengoku-map-network.js'), 'utf8'))(win); const old = win.SENGOKU_NETWORK, none = only.filter(n => !rivers.concat(sea).some(r => r.ja === n)); if (none.length) throw new Error('そんな川・船路は無い: ' + none);
  const next = [...old.rivers.map(r => only.includes(r.ja) ? rivers.find(v => v.ja === r.ja) : r), ...rivers.filter(r => only.includes(r.ja) && !old.rivers.some(v => v.ja === r.ja))];
  rivers.splice(0, rivers.length, ...next); roads.splice(0, roads.length, ...old.roads); sea.splice(0, sea.length, ...sea.map(l => only.includes(l.ja) ? l : old.sea.find(v => v.ja === l.ja) || l)); peaks.splice(0, peaks.length, ...old.peaks); mounts.splice(0, mounts.length, ...old.mounts);
}
fs.writeFileSync(path.join(ROOT, 'assets/js/sengoku-map-network.js'), `/* 自動生成: node scripts/bake-sengoku-network.mjs（手で直さない。川・街道の経由地は生成スクリプトが正本）
   p は元の地図絵（${W}×${H}）の画素座標。 川 w=太さ / 街道 k=1主要 2脇街道 9海の渡し
   sea=海の航路（ports: 湊の名, 点の番号, 1=地図に拠点がある） */
window.SENGOKU_NETWORK=${JSON.stringify({ w: W, h: H, rivers, roads, sea, peaks, mounts })};\n`);
const wetRoad = roads.filter(r => r.k !== 9).map(r => [r.ja, r.p.filter(p => sdf(...p) < 0).length]).filter(x => x[1]);
const hop = [...roads.filter(r => r.k !== 9), ...rivers].map(r => [r.ja, r.p.slice(1, r.k ? undefined : -6).filter((p, i) => crosses(r.p[i], p, -.3)).length]).filter(x => x[1]);
const dry = rivers.filter(r => !/渡良瀬|鬼怒|大谷|犀|魚野|足羽|笛吹|飛騨|桂|木津/.test(r.ja) && sdf(...r.p[r.p.length - 1]) > .3).map(r => r.ja);
console.log('海をまたぐ線', JSON.stringify(hop)); console.log('川', rivers.length, '街道', roads.length, (fs.statSync(path.join(ROOT, 'assets/js/sengoku-map-network.js')).size / 1024 | 0) + 'KB', '| 海へ出た街道', JSON.stringify(wetRoad), '| 海に届かない川', dry.join(' '), '| 建物に重なる川', over.join('、') || 'なし');

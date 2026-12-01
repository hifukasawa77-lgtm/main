---
title: "<dialog>を開いたら、position:fixedのボタンが押せなくなった"
slug: dialog-toplayer-position-fixed
kind: free
price: 0
topic_id: t012
hashtags: [HTML, CSS, フロントエンド, 個人開発]
status: ready
published_at: null
note_url: null
---

ブラウザの標準機能である `<dialog>` の `showModal()` を使うと、**z-indexをどれだけ高くしても
押せないボタンが生まれる**ことがあります。例外もエラーも出ません。開発中に動作確認しても、
手順によっては一度も再現しないまま公開してしまうこともあります。

この記事では、幕末シミュレーション（`bakumatsu.html`）で実際に起きた「スマホ向けの
全画面切替ボタンが、起動直後だけ押せない」という不具合の正体と対処を、実装コードを
示しながら説明します。

## この記事で分かること

- `<dialog>` の `showModal()` が内部で行っている、CSSのz-indexとは別の仕組み
- `position:fixed` の要素がどのようにして押せなくなるのか
- 再現条件が狭く、気づきにくい理由
- CSSを一切変えずに直す、要素を複製するという対処法

## 先に結論

- **`<dialog>` を `showModal()` で開くと、ブラウザはその要素と `::backdrop` 疑似要素を
  「トップレイヤー」という特別な層へ昇格させる。** これはCSSの `z-index` とは別の仕組みで、
  通常のフロー内にある要素は `z-index` をどれだけ高くしてもトップレイヤーより手前には来ない
- **`position:fixed` の要素は、通常のフローに属している。** そのため `<dialog>` が開いている間は、
  画面に固定表示されているはずのボタンが、ダイアログの裏に完全に隠れて押せなくなる
- **対処は、同じ要素を `<dialog>` の子要素としてもう1つ複製すること。** 複製したボタンはダイアログの
  中、つまりトップレイヤーの中にあるので、ダイアログが開いている間だけ正しく押せる

実装は `bakumatsu.html` にそのまま残っています。

```html
<!-- 通常時用（body直下） -->
<button id="fsToggle" class="fs-toggle" type="button" aria-label="全画面 / Fullscreen">⛶</button>
...
<dialog id="start-dialog" class="start-dialog">
  <!-- dialog表示中用（同じCSSクラスを複製） -->
  <button id="fsToggleDialog" class="fs-toggle" type="button" aria-label="全画面 / Fullscreen">⛶</button>
  ...
</dialog>
```

JS側は、idではなくクラスで両方のボタンをまとめて拾います。

```js
var toggles = document.querySelectorAll('.fs-toggle');
...
toggles.forEach(function(t){
  t.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); toggleFS(); });
});
```

これだけで、ダイアログが開いていても閉じていても、画面右上に見えている「⛶」ボタンが
正しく反応するようになります。2つのボタンは `aria-label="全画面 / Fullscreen"` という
同じラベルを持ち、見た目も挙動も完全に同じものです。利用者からは「1つのボタンがずっと
効いている」ようにしか見えず、裏側でDOM上の要素が切り替わっていることには気づきません。

## なぜ z-index を上げても直らないのか

CSSの `.fs-toggle` には `position:fixed` と `z-index:100` が指定されています。

```css
.fs-toggle { position:fixed; z-index:100; top:10px; right:10px; width:36px; height:36px; ... }
```

`z-index:100` という値だけを見ると、相当高い値に見えます。ところが `<dialog>` の
`::backdrop`（ダイアログの背後に自動で生成される半透明の層）には、CSS側でz-indexを
指定していません。

```css
.start-dialog::backdrop,.command-dialog::backdrop { background:rgba(2,6,6,.82); backdrop-filter:blur(4px); }
```

z-indexを指定していないのに、なぜこの `::backdrop` が `z-index:100` の要素より手前に
表示されるのか。これがこの不具合の核心です。`showModal()` で開かれた `<dialog>` は、
ブラウザによって通常のレンダリングツリーから「トップレイヤー」という特別な層へ
昇格されます。トップレイヤーは、ページ内のどんなz-indexよりも常に手前に描画される
別格の層で、`::backdrop` もこの層に乗ります。`position:fixed` の要素は、どれだけ
z-indexを上げても、通常のフロー内にとどまる限りこの層には勝てません。

## 再現条件が狭く、気づきにくい

この不具合は、`<dialog>` が開いている**間だけ**再現します。幕末シミュレーションでは、
起動直後にシナリオ・勢力選択のウィザードとして `start-dialog` が開く作りになっていて、
その選択を終えてダイアログが閉じてしまえば、元の `#fsToggle` ボタンは問題なく押せる
ようになります。

そのため、「ゲームを始めてから全画面ボタンを押す」という動作確認の手順では一度も
再現しません。全画面への切り替えを試すタイミングが「ダイアログが開いている間」だけに
絞られたときにしか現れないため、見落としやすい不具合です。

## 「あと少し」直しそうで直らない方法

この不具合に最初に当たったとき、思いつきやすい対処がいくつかありますが、
トップレイヤーの仕組み上、どれも効きません。

- **`z-index` をさらに上げる**: `.fs-toggle` はすでに `z-index:100` です。
  仮に `99999` にしても、トップレイヤーはCSSのz-index階層そのものの外側にあるため、
  通常のフロー内にある限り意味がありません
- **ボタンをDOMの後ろに移動する**: 通常の要素はDOM順ではなく、スタッキングコンテキストの
  重なり順で描画されます。`<dialog>` と `::backdrop` がトップレイヤーに乗っている以上、
  DOM上でどこに置いても結果は変わりません
- **`<dialog>` 自体に低い `z-index` を指定する**: トップレイヤーに昇格した要素には
  通常のz-indexが適用されないため、これも効きません

効くのは、ボタン自体をトップレイヤーの中、つまり `<dialog>` の子要素として
存在させることだけです。

## 併せて見つかった表示崩れ

同じ不具合の調査中に、もう一つの崩れが見つかっています。スマホ向けには、
全画面表示を促すタップ誘導のオーバーレイ（`fsGate`）があります。

```css
.fs-gate { display:none; position:fixed; inset:0; z-index:90; place-items:center; padding:20px; background:rgba(2,6,6,.91); }
```

```js
if (startDialog && gate){
  var syncGateVisibility = function(){ gate.style.visibility = startDialog.open ? 'hidden' : ''; };
  new MutationObserver(syncGateVisibility).observe(startDialog, {attributes:true, attributeFilter:['open']});
  syncGateVisibility();
}
```

この `fsGate` も `position:fixed` の要素なので、理屈は全画面ボタンと同じです。
ダイアログが開いている間は本来見せたくないため、`MutationObserver` で `<dialog>` の
`open` 属性を監視し、ダイアログが開いていれば `visibility:hidden` にして隠す対処が
入っています。これを入れないと、半透明の `::backdrop` を通してオーバーレイの文字が
透けて見える、という表示崩れになります。

## このサイトの他のゲームでは起きない

このサイトには将棋・三国志・戦国などをテーマにした複数のシミュレーション／戦略ゲームが
ありますが、`sengoku.html`・`sanguo.html`・`taihei.html`・`genpei.html` のいずれにも
ネイティブの `<dialog>` 要素は使われておらず、独自のdiv要素で作ったモーダルで実装されて
います。トップレイヤーへの昇格はブラウザの `<dialog>` 固有の仕様なので、自作のdiv製
モーダル（`position:fixed` と高い `z-index` で前面に出す従来型の実装）では、この種の
不具合そのものが発生しません。`<dialog>` の `showModal()` と、画面に常駐する
`position:fixed` のUI（全画面ボタン・ヘルプボタンなど）を併用するときに限って
注意が必要になります。

## まとめ

- `<dialog>` の `showModal()` は、要素と `::backdrop` を CSS の `z-index` とは別の
  「トップレイヤー」へ昇格させる
- `position:fixed` の要素は通常のフローに属するため、トップレイヤーの前には出られない
- 直すときは、同じ要素をダイアログの子要素として複製し、クラスでまとめてイベントを配線する
- 再現条件がダイアログの開いている間だけに絞られるため、通常の動作確認の手順では
  気づきにくい

実装（`bakumatsu.html` / `bakumatsu.css`）は公開リポジトリにそのまま置いてあります。

- [hide_0001 ポートフォリオ](https://hifukasawa77-lgtm.github.io/main/)

`<dialog>` やトップレイヤーの仕様で同じようなハマりどころを踏んだ経験があれば、
コメントで教えてください。

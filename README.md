# Biomech Sketch

## ブラウザーで開く（ChatGPTサインイン不要）

**[Biomech Sketchを開く](https://keizoliberalartslab.github.io/E001_BiomechSketch/)**

配布用URL： https://keizoliberalartslab.github.io/E001_BiomechSketch/

Windows・Macのブラウザーから直接利用できます。アプリのダウンロードやChatGPTへのサインインは不要です。

## 学生向けダウンロード（ChatGPTサインイン不要）

**[スタンドアロン版をダウンロード（ZIP）](https://github.com/KeizoLiberalArtsLab/E001_BiomechSketch/releases/latest/download/BiomechSketch_Standalone.zip)**

学生への配布用URL（コピー用）：

```text
https://github.com/KeizoLiberalArtsLab/E001_BiomechSketch/releases/latest/download/BiomechSketch_Standalone.zip
```

学生には上のリンクをそのまま渡してください。ZIPを「すべて展開」し、`Biomech_Sketch_Standalone.html` をMicrosoft EdgeまたはGoogle Chromeで開きます。インストール・ChatGPTアカウントは不要です。必要なライブラリ・使い方・ライセンスを同梱しています。

バイオメカニクスの課題PDFに作図・記入し、提出用PDFを保存する学生向けWebアプリです。

## スタンドアロン版（ChatGPTログイン不要）

配布用WebサイトでChatGPTへのサインインが求められる場合も、スタンドアロン版はサインイン不要で利用できます。Windowsでは、ZIPを「すべて展開」してからHTMLファイルを右クリックし、「プログラムから開く」でMicrosoft EdgeまたはGoogle Chromeを選択してください。WebサイトのURLではなく、ダウンロードしたHTMLファイルを開きます。

`standalone/Biomech_Sketch_Standalone.html` をChromeまたはEdgeで直接開いてください。Windows・Mac共通で、インストールやローカルサーバー、インターネット接続は不要です。PDF表示・編集・保存に必要なライブラリとPDF資産をHTML内に埋め込んでいます。PDFと編集内容は端末内で処理します。

スマートフォンではPDF表示領域の2本指ピンチ、パソコンではトラックパッドのピンチで表示倍率を20〜300%に変更できます。PDFと書き込みだけを拡大・縮小し、描画メニューのサイズは固定します。保存するPDFの用紙サイズは変わりません。実機でのピンチ操作は未確認です。

編集を続ける場合は編集データを保存し、次回読み込んでください。提出には「提出用PDFを保存」を使います。

再生成：`python3 scripts/build_standalone.py . standalone`

検証：単体HTML内のJavaScript構文と外部HTML資産がないことを確認済みです。この作成環境ではfile://のブラウザー操作が制限されているため、直接起動の実動作とWindows実機の動作は未確認です。ライブラリのライセンスは `dist/vendor/` 内を参照してください。

## 配布用URL

[https://biomech-sketch.earlyjewel8.chatgpt.site/](https://biomech-sketch.earlyjewel8.chatgpt.site/)

新規サイトは非公開です。学生へ配布する前に、公開範囲と実際の利用端末での動作を確認してください。

## 機能

- 既存の課題PDFを開く（50 MB・50ページまで）
- 力の直線矢印、時計回り／反時計回りのモーメント矢印
- 自由描画・グラフの曲線、直線、寸法線（両端バー付き）、丸、四角
- 用紙上に直接入力する日本語・複数行の文字、文字サイズ・折り返し幅の調整
- 色・線の太さ・破線、選択・移動・複製・削除、四隅のハンドルによる拡大縮小、上の丸いハンドルによる回転（Shiftで15度刻み）、直線／矢印の端点移動
- 元に戻す・やり直す、拡大縮小、ページ切り替え
- 全ページの書き込みを重ねた提出用PDFの保存
- 元PDFと図形情報を含む編集データ（.biomech.json）の保存・再読込

学生は保存したPDFを開いて内容を確認し、授業で指定されたオンライン提出先へ送ります。本アプリは提出先への送信や採点は行いません。

## データと保存

PDFと編集データはブラウザ内で処理します。アップロード用API、外部フォント配信、解析サービスは使用しません。元のPDFは変更しません。

自動保存は行いません。再編集する場合は「編集データを保存」を使ってください。通常の提出用PDFを開き直した場合、以前の書き込みは背景の一部として扱われます。

出力PDFでは元のページ内容を保持し、書き込みを透明PNG（PDF上の1ptにつき2.5ピクセル）として重ねます。日本語を含めた見た目を保持するため、追加した文字は検索・コピー可能なPDFテキストにはなりません。

## 起動

```sh
python3 -m http.server 8766 --directory dist
```

http://localhost:8766/ を開きます。このdist版はHTTPサーバーが必要です。直接起動には上記のスタンドアロン版を使ってください。

## 検証

- 提供された7つの横向きA4課題PDF：目視確認およびPDFライブラリでの読込・再保存・再読込。
- ブラウザ：実際の課題PDFで矢印、モーメント、日本語入力、PDF保存、取り消し／やり直し、編集データの保存・復元を確認。
- 保存されたPDFを別のPDFレンダラーで描画し、元の図と日本語・矢印の位置を確認。
- 4ページの合成PDFで0/90/180/270度回転およびCropBox付きページの書き出しを確認。
- 数式検証：`node test/geometry.mjs`
- 拡大縮小の検証：`node test/resize.mjs`
- 回転・回転後の端点編集の検証：`node test/rotation.mjs`

Windows実機・すべてのブラウザ／ペン端末での確認は未完了です。パスワード付き・署名付きPDFや特殊なフォームの維持は保証しません。

## 依存ライブラリ

- PDF.js (pdfjs-dist 5.4.624): `dist/vendor/pdfjs-dist/LICENSE`
- pdf-lib 1.17.1: `dist/vendor/pdf-lib/LICENSE.md`

ライブラリは同梱しています。課題PDF、作図例、学生の入力データはサイトのソースに含めません。

## 文字の直接入力

文字ツールで用紙をクリックして直接入力します。Enterで改行、外側のクリックまたはCtrl/⌘ Enterで確定、Escでキャンセルします。既存の文字をダブルクリックすると同じ場所で再編集できます。回転した文字も編集できます。

## 寸法線と描画後の操作

「寸法線（長さ）」は両端にバーが付いた線です。端点で長さや方向を調整できます。ショートカットはDです。

図形を1つ描くと「選択・移動」に戻ります。四隅の四角で縦横比を保って拡大縮小、上の丸で回転できます。Shiftを押しながら回転すると15度刻みになります。

スマホのPDFスクロール：「選択・移動」で書き込みのない場所を1本指でドラッグします。2本指のドラッグはどの描画ツールでも表示を移動し、ピンチは表示倍率を変更します。メニューのサイズは固定です。

「説明を隠す／説明を表示」でツール名の表示を切り替えられます。スマホのアイコン表示では設定を折りたたみ、「描画設定」から開けます。表示設定はブラウザーに保存されます。

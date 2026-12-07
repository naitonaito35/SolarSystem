# SolarSystem

太陽から海王星まで、スクロールで飛んでいく3DのWebサイト。

赤く光る回路模様のモノリスが並ぶ回廊を進みながら、各章で惑星が現れます。

| 章 | 内容 |
| --- | --- |
| Hero | ボクセルでできた太陽。スクロールすると弾けて飛び散る |
| 01 ROCKY WORLDS | 水星・金星・地球・火星と、それをつなぐ光の粒子 |
| 02 THE BELT | ボクセルの小惑星と岩石が漂う小惑星帯 |
| 03 GAS GIANTS | 木星（大赤斑・衛星）と土星（環） |
| 04 THE EDGE | 世界が赤から青に変わり、海王星で終わる |

## 技術

- [Three.js](https://threejs.org/) r170（CDNからES Modulesで読み込み、ビルド不要）
- UnrealBloomPass によるグロー
- テクスチャはすべて Canvas で生成しているため、画像ファイルは不要

## ローカルで見る

ES Modules を使うため、ファイルを直接開くのではなくローカルサーバー経由で開いてください。

```bash
python3 -m http.server 8000
# → http://localhost:8000
```

## 公開（GitHub Pages）

Settings → Pages → Branch: `main` / `(root)` を選ぶと、
`https://naitonaito35.github.io/SolarSystem/` で公開されます。

## ファイル構成

```
index.html   画面構成・テキスト
style.css    UI（ナビ、章テキスト、ローダー）
main.js      3Dシーン・カメラ移動・スクロール連動
```

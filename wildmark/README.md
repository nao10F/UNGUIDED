# WILDMARK（ワイルドマーク）

PC の Chrome または Edge で [index.html](index.html) を開き、「狩りを始める」を押してください。WebGL 2 とマウスを使用します。ビルド、サーバー、インターネット接続は不要です。

## 遊び方

制限時間内に、仕留めた数とポイントの**両方**が目標に達するとクリアです。最初は「朝霧の湖畔」から始まり、クリアするたびに次のステージが解放されます。タイトル画面の左右の矢印でステージを選べます。

| ステージ | 時間 | 目標数 | 必要ポイント | 同時出現枠 |
| --- | ---: | ---: | ---: | --- |
| 01 朝霧の湖畔 | 75 秒 | 3 | 350 | カモ 1、イノシシ 1 |
| 02 風渡る峠 | 70 秒 | 5 | 600 | カモ 2、イノシシ 1 |
| 03 夕映えの岬 | 65 秒 | 7 | 900 | カモ 1、イノシシ 2 |

| 動物 | HP | ダメージ倍率 | 基本点 | ワンショット加点 | 負傷後の逃走 |
| --- | ---: | --- | ---: | ---: | ---: |
| カモ | 2 | 全部位 100% | +100 | +25 | −50 |
| イノシシ | 100 | 頭・胴体 100%、脚・尾 50% | +150 | +50 | −100 |

- カモは近くを速く飛びます。イノシシは奥の草地を斜めに走り、警戒すると約 1.25 秒停止して周囲を見回します。負傷すると向きを変えて加速し、残りの滞在時間が 56% に短縮されます。この短縮は個体ごとに一度だけです。
- ライフルのゲーム内弾速は 108、基本ダメージは 100 です。ショットガンの点線の円は散弾の広がりの目安です。当たった粒ごとに飛んだ距離と部位に応じたダメージを加算します。命中率は発射単位で集計します。
- どちらの武器も最初から使えます。切り替えても装填の残り時間は武器ごとに保持され、飛翔中の弾はそのまま進みます。
- 最初にダメージを与えた一発で仕留めると「ONE SHOT」が表示され、基本点にボーナスが付きます。一回の発射で複数の粒が時間差で当たっても一発扱いです。ステージ 01 ではカモ 3 羽をすべて一発で仕留めると 375 pt でクリアできます。
- 各個体は決められた時間だけ移動します。最初の個体は横断の途中から登場し、次の個体は端から入ってきます。残り 3 秒になると動物名の横に秒数が出ます。
- 無傷で逃げた動物には減点がありません。負傷したまま時間切れになった動物は逃走扱いです。得点はマイナスになることもあります。
- イージーの黄色い◇は狙点の目安です。照準や弾道は自動で補正されません。動物が重なれば先に触れた個体に当たります。ノーマルでは◇を隠し、警戒・負傷・逃走中と離脱直前に動物の情報を表示します。
- 装填は自動で予備弾は無限です。命中カメラではゲーム内の時間もゆっくり進みます。ポーズとリプレイの間は時間が止まります。

| 入力 | 操作 |
| --- | --- |
| 1 / 2（テンキーも可） | ボルトアクションライフル / ショットガン（バードショット） |
| マウス移動 | 視点を動かす |
| 左クリック / Space | 発射、または命中カメラ・リプレイを終了 |
| 右ボタン長押し | ズーム |
| Tab | 飛翔を終えた直前の一発を再生・終了 |
| Esc / P | 一時停止、感度・命中カメラ・音声の設定 |

ポインターロックが使えない環境ではドラッグで視点を動かし、短いクリックで発射できます。ウィンドウのフォーカスを失うと自動で一時停止します。

自己ベストはステージ・難易度別にブラウザーの `wildmark.progress.v1` に保存します。ステージ解放は両難易度で共通です。保存できない場合はページを開いている間だけ記録を保持します。

## 累積ポイントと追加装備

クリアと時間切れのどちらでも、減点を反映した最終スコアのプラス分を累積します。途中でやり直した場合は加算されません。旧版の記録がある場合は、保存済みのステージ別・難易度別ベストの合計を初期値にします。

タイトル画面の「装備」から、解放した装備を無料で着脱できます。選択は次のプレイにも引き継がれます。

| 累積 | 装備 | ゲーム内の変更 |
| ---: | --- | --- |
| 350 pt | 高倍率スコープ | ライフルのズームを 2.35 倍から 3.5 倍へ |
| 900 pt | ワイドバードショット | 散弾の円が広がり、19 粒から 27 粒へ。遠くでのダメージが低下 |

散弾のゲーム内ダメージは表の区間内で線形補間します。HP は端数を保持して計算し、画面表示のみ小数第 2 位までに丸めます。

| 飛翔距離（ゲーム単位） | 通常の 1 粒 | ワイドの 1 粒 |
| --- | ---: | ---: |
| 30 以下 | 2 | 2 |
| 40 | 1.8 | 1.5 |
| 50 | 1.5 | 1 |
| 60 | 1 | 0.6 |
| 80 以上 | 0.5 | 0.2 |

## 構成と拡張

`../phase-a/` の Three.js、ベクトルと固定時間刻み、島・空・水面・描画部品、粒子・環境音・発射演出を参照します。フォルダーを移動するときは `phase-a` との位置関係を維持してください。既存フェーズのファイルやセーブデータは更新しません。

- **動物** — `catalog.js` の `Wildmark.species` に種類を登録します。`behavior.sample(a,t)` は指定時刻の位置と行動状態を返し、任意の `behavior.onWound(a,t)` が最初の負傷時に経路を変更します。`parts(t,put,pose)` は描画と当たり判定で共通なので、毎回同じ個数・順序で部位を渡します。`radius` は全身が収まる半径、`rest` は倒れたときの中心の高さです。HP、得点、ボーナス、減点、部位別倍率、遊び方の説明を設定し、ステージの `tracks` に追加します。
- **武器** — `catalog.js` の `Wildmark.weapons` に設定を登録し、`slots` で数字キーの割り当て、`upgrades` で追加装備を定義します。ステージ開始時の `weapon` は既定で `timber` です。新しい外観は `models.js` の `weaponModels` に登録し、表示グループ `g`、発射位置 `muzzle`、姿勢更新関数 `pose` を返します。スロット数を増やす際は `main.js` のキー処理と `index.html` の表示も更新します。
- **ステージ** — `catalog.js` の `stages` に一意の ID、目標、時間、照明、出現枠を追加します。`life` が横断にかかる秒数、`entry` が開始時点の移動済み割合です。`field.js` は共通の地形と 3 種の照明を定義します。
- **進行と描画** — `game.js` は 1/120 秒単位で飛翔、移動する部位との連続衝突、HP、退場、得点を処理します。命中予測は独立したコピーを同じ関数で進めます。`view.js` がカメラと HUD、`main.js` が入力・記録・リプレイ・画面遷移を担当します。数値はすべて架空のゲーム内用です。

## テスト

リポジトリ直下から実行します。ブラウザーテストには Python と `websocket-client` が必要です。Chrome のパスを Edge に変更して同じテストを実行できます。

```powershell
node wildmark/tests/regression.cjs
python wildmark/tests/browser_test.py "C:/Program Files/Google/Chrome/Application/chrome.exe"
```

Node テストは部位別の HP、逃走、再出現、時間切れ、複数の弾、狙点、命中予測と実際の衝突の一致、全ステージの達成を検証します。部位別テストは狙った部位の内部にテスト弾を置き、ステージのテストでは視点付近から弾を飛ばします。

ブラウザーテストは専用の一時プロファイルで起動します。固定時計とドラッグ操作で最初のステージをクリアし、再読み込み後の解放、ノーマルの HUD、時間切れを検証します。その後、通常のブラウザー入力でズーム中の発射と一時停止を確認します。`--shots 出力フォルダー` を指定すると確認用画像も保存します。

## タイトル背景

[key-art.png](key-art.png) は組み込みの imagegen で生成した静止画です。ゲーム中の動物とフィールドは Three.js で描画します。

<details>
<summary>生成時のプロンプト</summary>

```text
Create one premium original landscape 2048x1152 16:9 full-bleed painted key art illustration for a wilderness hunting video game title screen, with ABSOLUTELY NO LETTERING or UI. A spectacular mountainous pine forest valley with a reflective meandering blue lake, mist catching golden sunrise rays, autumn grasses. Gorgeous stylized semi-realistic painterly screen print, vintage national park poster with a modern graphic adventure game sensibility. Rich angular planes and graphic layered silhouettes, subtle brush grain, crisp shapes and strong contrasts, cinematic depth. Deep night teal, desaturated turquoise and amber orange, warm peach and creamy sunlight.
Very specific wide asymmetrical staging: The entire LEFT 43 percent is low-contrast very dark petrol teal shadow made of overlapping shadowed pine trees in the foreground, rich almost black at far left, for adding game menu text later. It blends naturally into the luminous scenery on right. On the RIGHT HALF in the foreground, one beautiful detailed muscular wild boar running dynamically LEFTWARD through tall golden grass on a hill, side view tilted slightly toward viewer, with its face at about 64% x 67% y, full body from x=58% to 91%, short tusks, dark bristly fur rim lit with vivid gold. In the open glowing apricot sky above the boar a green headed male mallard duck flying to the LEFT in side view, wings extended upward, clearly detailed, fully contained at x=60-81% y=15-37%. Two smaller distant flying mallards behind it. Warm sun disk in the gap between violet rugged alpine peaks and pine forests, to the right of center. Golden light shines on sparkling water through mist, dark silhouetted reeds and flecks of orange against deep forest green in the foreground. Nature feels majestic and alive. Keep animals distinct, strong silhouettes, nothing cut off. No people, no weapons, no extra animals, no buildings, no logos, absolutely no text, no borders.
```

</details>

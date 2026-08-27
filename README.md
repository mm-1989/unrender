# unrender — PoC-A「手触り」

滅びゆく演算宇宙から光を掬い、新しい宇宙を再レンダリングしながら逃げるゲームの、コアループ検証用 PoC。
設計の正本は `DESIGN.md`。

## 起動

```bash
npm install
npm run dev   # http://localhost:5173
```

## 操作

- **クリック/タップ**: リング内の光を掬う(灰色のノイズは取らない)
- **長押し→離す**: 器の光を放出し、世界に変える(虚無を押し返し、収入が増える)
- 金の「律」は光った瞬間に取ると2倍
- 燃料が尽きると左の虚無が迫り、神に届くと熱的死

## デバッグキー

- `P`: パラメータパネル(即時反映) / `H`: HUD / `R`: リスタート / `Space`: タップ・長押しの代替

## 検証

```bash
npm run build     # tsc + vite build
npm run capture   # Playwright: console監視 + スクショ + 状態遷移テスト(dev サーバ起動中に)
```

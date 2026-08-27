// PoC-A 動作検証: console 監視 + 画面キャプチャ + 決定的な状態遷移テスト
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const BASE = process.env.POC_URL ?? 'http://localhost:5173'
mkdirSync('_diag', { recursive: true })

const errors = []
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
page.on('console', (msg) => {
  if (msg.type() === 'error' || msg.type() === 'warning') errors.push(`[console.${msg.type()}] ${msg.text()}`)
})
page.on('pageerror', (err) => errors.push(`[pageerror] ${err.message}`))

await page.goto(BASE, { waitUntil: 'networkidle' })
await page.waitForTimeout(800)
await page.screenshot({ path: '_diag/01_ready.png' })

const state = () =>
  page.evaluate(() => {
    const w = window.__unrender.world()
    return {
      phase: w.phase,
      t: Number(w.t.toFixed(2)),
      energy: Number(w.energy.toFixed(2)),
      noise: w.noise,
      voidX: Number(w.voidX.toFixed(3)),
      worldLevel: Number(w.worldLevel.toFixed(2)),
      saved: w.saved,
      motes: w.motes.length,
      invariants: w.invariantLog,
    }
  })

// リング中心に指定種の粒を注入する(決定的な採集テスト用)
const injectMote = (kind) =>
  page.evaluate((k) => {
    const { world, P } = window.__unrender
    world().motes.push({ kind: k, x: P.godX, y0: 0.5, y: 0.5, born: world().t, wobble: 0, passed: false })
  }, kind)

// --- 開始 ---
await page.mouse.click(640, 360)
await page.waitForTimeout(1200)
let s = await state()
console.log('after start:', JSON.stringify(s))
if (s.phase !== 'run') errors.push(`[test] expected run after start, got ${s.phase}`)

// --- 決定的採集: 熱をリングに注入してタップ ---
await injectMote('heat')
await page.mouse.click(640, 360)
await page.waitForTimeout(150)
s = await state()
console.log('after heat catch:', JSON.stringify(s))
// 採集は+1.0だが、読み取りまでの間に燃焼で僅かに減る(demand≈0.57/s)
if (s.energy < 0.8) errors.push(`[test] heat catch did not add energy: ${s.energy}`)
if (s.saved !== 1) errors.push(`[test] saved expected 1, got ${s.saved}`)

// --- Space 入力でも採集できる ---
await page.waitForTimeout(400) // 再装填を跨ぐ
await injectMote('heat')
await page.keyboard.down('Space')
await page.keyboard.up('Space')
await page.waitForTimeout(150)
s = await state()
console.log('after space catch:', JSON.stringify(s))
if (s.saved !== 2) errors.push(`[test] space catch failed: saved=${s.saved}`)

// --- ノイズ採集は滓になる ---
await page.waitForTimeout(400)
await injectMote('noise')
await page.mouse.click(640, 360)
await page.waitForTimeout(150)
s = await state()
console.log('after noise catch:', JSON.stringify(s))
if (s.noise !== 1) errors.push(`[test] noise catch expected noise=1, got ${s.noise}`)
await page.screenshot({ path: '_diag/02_run.png' })

// --- 放出: 合法な器(組成=エネルギー)を作って長押し。worldLevel の差分で判定 ---
await page.evaluate(() => {
  const w = window.__unrender.world()
  w.energy = 4
  w.heat = 4
  w.wave = 0
  w.pulse = 0
  w.noise = 0
})
const lvBefore = (await state()).worldLevel
await page.mouse.down()
await page.waitForTimeout(700)
await page.mouse.up()
await page.waitForTimeout(200)
s = await state()
console.log('after release:', JSON.stringify(s))
if (s.energy !== 0 || s.noise !== 0) errors.push('[test] release did not empty the vessel')
if (!(s.worldLevel > lvBefore)) errors.push(`[test] release did not raise worldLevel (${lvBefore} -> ${s.worldLevel})`)

// --- 長押し中に死亡 → 指を離しても自動再走しない ---
await page.mouse.down()
await page.waitForTimeout(120)
await page.evaluate(() => {
  const { world, P } = window.__unrender
  world().voidX = P.godX - P.deathMargin + 0.001
})
await page.waitForTimeout(300)
await page.mouse.up()
await page.waitForTimeout(200)
s = await state()
console.log('after death during hold:', JSON.stringify(s))
if (s.phase !== 'dead') errors.push(`[test] expected dead to persist after hold-release, got ${s.phase}`)
await page.screenshot({ path: '_diag/03_dead.png' })

// --- 新しいクリックで再走する ---
await page.mouse.click(640, 360)
await page.waitForTimeout(200)
s = await state()
console.log('after retry:', JSON.stringify(s))
if (s.phase !== 'run') errors.push(`[test] expected run after retry click, got ${s.phase}`)

// --- 短縮ランで完走(壁時計でなく phase をポーリング) ---
await page.evaluate(() => {
  window.__unrender.P.runDuration = 3
  window.__unrender.reset()
  const w = window.__unrender.world()
  w.energy = 6
  w.heat = 6
})
let cleared = null
for (let i = 0; i < 40; i++) {
  await page.waitForTimeout(250)
  cleared = await state()
  if (cleared.phase !== 'run') break
}
console.log('after short run:', JSON.stringify(cleared))
if (cleared.phase !== 'clear') errors.push(`[test] expected clear, got ${cleared.phase}`)
await page.screenshot({ path: '_diag/04_clear.png' })

const inv = cleared.invariants ?? []
if (inv.length > 0) errors.push(`[invariant] ${inv.join(' | ')}`)

await browser.close()

if (errors.length) {
  console.log('\n=== ERRORS ===')
  for (const e of errors) console.log(e)
  process.exit(1)
}
console.log('\ncapture OK (no console errors, all transitions passed)')

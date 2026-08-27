// Canvas2D 擬似3D描画(アフターバーナー/グルーヴコースター型)。
// 奥(消失点)から来る光は必ず中央のプレイヤーに重なりに来る。到達の瞬間=押しどき。
// ヌル(無)は背後に迫っており、画面の外周が呑まれていく=実質のHP。
import { P } from './params'
import { demand, inWave, pulseLit, resoActive, spawnInterval, type World } from './sim'

const COLOR = {
  bg: '#05060a',
  god: '#f2f4ff',
  ring: 'rgba(180,200,255,0.35)',
  grid: 'rgba(120,140,200,0.16)',
  heat: '#ff9a3c',
  wave: '#4cd7ff',
  pulse: '#ffd94c',
  noise: '#5a5a60',
  voidEdge: '#b8c4ff',
  text: '#c8d0e0',
}

export function draw(
  ctx: CanvasRenderingContext2D,
  w: World,
  W: number,
  H: number,
  hudOn: boolean,
): void {
  ctx.clearRect(0, 0, W, H)
  ctx.fillStyle = COLOR.bg
  ctx.fillRect(0, 0, W, H)

  // コースの緩い揺れ(進んでいる感)。消失点とプレイヤー
  const sway = Math.sin(w.t * 0.25) * 0.03
  const vp = { x: (0.5 + sway) * W, y: H * 0.4 }
  const player = { x: W * 0.5, y: H * 0.66 }

  // 投資済みの色が前方の空を染める(配合=向かう先の世界)
  const invTotal = w.heatInvested + w.waveInvested
  if (invTotal > 0) {
    const heatShare = w.heatInvested / invTotal
    const alpha = Math.min(0.22, 0.03 + w.worldLevel * 0.005)
    const g = ctx.createRadialGradient(vp.x, vp.y, 0, vp.x, vp.y, H * 0.55)
    g.addColorStop(0, `rgba(${Math.round(255 * heatShare)}, ${Math.round(140 + 40 * (1 - heatShare))}, ${Math.round(255 * (1 - heatShare))}, ${alpha})`)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
  }

  // ワイヤーフレーム床: 奥へ流れるグリッド=前進の基準運動(この世界の「描画」そのもの)
  const NEAR = 0.12
  const proj = (d: number): number => NEAR / (NEAR + d) // d: 0=手前, 1=奥
  const groundY = (d: number): number => vp.y + (H * 1.12 - vp.y) * proj(d)
  ctx.strokeStyle = COLOR.grid
  ctx.lineWidth = 1
  for (let j = -7; j <= 7; j++) {
    if (j === 0) continue
    ctx.beginPath()
    ctx.moveTo(vp.x, vp.y)
    ctx.lineTo(W * 0.5 + j * W * 0.16, H * 1.12)
    ctx.stroke()
  }
  for (let k = 0; k < 16; k++) {
    const d = wrap01(k / 16 - w.t * P.bgFlow)
    const y = groundY(d)
    ctx.globalAlpha = 0.32 * (1 - d)
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(W, y)
    ctx.stroke()
  }
  ctx.globalAlpha = 1

  // 放射スピード粒子(消失点から手前へ流れる星。速度に応じて流線になる)
  ctx.lineWidth = 1.5
  for (let i = 0; i < 44; i++) {
    const p = wrap01(hash(i * 7) + w.t * (0.12 + hash(i * 3) * 0.18) * P.bgWarp)
    const ang = hash(i * 11) * Math.PI * 2
    const r = p * p * H * 0.8
    const len = 2 + p * p * 26 * Math.min(2, P.bgWarp)
    const cxr = Math.cos(ang) * 1.3
    const syr = Math.sin(ang)
    ctx.strokeStyle = `rgba(160,175,210,${0.34 * p})`
    ctx.beginPath()
    ctx.moveTo(vp.x + cxr * r, vp.y + syr * r)
    ctx.lineTo(vp.x + cxr * (r + len), vp.y + syr * (r + len))
    ctx.stroke()
  }
  ctx.lineWidth = 1

  // 判定(到達窓)の可視化: リングが光っている間=押しどき
  const catchable = w.phase === 'run' && w.motes.some((m) => m.z >= -0.01 && m.z <= P.ringBand)
  const reso = w.phase === 'run' && resoActive(w.t)

  // 粒(ノーツ): 奥から現れ、プレイヤーに収束する。奥の粒から描く
  const sorted = [...w.motes].sort((a, b) => b.z - a.z)
  for (const m of sorted) {
    if (m.z < -0.02) continue // 通過後は即フレームアウト扱い
    const zc = Math.min(1, Math.max(0.0001, m.z))
    const conv = Math.pow(1 - zc, 1.3) // 0=奥 → 1=到達
    const age = w.t - m.born
    let ang = m.y0 * Math.PI * 2
    if (m.kind === 'wave') ang += Math.sin(age * 2.2 + m.wobble) * 0.5 * (1 - conv)
    if (m.kind === 'noise') ang += Math.sin(age * 9 + m.wobble) * 0.1 * (1 - conv)
    const spread = (1 - conv) * Math.min(W, H) * 0.34
    const x = vp.x + Math.cos(ang) * spread * 1.35 + (player.x - vp.x) * conv
    const y = vp.y + Math.sin(ang) * spread + (player.y - vp.y) * conv
    const size = 2 + conv * conv * 13

    if (w.phase === 'run' && m.z >= -0.01 && m.z <= P.ringBand && m.kind !== 'noise') {
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'
      ctx.beginPath()
      ctx.arc(x, y, size + 6 + Math.sin(w.t * 14) * 1.5, 0, Math.PI * 2)
      ctx.stroke()
    }
    switch (m.kind) {
      case 'heat':
        dot(ctx, x, y, size, COLOR.heat, 8 + conv * 10)
        break
      case 'wave':
        dot(ctx, x, y, size, COLOR.wave, 8 + conv * 10)
        break
      case 'pulse': {
        const lit = pulseLit(w.t)
        dot(ctx, x, y, lit ? size * 1.3 : size * 0.85, COLOR.pulse, lit ? 16 + conv * 12 : 4)
        break
      }
      case 'noise': {
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(w.t * 3 + m.wobble)
        ctx.fillStyle = COLOR.noise
        const s = size * 0.9
        ctx.fillRect(-s, -s, s * 2, s * 2)
        ctx.restore()
        break
      }
    }
  }

  // プレイヤー(神): 尾はカメラ側(手前下)へ流れる=奥へ進んでいる
  for (let i = 1; i <= 6; i++) {
    const a = 0.2 * (1 - i / 7)
    ctx.fillStyle = `rgba(242,244,255,${a})`
    ctx.beginPath()
    ctx.arc(player.x + Math.sin(w.t * 3 + i) * 2, player.y + i * 8 + 4, Math.max(1, 7 - i), 0, Math.PI * 2)
    ctx.fill()
  }
  const fuel = Math.min(1, w.energy / 3)
  const beatHz = 0.8 + fuel * 1.2
  const beat = 1 + 0.1 * Math.sin(w.t * Math.PI * 2 * beatHz)
  dot(ctx, player.x, player.y, (10 + fuel * 4) * beat, COLOR.god, 24 + fuel * 22)

  // 判定リング(プレイヤーの光輪)。押しどきに白く脈打つ、共鳴中は増幅の輪
  const rOut = Math.max(20, Math.min(W, H) * 0.055)
  const rIn = Math.max(12, rOut * 0.6)
  ctx.strokeStyle = catchable ? 'rgba(240,248,255,0.95)' : COLOR.ring
  ctx.lineWidth = catchable ? 2.5 : 1
  ctx.beginPath()
  ctx.arc(player.x, player.y, rOut + (catchable ? 2 * Math.sin(w.t * 14) : 0), 0, Math.PI * 2)
  ctx.stroke()
  ctx.lineWidth = 1
  if (reso) {
    const ph = (w.t % P.resoPeriod) / Math.min(P.resoWindow, P.resoPeriod * 0.5)
    ctx.strokeStyle = `rgba(220,235,255,${0.7 - Math.min(0.5, ph * 0.5)})`
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(player.x, player.y, rOut + 8 + ph * 26, 0, Math.PI * 2)
    ctx.stroke()
    ctx.lineWidth = 1
  }

  // 器(バッファ)の弧: 満ち具合と配合(燃焼可能分のみで混色)。ノイズは灰で上塗り
  const rg = Math.max(6, rIn - 4)
  const fill = w.energy + w.noise
  const frac = Math.min(1, fill / P.capacity)
  if (frac > 0) {
    const burnable = w.heat + w.wave + w.pulse
    const heatShare = burnable > 0 ? w.heat / burnable : 0.5
    ctx.lineWidth = 4
    ctx.strokeStyle = mix(COLOR.heat, COLOR.wave, 1 - heatShare)
    ctx.beginPath()
    ctx.arc(player.x, player.y, rg, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac)
    ctx.stroke()
    if (w.noise > 0 && fill > 0) {
      const nf = (w.noise / fill) * frac
      ctx.strokeStyle = COLOR.noise
      ctx.beginPath()
      ctx.arc(player.x, player.y, rg, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * nf)
      ctx.stroke()
    }
    ctx.lineWidth = 1
  }

  // 長押しチャージ表示
  if (w.holdStart != null && w.phase === 'run') {
    const held = w.t - w.holdStart
    if (held >= P.holdThreshold) {
      const chg = Math.min(1, (held - P.holdThreshold) / 1.0)
      ctx.strokeStyle = `rgba(255,255,255,${0.4 + chg * 0.4})`
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(player.x, player.y, rOut + 4 + chg * 10, 0, Math.PI * 2)
      ctx.stroke()
      ctx.lineWidth = 1
    }
  }

  // 放出の開花: プレイヤーから前方へ波が走る
  for (const b of w.blooms) {
    const age = w.t - b.t0
    const r = 20 + age * (160 + b.amount * 26)
    const a = Math.max(0, 0.75 - age * 0.65) * (0.4 + 0.6 * b.purity)
    ctx.strokeStyle = b.resonant ? `rgba(255,255,255,${a})` : `rgba(180,220,255,${a})`
    ctx.lineWidth = b.resonant ? 3 : 2
    ctx.beginPath()
    ctx.arc(player.x, player.y, r, 0, Math.PI * 2)
    ctx.stroke()
    ctx.lineWidth = 1
  }

  // 波紋: 全タップへのリアクション。成功は取った粒の色で3重に走る
  const RIPPLE_RGB: Record<string, string> = {
    heat: '255,154,60',
    wave: '76,215,255',
    pulse: '255,217,76',
    noise: '120,120,128',
    whiff: '150,150,160',
    cooldown: '140,140,150',
    full: '170,170,180',
  }
  for (const rp of w.ripples) {
    const age = w.t - rp.t0
    const rgb = RIPPLE_RGB[rp.style]
    const isCatch = rp.style === 'heat' || rp.style === 'wave' || rp.style === 'pulse'
    const rings = isCatch ? 3 : rp.style === 'noise' ? 2 : 1
    for (let i = 0; i < rings; i++) {
      const a0 = age - i * 0.07
      if (a0 < 0) continue
      const speed = isCatch ? 340 : 130
      const r = rOut + a0 * speed
      const base = isCatch ? 0.62 : rp.style === 'cooldown' ? 0.18 : 0.3
      const alpha = Math.max(0, base - a0 * (isCatch ? 0.8 : 0.55)) * (1 - i * 0.25)
      if (alpha <= 0) continue
      ctx.strokeStyle = `rgba(${rgb},${alpha})`
      ctx.lineWidth = isCatch ? 2.5 - i * 0.6 : 1.5
      ctx.beginPath()
      ctx.arc(player.x, player.y, r, 0, Math.PI * 2)
      ctx.stroke()
    }
  }
  ctx.lineWidth = 1

  // 採集フィードバック
  for (const f of w.flashes) {
    const age = w.t - f.t0
    const a = Math.max(0, 0.8 - age * 1.8)
    if (f.kind === 'catch' || f.kind === 'pulseCatch') {
      ctx.strokeStyle = `rgba(255,255,240,${a})`
      ctx.beginPath()
      ctx.arc(player.x, player.y, rOut * (1 + age * 1.5), 0, Math.PI * 2)
      ctx.stroke()
    } else if (f.kind === 'noiseCatch') {
      ctx.fillStyle = `rgba(90,90,96,${a * 0.45})`
      ctx.fillRect(0, 0, W, H)
    } else if (f.kind === 'whiff' || f.kind === 'full') {
      ctx.strokeStyle = `rgba(140,140,150,${a * 0.5})`
      ctx.beginPath()
      ctx.arc(player.x, player.y, rIn * 0.8, 0, Math.PI * 2)
      ctx.stroke()
    }
  }

  // ヌルの侵食: 画面外周が背後から呑まれていく(枠が閉じ切ったら熱的死)
  const eMax = P.godX - P.deathMargin - 0.02
  const e = Math.max(0, Math.min(1, (w.voidX - 0.02) / Math.max(0.01, eMax)))
  if (e > 0.001) {
    const th = e * Math.min(W, H) * 0.5
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, W, th)
    ctx.fillRect(0, H - th, W, th)
    ctx.fillRect(0, 0, th, H)
    ctx.fillRect(W - th, 0, th, H)
    // 解体エッジ: 内縁で世界が点に分解されていく
    ctx.fillStyle = COLOR.voidEdge
    for (let i = 0; i < 40; i++) {
      const t2 = hash(i * 13) * 4
      const along = wrap01(hash(i * 5) + w.t * 0.07)
      let px: number, py: number
      if (t2 < 1) { px = along * W; py = th + hash(i * 17) * 14 }
      else if (t2 < 2) { px = along * W; py = H - th - hash(i * 17) * 14 }
      else if (t2 < 3) { px = th + hash(i * 17) * 14; py = along * H }
      else { px = W - th - hash(i * 17) * 14; py = along * H }
      ctx.globalAlpha = 0.3
      ctx.fillRect(px, py, 2, 2)
    }
    ctx.globalAlpha = 1
    ctx.strokeStyle = `rgba(184,196,255,${0.25 + e * 0.3})`
    ctx.strokeRect(th, th, W - th * 2, H - th * 2)
  }

  // 初回だけの誘導(採集と放出を画面が教える)
  if (w.phase === 'run') {
    ctx.textAlign = 'center'
    ctx.font = '15px ui-monospace, monospace'
    if (catchable && w.saved === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.95)'
      ctx.fillText('タップ!', player.x, player.y - rOut - 16)
    }
    if (w.energy + w.noise >= 5 && invTotal === 0) {
      ctx.fillStyle = 'rgba(220,230,255,0.85)'
      ctx.fillText('長押し → 離す で放出', player.x, player.y + rOut + 40)
    }
  }

  // 状態オーバーレイ
  ctx.textAlign = 'center'
  ctx.fillStyle = COLOR.text
  if (w.phase === 'ready') {
    const cx = W * 0.5
    ctx.font = '26px ui-monospace, monospace'
    ctx.fillText('unrender — PoC-A', cx, H * 0.16)
    ctx.font = '14px ui-monospace, monospace'
    ctx.fillStyle = '#e8ecf8'
    ctx.fillText('あなたは奥へ、奥へと逃げ続けている', cx, H * 0.23)
    ctx.fillText('背後にはヌル(無) — 画面の縁が呑まれたら終わり', cx, H * 0.27)
    ctx.fillStyle = COLOR.text
    ctx.fillText('奥から来る光が 自分に重なった瞬間 タップで掬う', cx, H * 0.52)
    ctx.fillText('長押し→離す で放出: 世界が進化し、無を押し返す', cx, H * 0.56)
    ctx.fillText('灰色のノイズは取らない / 金の律は光った瞬間で2倍', cx, H * 0.6)
    ctx.font = '17px ui-monospace, monospace'
    ctx.fillStyle = '#ffffff'
    ctx.fillText('タップで開始', cx, H * 0.82)
  } else if (w.phase === 'dead') {
    ctx.fillStyle = 'rgba(10,10,12,0.72)'
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = '#9aa0ad'
    ctx.font = '24px ui-monospace, monospace'
    ctx.fillText('あなたの宇宙は保存されませんでした', W / 2, H * 0.45)
    ctx.font = '14px ui-monospace, monospace'
    ctx.fillText(`到達 ${w.t.toFixed(0)}s / 世界Lv ${w.worldLevel.toFixed(1)} — タップで再走`, W / 2, H * 0.54)
  } else if (w.phase === 'clear' && w.result) {
    ctx.fillStyle = 'rgba(8,10,16,0.6)'
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = '#e8ecf8'
    ctx.font = '26px ui-monospace, monospace'
    ctx.fillText('保存完了', W / 2, H * 0.42)
    ctx.font = '14px ui-monospace, monospace'
    const r = w.result
    ctx.fillText(
      `世界Lv ${r.level} / 掬った光 ${r.saved} / 熱:波 = ${(r.heatShare * 100).toFixed(0)}:${((1 - r.heatShare) * 100).toFixed(0)} / 死 ${r.deaths}`,
      W / 2,
      H * 0.5,
    )
    ctx.fillText('タップで再走', W / 2, H * 0.58)
  }

  // デバッグHUD(製品では出さない)
  if (hudOn && w.phase === 'run') {
    ctx.textAlign = 'left'
    ctx.fillStyle = 'rgba(200,208,224,0.8)'
    ctx.font = '12px ui-monospace, monospace'
    const lines = [
      `t ${w.t.toFixed(1)}s / ${P.runDuration}s ${inWave(w.t) ? '★WAVE' : ''}`,
      `demand ${demand(w.t).toFixed(2)}/s  energy ${w.energy.toFixed(1)}  fill ${(w.energy + w.noise).toFixed(1)}/${P.capacity}`,
      `worldLv ${w.worldLevel.toFixed(1)}  spawn ${spawnInterval(w).toFixed(2)}s  erosion ${(e * 100).toFixed(0)}%`,
      `saved ${w.saved}  lost ${w.lost}  noise ${w.noise}`,
    ]
    lines.forEach((s, i) => ctx.fillText(s, 12, 20 + i * 16))
  }
}

function dot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  blur: number,
): void {
  ctx.save()
  ctx.shadowColor = color
  ctx.shadowBlur = blur
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function mix(a: string, b: string, t: number): string {
  const pa = hex(a)
  const pb = hex(b)
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t))
  return `rgb(${c[0]},${c[1]},${c[2]})`
}

function hex(s: string): number[] {
  return [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16))
}

// 決定的な疑似乱数(星屑・解体エッジの配置用。フレーム間で揺れない)
function hash(i: number): number {
  const s = Math.sin(i * 127.1 + 13.7) * 43758.5453
  return s - Math.floor(s)
}

function wrap01(v: number): number {
  return ((v % 1) + 1) % 1
}

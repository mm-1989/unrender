// Canvas2D プレースホルダ描画。円と線のみ(PoC-A 憲法)。
import { P } from './params'
import { demand, inWave, pulseLit, resoActive, spawnInterval, type World } from './sim'

const COLOR = {
  bg: '#05060a',
  god: '#f2f4ff',
  ring: 'rgba(180,200,255,0.35)',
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

  // 投資済みの色が世界をうっすら染める(配合=世界観の最小表現)
  const inv = w.heatInvested + w.waveInvested
  if (inv > 0) {
    const heatShare = w.heatInvested / inv
    const alpha = Math.min(0.16, 0.02 + w.worldLevel * 0.004)
    const g = ctx.createLinearGradient(0, 0, W, 0)
    g.addColorStop(0.3, 'rgba(0,0,0,0)')
    g.addColorStop(1, `rgba(${Math.round(255 * heatShare)}, ${Math.round(120 + 60 * (1 - heatShare))}, ${Math.round(255 * (1 - heatShare))}, ${alpha})`)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
  }

  // 視差スターフィールド: 世界が左へ流れる=神が右へ進んでいる、を伝える基準運動
  for (let layer = 0; layer < 2; layer++) {
    const speed = layer === 0 ? 0.015 : 0.04
    const n = layer === 0 ? 70 : 40
    const size = layer === 0 ? 1 : 2
    ctx.fillStyle = `rgba(160,175,210,${layer === 0 ? 0.18 : 0.3})`
    for (let i = 0; i < n; i++) {
      const sx = wrap01(hash(i * 2 + layer * 97) - w.t * speed)
      const sy = hash(i * 3 + layer * 131)
      ctx.fillRect(sx * W, sy * H, size, size)
    }
  }

  const gx = P.godX * W
  const gy = H * 0.5

  // 虚無(アンレンダー前線): 左からの完全な無 + 解体エッジ
  const vx = w.voidX * W
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, vx, H)
  ctx.strokeStyle = COLOR.voidEdge
  ctx.globalAlpha = 0.5
  ctx.beginPath()
  ctx.moveTo(vx, 0)
  ctx.lineTo(vx, H)
  ctx.stroke()
  // エッジ付近の「頂点への解体」表現: 散る点
  ctx.fillStyle = COLOR.voidEdge
  for (let i = 0; i < 26; i++) {
    const yy = ((i * 79.7 + w.t * 37) % H)
    const xx = vx + ((i * 31.3 + w.t * 53) % 40)
    ctx.globalAlpha = 0.25 * (1 - (xx - vx) / 40)
    ctx.fillRect(xx, yy, 2, 2)
  }
  ctx.globalAlpha = 1

  // 採集リング(帯)。共鳴中は明るく脈打つ。小画面でも半径が負にならないよう下限を持つ
  const rOut = Math.max(14, P.ringBand * W)
  const rIn = Math.max(10, rOut * 0.55)
  const reso = w.phase === 'run' && resoActive(w.t)
  // 採集可能な粒がリング内にある間はリングが光る=「いつ押すか」を画面が教える
  const catchable = w.phase === 'run' && w.motes.some((m) => Math.abs(m.x - P.godX) <= P.ringBand)
  ctx.strokeStyle = catchable ? 'rgba(240,248,255,0.95)' : COLOR.ring
  ctx.lineWidth = catchable ? 2.5 : 1
  ctx.beginPath()
  ctx.arc(gx, gy, rOut + (catchable ? 2 * Math.sin(w.t * 14) : 0), 0, Math.PI * 2)
  ctx.stroke()
  ctx.lineWidth = 1
  if (reso) {
    const ph = (w.t % P.resoPeriod) / P.resoWindow
    ctx.strokeStyle = `rgba(220,235,255,${0.7 - ph * 0.5})`
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(gx, gy, rOut + 8 + ph * 26, 0, Math.PI * 2)
    ctx.stroke()
    ctx.lineWidth = 1
  }

  // 粒(リング内にいる間は輪をまとう=押しどきの明示)
  for (const m of w.motes) {
    const x = m.x * W
    const y = m.y * H
    if (w.phase === 'run' && Math.abs(m.x - P.godX) <= P.ringBand && m.kind !== 'noise') {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'
      ctx.beginPath()
      ctx.arc(x, y, 11 + Math.sin(w.t * 14) * 1.5, 0, Math.PI * 2)
      ctx.stroke()
    }
    switch (m.kind) {
      case 'heat':
        dot(ctx, x, y, 6, COLOR.heat, 10)
        break
      case 'wave':
        dot(ctx, x, y, 6, COLOR.wave, 10)
        break
      case 'pulse': {
        const lit = pulseLit(w.t)
        dot(ctx, x, y, lit ? 8 : 5, COLOR.pulse, lit ? 18 : 4)
        break
      }
      case 'noise': {
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(w.t * 3 + m.wobble)
        ctx.fillStyle = COLOR.noise
        ctx.fillRect(-5, -5, 10, 10)
        ctx.restore()
        break
      }
    }
  }

  // 彗星の尾: 左へたなびく=神が右へ進んでいる向きの明示
  for (let i = 1; i <= 6; i++) {
    const a = 0.22 * (1 - i / 7)
    ctx.fillStyle = `rgba(242,244,255,${a})`
    ctx.beginPath()
    ctx.arc(gx - i * 9 - 4, gy + Math.sin(w.t * 3 + i) * 1.5, Math.max(1, 7 - i), 0, Math.PI * 2)
    ctx.fill()
  }

  // 神(プロセス): 鼓動する光点。燃料が細ると鼓動が遅く小さくなる
  const fuel = Math.min(1, w.energy / 3)
  const beatHz = 0.8 + fuel * 1.2
  const beat = 1 + 0.1 * Math.sin(w.t * Math.PI * 2 * beatHz)
  dot(ctx, gx, gy, (10 + fuel * 4) * beat, COLOR.god, 24 + fuel * 22)

  // 器(バッファ)の弧: 満ち具合と配合(燃焼可能分のみで混色)。ノイズは灰で上塗り
  const rg = Math.max(6, rIn - 6)
  const fill = w.energy + w.noise
  const frac = Math.min(1, fill / P.capacity)
  if (frac > 0) {
    const burnable = w.heat + w.wave + w.pulse
    const heatShare = burnable > 0 ? w.heat / burnable : 0.5
    ctx.lineWidth = 4
    ctx.strokeStyle = mix(COLOR.heat, COLOR.wave, 1 - heatShare)
    ctx.beginPath()
    ctx.arc(gx, gy, rg, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac)
    ctx.stroke()
    if (w.noise > 0 && fill > 0) {
      const nf = (w.noise / fill) * frac
      ctx.strokeStyle = COLOR.noise
      ctx.beginPath()
      ctx.arc(gx, gy, rg, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * nf)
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
      ctx.arc(gx, gy, rOut + 4 + chg * 10, 0, Math.PI * 2)
      ctx.stroke()
      ctx.lineWidth = 1
    }
  }

  // 放出の開花
  for (const b of w.blooms) {
    const age = w.t - b.t0
    const r = 20 + age * (140 + b.amount * 26)
    const a = Math.max(0, 0.75 - age * 0.65) * (0.4 + 0.6 * b.purity)
    ctx.strokeStyle = b.resonant ? `rgba(255,255,255,${a})` : `rgba(180,220,255,${a})`
    ctx.lineWidth = b.resonant ? 3 : 2
    ctx.beginPath()
    ctx.arc(gx, gy, r, 0, Math.PI * 2)
    ctx.stroke()
    ctx.lineWidth = 1
  }

  // 採集フィードバック
  for (const f of w.flashes) {
    const age = w.t - f.t0
    const a = Math.max(0, 0.8 - age * 1.8)
    if (f.kind === 'catch' || f.kind === 'pulseCatch') {
      ctx.strokeStyle = `rgba(255,255,240,${a})`
      ctx.beginPath()
      ctx.arc(gx, gy, rOut * (1 + age * 1.5), 0, Math.PI * 2)
      ctx.stroke()
    } else if (f.kind === 'noiseCatch') {
      ctx.fillStyle = `rgba(90,90,96,${a * 0.6})`
      ctx.fillRect(0, 0, W, H)
    } else if (f.kind === 'whiff' || f.kind === 'full') {
      ctx.strokeStyle = `rgba(140,140,150,${a * 0.5})`
      ctx.beginPath()
      ctx.arc(gx, gy, rIn * 0.8, 0, Math.PI * 2)
      ctx.stroke()
    }
  }

  // 初回だけの誘導(採集と放出を画面が教える)
  if (w.phase === 'run') {
    ctx.textAlign = 'center'
    ctx.font = '15px ui-monospace, monospace'
    if (catchable && w.saved === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.95)'
      ctx.fillText('タップ!', gx, gy - rOut - 16)
    }
    const invested = w.heatInvested + w.waveInvested
    if (w.energy + w.noise >= 5 && invested === 0) {
      ctx.fillStyle = 'rgba(220,230,255,0.85)'
      ctx.fillText('長押し → 離す で放出', gx, gy + rOut + 28)
    }
  }

  // 状態オーバーレイ
  ctx.textAlign = 'center'
  ctx.fillStyle = COLOR.text
  if (w.phase === 'ready') {
    const cx = W * 0.6 // 神とリングに重ねない
    ctx.font = '28px ui-monospace, monospace'
    ctx.fillText('unrender — PoC-A 手触り', cx, H * 0.3)
    ctx.font = '15px ui-monospace, monospace'
    ctx.fillStyle = '#e8ecf8'
    ctx.fillText('あなたは 右へ → 逃げ続けている', cx, H * 0.4)
    ctx.fillText('← 左から「ヌル」(無)が迫る', cx, H * 0.45)
    ctx.fillStyle = COLOR.text
    ctx.fillText('タップ: リングが光った瞬間、流れてくる光を掬う', cx, H * 0.55)
    ctx.fillText('長押し→離す: 掬った光を放出し、世界に変える(無を押し返す)', cx, H * 0.6)
    ctx.fillText('灰色のノイズは取らない / 金の律は明滅の光った瞬間で2倍', cx, H * 0.65)
    ctx.font = '17px ui-monospace, monospace'
    ctx.fillStyle = '#ffffff'
    ctx.fillText('タップで開始', cx, H * 0.75)
  } else if (w.phase === 'dead') {
    ctx.fillStyle = 'rgba(10,10,12,0.72)'
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = '#9aa0ad'
    ctx.font = '26px ui-monospace, monospace'
    ctx.fillText('あなたの宇宙は保存されませんでした', W / 2, H * 0.45)
    ctx.font = '14px ui-monospace, monospace'
    ctx.fillText(`到達 ${w.t.toFixed(0)}s / 世界Lv ${w.worldLevel.toFixed(1)} — クリックで再走`, W / 2, H * 0.54)
  } else if (w.phase === 'clear' && w.result) {
    ctx.fillStyle = 'rgba(8,10,16,0.6)'
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = '#e8ecf8'
    ctx.font = '26px ui-monospace, monospace'
    ctx.fillText('保存完了', W / 2, H * 0.42)
    ctx.font = '15px ui-monospace, monospace'
    const r = w.result
    ctx.fillText(
      `世界Lv ${r.level} / 掬った光 ${r.saved} / 熱:波 = ${(r.heatShare * 100).toFixed(0)}:${((1 - r.heatShare) * 100).toFixed(0)} / 死 ${r.deaths}`,
      W / 2,
      H * 0.5,
    )
    ctx.fillText('クリックで再走', W / 2, H * 0.58)
  }

  // デバッグHUD(製品では出さない)
  if (hudOn && w.phase === 'run') {
    ctx.textAlign = 'left'
    ctx.fillStyle = 'rgba(200,208,224,0.8)'
    ctx.font = '12px ui-monospace, monospace'
    const lines = [
      `t ${w.t.toFixed(1)}s / ${P.runDuration}s ${inWave(w.t) ? '★WAVE' : ''}`,
      `demand ${demand(w.t).toFixed(2)}/s  energy ${w.energy.toFixed(1)}  fill ${(w.energy + w.noise).toFixed(1)}/${P.capacity}`,
      `worldLv ${w.worldLevel.toFixed(1)}  spawn ${spawnInterval(w).toFixed(2)}s  void ${(w.voidX * 100).toFixed(1)}%`,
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
  ctx.arc(x, y, r, 0, Math.PI * 2)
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

// 決定的な疑似乱数(星屑の配置用。フレーム間で揺れない)
function hash(i: number): number {
  const s = Math.sin(i * 127.1 + 13.7) * 43758.5453
  return s - Math.floor(s)
}

function wrap01(v: number): number {
  return ((v % 1) + 1) % 1
}

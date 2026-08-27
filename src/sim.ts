// コアシミュレーション。描画・入力・音に依存しない(PoC-B/製品版で流用する)。
//
// 器のモデル: 「同じ光が燃料兼絵の具」の保存則を守る。
// - energy: 燃焼可能な光(float)。組成 heat/wave/pulse の合計と常に一致
// - noise: 滓(int)。燃えず、容量だけ占有し、純度を下げる
// - 燃焼はエネルギーと組成を比例して消費する(燃えた光は投資できない)
import { P } from './params'

export type MoteKind = 'heat' | 'wave' | 'pulse' | 'noise'

export interface Mote {
  kind: MoteKind
  z: number // 奥行き距離(1=消失点付近、0=プレイヤーに重なる瞬間)
  y0: number // 出現方位(0..1 → 消失点まわりの角度。収束するにつれ消える)
  born: number // 出現時刻(ラン内秒)
  wobble: number // 個体ごとの位相
  passed: boolean // プレイヤーを通過済み(見送りカウント用)
}

export interface Bloom {
  t0: number
  amount: number
  purity: number
  resonant: boolean
}

export interface Flash {
  t0: number
  kind: 'catch' | 'pulseCatch' | 'noiseCatch' | 'whiff' | 'full'
}

// 波紋: 全てのタップに対する画面リアクション(成功は取った粒の色で大きく)
export type RippleStyle = MoteKind | 'whiff' | 'cooldown' | 'full'
export interface Ripple {
  t0: number
  style: RippleStyle
}

export type Phase = 'ready' | 'run' | 'dead' | 'clear'

export interface World {
  phase: Phase
  t: number
  motes: Mote[]
  // 器(バッファ)
  energy: number
  heat: number
  wave: number
  pulse: number
  noise: number
  // 投資済み(世界の色になる)
  heatInvested: number
  waveInvested: number
  worldLevel: number
  voidX: number // 虚無の前線(幅比)
  lastTap: number
  holdStart: number | null
  saved: number
  lost: number
  blooms: Bloom[]
  flashes: Flash[]
  ripples: Ripple[]
  deaths: number
  spawnTimer: number
  result: { level: number; saved: number; heatShare: number; deaths: number } | null
  invariantLog: string[]
  invariantKeys: Set<string>
}

export function vesselFill(w: World): number {
  return w.energy + w.noise
}

export function newWorld(deaths = 0): World {
  return {
    phase: 'ready',
    t: 0,
    motes: [],
    energy: 0,
    heat: 0,
    wave: 0,
    pulse: 0,
    noise: 0,
    heatInvested: 0,
    waveInvested: 0,
    worldLevel: 0,
    voidX: P.voidStart,
    lastTap: -999,
    holdStart: null,
    saved: 0,
    lost: 0,
    blooms: [],
    flashes: [],
    ripples: [],
    deaths,
    spawnTimer: 0.5,
    result: null,
    invariantLog: [],
    invariantKeys: new Set(),
  }
}

export function startRun(w: World): void {
  w.phase = 'run'
}

export function waveMult(t: number): number {
  const m1 = t >= P.wave1At && t < P.wave1At + P.wave1Len ? P.wave1Mult : 1
  const m2 = t >= P.wave2At && t < P.wave2At + P.wave2Len ? P.wave2Mult : 1
  return Math.max(m1, m2)
}

export function inWave(t: number): boolean {
  return waveMult(t) > 1
}

// 存在維持コスト D(t): 時間で増加し、波で跳ねる
export function demand(t: number): number {
  return P.burnBase * (1 + (P.burnGrowth * t) / 60) * waveMult(t)
}

export function resoActive(t: number): boolean {
  // 窓が周期を覆い尽くして常時共鳴になるのを防ぐ
  const window = Math.min(P.resoWindow, P.resoPeriod * 0.5)
  return t % P.resoPeriod < window
}

export function pulseLit(t: number): boolean {
  return (t * P.pulseHz) % 1 < P.pulseDuty
}

// late: フレーム途中で生まれた粒の経過時間(生成時刻と位置に反映)
function spawnMote(w: World, late: number): void {
  const noiseP = P.noiseRatio + (inWave(w.t) ? P.waveNoiseAdd : 0)
  let kind: MoteKind
  const r = Math.random()
  if (r < noiseP) kind = 'noise'
  else {
    const r2 = (r - noiseP) / (1 - noiseP)
    kind = r2 < 0.45 ? 'heat' : r2 < 0.8 ? 'wave' : 'pulse'
  }
  w.motes.push({
    kind,
    z: 1.05 - P.moteSpeed * late,
    y0: Math.random(),
    born: w.t - late,
    wobble: Math.random() * Math.PI * 2,
    passed: false,
  })
}

export function spawnInterval(w: World): number {
  const base = P.spawnBase / (1 + P.incomePerLevel * w.worldLevel)
  return Math.max(0.05, base / (inWave(w.t) ? P.waveSpawnMult : 1))
}

export function update(w: World, dt: number): void {
  if (w.phase !== 'run') return
  w.t += dt

  // 粒の接近(生成より先。フレーム途中生成の粒は late 込みの位置で生まれる)
  for (const m of w.motes) {
    m.z -= P.moteSpeed * dt
  }

  // 出現。パラメータ変更が即時効くよう、待機中タイマーも現行間隔で頭打ちにする
  w.spawnTimer = Math.min(w.spawnTimer, spawnInterval(w))
  w.spawnTimer -= dt
  let spawnGuard = 0
  while (w.spawnTimer <= 0 && spawnGuard++ < 24) {
    spawnMote(w, -w.spawnTimer)
    w.spawnTimer += spawnInterval(w)
  }
  if (w.spawnTimer <= 0) w.spawnTimer = spawnInterval(w) // ガード発動時は残余を破棄

  // 燃焼と虚無
  const need = demand(w.t) * dt
  if (w.energy >= need) {
    burnEnergy(w, need)
    w.voidX = Math.max(0.02, w.voidX - P.voidRecede * dt)
  } else {
    const ratio = need > 0 ? w.energy / need : 1
    burnEnergy(w, w.energy)
    // 序盤は前進を弱める(初回採集が可能になる前に死なせない)
    const graceMul = P.graceTime > 0 ? Math.min(1, w.t / P.graceTime) : 1
    w.voidX += P.voidAdvance * dt * (1 - ratio) * graceMul
  }

  // プレイヤーを通り過ぎた光は「見送った」。飛び去り演出のため少しの間残す
  for (const m of w.motes) {
    if (!m.passed && m.z < -0.01) {
      m.passed = true
      if (m.kind !== 'noise') w.lost++
    }
  }
  w.motes = w.motes.filter((m) => m.z >= -0.25)

  // 完走(死と同フレームなら完走を優先=僅差は救う)
  if (w.t >= P.runDuration) {
    w.phase = 'clear'
    w.holdStart = null
    const inv = w.heatInvested + w.waveInvested
    w.result = {
      level: Math.round(w.worldLevel * 10) / 10,
      saved: w.saved,
      heatShare: inv > 0 ? w.heatInvested / inv : 0.5,
      deaths: w.deaths,
    }
    checkInvariants(w)
    return
  }

  // 熱的死
  if (w.voidX >= P.godX - P.deathMargin) {
    w.phase = 'dead'
    w.deaths++
    w.holdStart = null
    checkInvariants(w)
    return
  }

  // エフェクト寿命
  w.blooms = w.blooms.filter((b) => w.t - b.t0 < 1.2)
  w.flashes = w.flashes.filter((f) => w.t - f.t0 < 0.5)
  w.ripples = w.ripples.filter((r) => w.t - r.t0 < 0.9)

  checkInvariants(w)
}

// エネルギーを消費し、組成を比例して減らす(燃えた光は絵の具にならない)
function burnEnergy(w: World, amount: number): void {
  if (amount <= 0 || w.energy <= 0) return
  const f = Math.max(0, (w.energy - amount) / w.energy)
  w.energy *= f
  w.heat *= f
  w.wave *= f
  w.pulse *= f
  if (w.energy < 1e-9) {
    w.energy = 0
    w.heat = 0
    w.wave = 0
    w.pulse = 0
  }
}

export type TapResult = 'catch' | 'pulseCatch' | 'noiseCatch' | 'whiff' | 'full' | 'cooldown' | 'ignored'

// タップ=採集。位置不問: リング内で最も中心に近い粒を取る
export function tap(w: World): TapResult {
  if (w.phase !== 'run') return 'ignored'
  if (w.t - w.lastTap < P.recharge) {
    w.ripples.push({ t0: w.t, style: 'cooldown' }) // 再装填中でも必ず反応を返す
    return 'cooldown'
  }
  w.lastTap = w.t

  // 到達判定: z が 0(=プレイヤーに重なる)に近い粒を取る
  let best: Mote | null = null
  let bestD = Infinity
  for (const m of w.motes) {
    if (m.z < -0.01 || m.z > P.ringBand) continue
    const d = Math.abs(m.z)
    if (d < bestD) {
      best = m
      bestD = d
    }
  }
  if (!best) {
    w.flashes.push({ t0: w.t, kind: 'whiff' })
    w.ripples.push({ t0: w.t, style: 'whiff' })
    return 'whiff'
  }
  if (vesselFill(w) >= P.capacity) {
    w.flashes.push({ t0: w.t, kind: 'full' })
    w.ripples.push({ t0: w.t, style: 'full' })
    return 'full'
  }

  w.motes = w.motes.filter((m) => m !== best)
  let result: TapResult
  switch (best.kind) {
    case 'heat':
      w.heat += 1
      w.energy += 1
      w.saved++
      result = 'catch'
      break
    case 'wave':
      w.wave += 1
      w.energy += 1
      w.saved++
      result = 'catch'
      break
    case 'pulse': {
      const lit = pulseLit(w.t)
      const gain = lit ? P.pulseBonus : 1
      w.pulse += gain
      w.energy += gain
      w.saved++
      result = lit ? 'pulseCatch' : 'catch'
      break
    }
    case 'noise':
      w.noise++
      result = 'noiseCatch'
      break
  }
  w.flashes.push({ t0: w.t, kind: result === 'catch' ? 'catch' : (result as Flash['kind']) })
  w.ripples.push({ t0: w.t, style: best.kind }) // 成功波紋は取った粒の色
  return result
}

export interface ReleaseResult {
  amount: number
  purity: number
  resonant: boolean
}

// 長押し解放=放出。器の全量を世界に変換する。押し返し=量×純度×共鳴倍率
export function release(w: World): ReleaseResult | null {
  if (w.phase !== 'run') return null
  const fill = vesselFill(w)
  if (fill <= 0) return null
  const amount = w.energy
  const purity = fill > 0 ? w.energy / fill : 1
  const resonant = resoActive(w.t)
  const mult = resonant ? P.resoMult : 1
  w.voidX = Math.max(0.02, w.voidX - amount * P.releasePush * mult * purity)
  w.worldLevel += amount * purity * mult
  w.heatInvested += w.heat
  w.waveInvested += w.wave + w.pulse
  w.blooms.push({ t0: w.t, amount, purity, resonant })
  w.energy = 0
  w.heat = 0
  w.wave = 0
  w.pulse = 0
  w.noise = 0
  return { amount, purity, resonant }
}

function warnOnce(w: World, key: string, msg: string): void {
  if (!w.invariantKeys.has(key)) {
    w.invariantKeys.add(key)
    w.invariantLog.push(msg)
    console.warn('[invariant]', msg)
  }
}

// 自己診断: 物理的にありえない状態を検知する(目視に頼らない)
// 注: 実行中のパラメータ変更で合法に起きる状態(容量超過など)は違反にしない
function checkInvariants(w: World): void {
  if (w.energy < 0) warnOnce(w, 'energy-neg', `energy < 0: ${w.energy}`)
  const compSum = w.heat + w.wave + w.pulse
  if (Math.abs(compSum - w.energy) > 1e-6 * Math.max(1, w.energy))
    warnOnce(w, 'comp-sum', `composition ${compSum} != energy ${w.energy}`)
  if (w.noise < 0 || !Number.isInteger(w.noise)) warnOnce(w, 'noise-bad', `noise invalid: ${w.noise}`)
  if (w.voidX < 0 || w.voidX > 1) warnOnce(w, 'void-range', `voidX out of range: ${w.voidX}`)
  const nums = [w.voidX, w.energy, w.t, w.worldLevel, w.heatInvested, w.waveInvested]
  if (nums.some((n) => !Number.isFinite(n))) warnOnce(w, 'nan', 'non-finite number detected')
}

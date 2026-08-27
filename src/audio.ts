// 最小の手続き音。アタック強め・残響なし(手応え優先)。
let ctx: AudioContext | null = null

function ac(): AudioContext {
  if (!ctx) ctx = new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function beep(freq: number, dur: number, type: OscillatorType, peak: number, sweepTo?: number): void {
  const a = ac()
  const t0 = a.currentTime
  const osc = a.createOscillator()
  const gain = a.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t0)
  if (sweepTo != null) osc.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur)
  gain.gain.setValueAtTime(0.0001, t0)
  gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.005) // 即ピーク
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(gain).connect(a.destination)
  osc.start(t0)
  osc.stop(t0 + dur + 0.02)
}

export const sfx = {
  unlock(): void {
    ac() // 初回ユーザー操作で AudioContext を起こすだけ
  },
  catch(): void {
    beep(660, 0.09, 'sine', 0.12)
  },
  pulseCatch(): void {
    beep(660, 0.06, 'sine', 0.1)
    beep(990, 0.12, 'sine', 0.14)
  },
  noiseCatch(): void {
    beep(110, 0.16, 'square', 0.08)
  },
  whiff(): void {
    beep(220, 0.05, 'triangle', 0.04)
  },
  full(): void {
    beep(160, 0.08, 'square', 0.05)
  },
  release(amount: number): void {
    beep(220, 0.35, 'sine', Math.min(0.2, 0.08 + amount * 0.01), 880)
  },
  death(): void {
    beep(440, 0.8, 'sine', 0.16, 70)
  },
  clear(): void {
    beep(660, 0.15, 'sine', 0.12)
    setTimeout(() => beep(880, 0.15, 'sine', 0.12), 140)
    setTimeout(() => beep(1320, 0.3, 'sine', 0.12), 280)
  },
}

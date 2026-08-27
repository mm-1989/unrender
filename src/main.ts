import { P } from './params'
import { newWorld, startRun, tap, release, update, type Phase, type World } from './sim'
import { draw } from './render'
import { buildPanel } from './panel'
import { sfx } from './audio'

const canvas = document.getElementById('c') as HTMLCanvasElement
const ctx2d = canvas.getContext('2d')!
const panelEl = document.getElementById('panel') as HTMLElement

let world: World = newWorld()
let hudOn = true
let panelOn = false

// 押下は単一。入力源(pointer/key)と pointerId を記録し、同じ源の解放だけを受け付ける
interface Press {
  source: 'pointer' | 'key'
  pointerId: number | null
  startedPhase: Phase
  simT: number
}
let press: Press | null = null

function resize(): void {
  canvas.width = window.innerWidth * devicePixelRatio
  canvas.height = window.innerHeight * devicePixelRatio
  canvas.style.width = `${window.innerWidth}px`
  canvas.style.height = `${window.innerHeight}px`
  ctx2d.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
}
window.addEventListener('resize', resize)
resize()

buildPanel(panelEl)

function cancelPress(): void {
  press = null
  world.holdStart = null
}

function restart(): void {
  cancelPress()
  world = newWorld(world.deaths)
  startRun(world)
}

function pressStart(source: Press['source'], pointerId: number | null): void {
  sfx.unlock()
  if (press) return // 押下中の別入力は無視
  press = { source, pointerId, startedPhase: world.phase, simT: world.t }
  if (world.phase === 'run') world.holdStart = world.t
}

function pressEnd(source: Press['source'], pointerId: number | null): void {
  if (!press) return
  if (press.source !== source) return
  if (source === 'pointer' && press.pointerId !== pointerId) return
  const started = press.startedPhase
  const durSim = world.t - press.simT // 判定はsim時計(表示と一致させる)
  press = null
  world.holdStart = null

  if (started !== world.phase) return // 押下中に局面が変わった押しは無効

  if (world.phase === 'ready') {
    startRun(world)
    return
  }
  if (world.phase === 'dead' || world.phase === 'clear') {
    restart()
    return
  }
  if (world.phase === 'run') {
    if (durSim < P.holdThreshold) {
      const r = tap(world)
      if (r === 'catch') sfx.catch()
      else if (r === 'pulseCatch') sfx.pulseCatch()
      else if (r === 'noiseCatch') sfx.noiseCatch()
      else if (r === 'whiff') sfx.whiff()
      else if (r === 'full') sfx.full()
    } else {
      const r = release(world)
      if (r) sfx.release(r.amount)
      else sfx.whiff()
    }
  }
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault()
  pressStart('pointer', e.pointerId)
})
window.addEventListener('pointerup', (e) => pressEnd('pointer', e.pointerId))
window.addEventListener('pointercancel', () => cancelPress())
window.addEventListener('blur', () => cancelPress())

window.addEventListener('keydown', (e) => {
  if (e.repeat) return
  if (e.code === 'Space') {
    e.preventDefault()
    pressStart('key', null)
  } else if (e.key === 'p' || e.key === 'P') {
    panelOn = !panelOn
    panelEl.style.display = panelOn ? 'block' : 'none'
  } else if (e.key === 'h' || e.key === 'H') {
    hudOn = !hudOn
  } else if (e.key === 'r' || e.key === 'R') {
    restart()
  }
})
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') pressEnd('key', null)
})

let prevPhase: Phase = world.phase
let last = performance.now()

function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now

  update(world, dt)

  // 局面が変わったら押下中の入力を無効化(死亡中の指離しが誤って再走しないように)
  if (world.phase !== prevPhase) {
    if (prevPhase === 'run' && world.phase === 'dead') sfx.death()
    if (prevPhase === 'run' && world.phase === 'clear') sfx.clear()
    cancelPress()
    prevPhase = world.phase
  }

  draw(ctx2d, world, window.innerWidth, window.innerHeight, hudOn)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

// 検証スクリプト用のデバッグフック(製品では外す)
declare global {
  interface Window {
    __unrender: { world: () => World; P: typeof P; reset: () => void }
  }
}
window.__unrender = {
  world: () => world,
  P,
  reset: () => restart(),
}

// 全調整値の外出し。P は panel から実行中に書き換えられる(即時反映)。
// 製品版でも「プログラム=骨、パラメータ=筋肉」の原則を維持する。

export const P = {
  runDuration: 300, // 1ランの長さ(秒)
  godX: 0.32, // 虚無の死亡閾値(経済用。擬似3D化で位置の意味は廃止)
  ringBand: 0.05, // 到達判定窓の奥行き幅(z がこの範囲で採集可)
  recharge: 0.3, // 採集の再装填(秒)
  holdThreshold: 0.35, // これ以上押したら「放出」扱い(秒)
  capacity: 10, // 器(バッファ)の容量(個)
  spawnBase: 1.1, // 粒の基本出現間隔(秒)
  incomePerLevel: 0.06, // 世界レベル1あたりの出現加速率
  moteSpeed: 0.11, // 粒の接近速度(奥行き/秒。1.05→0 まで約9.5秒)
  noiseRatio: 0.18, // ノイズ粒の混入率
  waveNoiseAdd: 0.12, // 波(嵐)中のノイズ混入率の上乗せ
  pulseHz: 1.4, // 律の明滅周波数(Hz)
  pulseDuty: 0.32, // 律の点灯時間率
  pulseBonus: 2, // 律を点灯中に取ったときのエネルギー
  burnBase: 0.55, // 存在維持の基礎燃焼(エネルギー/秒)
  burnGrowth: 0.5, // 燃焼の毎分増加率
  voidRecede: 0.004, // 燃焼成立時の虚無後退(幅比/秒)
  voidAdvance: 0.03, // 燃料切れ時の虚無前進(幅比/秒)
  voidStart: 0.06, // 虚無の初期位置(幅比)
  graceTime: 12, // 序盤の猶予(秒)。虚無の前進がこの間は弱まる
  deathMargin: 0.02, // 神との距離がこれ以下で熱的死
  releasePush: 0.016, // 放出1エネルギーあたりの虚無押し返し(幅比)
  resoPeriod: 12, // 共鳴の周期(秒)
  resoWindow: 1.6, // 共鳴の有効時間(秒)
  resoMult: 1.6, // 共鳴中の放出倍率
  bgFlow: 0.55, // 床グリッドの流速(スピード感)
  bgWarp: 2.2, // 放射星の流速倍率
  wave1At: 80, // 第1波の開始(秒)
  wave1Len: 18, // 第1波の長さ(秒)
  wave1Mult: 2.1, // 第1波の燃焼倍率
  wave2At: 200, // 第2波の開始(秒)
  wave2Len: 24, // 第2波の長さ(秒)
  wave2Mult: 2.8, // 第2波の燃焼倍率
  waveSpawnMult: 2.4, // 波中の出現加速
}

export type ParamKey = keyof typeof P

export interface ParamDef {
  key: ParamKey
  label: string
  min: number
  max: number
  step: number
}

export const PARAM_DEFS: ParamDef[] = [
  { key: 'runDuration', label: 'ラン長(秒)', min: 30, max: 600, step: 10 },
  { key: 'recharge', label: '再装填(秒)', min: 0.05, max: 1, step: 0.05 },
  { key: 'holdThreshold', label: '長押し閾値(秒)', min: 0.15, max: 1, step: 0.05 },
  { key: 'capacity', label: '器の容量', min: 3, max: 30, step: 1 },
  { key: 'ringBand', label: '判定窓(奥行き)', min: 0.02, max: 0.12, step: 0.005 },
  { key: 'spawnBase', label: '出現間隔(秒)', min: 0.3, max: 3, step: 0.1 },
  { key: 'incomePerLevel', label: '収入加速/Lv', min: 0, max: 0.3, step: 0.01 },
  { key: 'moteSpeed', label: '接近速度', min: 0.04, max: 0.3, step: 0.01 },
  { key: 'noiseRatio', label: 'ノイズ率', min: 0, max: 0.6, step: 0.02 },
  { key: 'pulseHz', label: '律の明滅Hz', min: 0.5, max: 4, step: 0.1 },
  { key: 'pulseBonus', label: '律ボーナス', min: 1, max: 5, step: 1 },
  { key: 'burnBase', label: '基礎燃焼', min: 0.1, max: 2, step: 0.05 },
  { key: 'burnGrowth', label: '燃焼増加/分', min: 0, max: 2, step: 0.1 },
  { key: 'voidAdvance', label: '虚無前進速度', min: 0.005, max: 0.12, step: 0.005 },
  { key: 'graceTime', label: '序盤猶予(秒)', min: 0, max: 30, step: 1 },
  { key: 'voidRecede', label: '虚無後退速度', min: 0, max: 0.02, step: 0.001 },
  { key: 'releasePush', label: '放出押し返し', min: 0.004, max: 0.06, step: 0.002 },
  { key: 'resoPeriod', label: '共鳴周期(秒)', min: 4, max: 30, step: 1 },
  { key: 'resoWindow', label: '共鳴窓(秒)', min: 0.5, max: 5, step: 0.1 },
  { key: 'resoMult', label: '共鳴倍率', min: 1, max: 3, step: 0.1 },
  { key: 'bgFlow', label: '床の流速', min: 0.1, max: 1.5, step: 0.05 },
  { key: 'bgWarp', label: '星の流速', min: 0.5, max: 5, step: 0.1 },
  { key: 'wave1At', label: '第1波開始', min: 20, max: 200, step: 5 },
  { key: 'wave1Mult', label: '第1波倍率', min: 1, max: 5, step: 0.1 },
  { key: 'wave2At', label: '第2波開始', min: 100, max: 400, step: 5 },
  { key: 'wave2Mult', label: '第2波倍率', min: 1, max: 6, step: 0.1 },
  { key: 'waveSpawnMult', label: '波の出現加速', min: 1, max: 5, step: 0.1 },
]

export const P_DEFAULTS: Record<ParamKey, number> = { ...P }

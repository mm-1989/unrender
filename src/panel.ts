// パラメータ調整パネル。P を直接書き換え=即時反映。
import { P, PARAM_DEFS, P_DEFAULTS, type ParamKey } from './params'

export function buildPanel(root: HTMLElement): void {
  root.innerHTML = ''
  const title = document.createElement('div')
  title.className = 'panel-title'
  title.textContent = 'params (Pで開閉)'
  root.appendChild(title)

  const inputs = new Map<ParamKey, { range: HTMLInputElement; val: HTMLSpanElement }>()

  for (const def of PARAM_DEFS) {
    const row = document.createElement('label')
    row.className = 'panel-row'
    const name = document.createElement('span')
    name.textContent = def.label
    const val = document.createElement('span')
    val.className = 'panel-val'
    val.textContent = String(P[def.key])
    const range = document.createElement('input')
    range.type = 'range'
    range.min = String(def.min)
    range.max = String(def.max)
    range.step = String(def.step)
    range.value = String(P[def.key])
    range.addEventListener('input', () => {
      P[def.key] = Number(range.value)
      val.textContent = String(P[def.key])
    })
    row.append(name, range, val)
    root.appendChild(row)
    inputs.set(def.key, { range, val })
  }

  const btns = document.createElement('div')
  btns.className = 'panel-btns'

  const reset = document.createElement('button')
  reset.textContent = 'リセット'
  reset.addEventListener('click', () => {
    for (const def of PARAM_DEFS) {
      P[def.key] = P_DEFAULTS[def.key]
      const io = inputs.get(def.key)
      if (io) {
        io.range.value = String(P[def.key])
        io.val.textContent = String(P[def.key])
      }
    }
  })

  const dump = document.createElement('button')
  dump.textContent = 'JSON表示'
  dump.addEventListener('click', () => {
    out.value = JSON.stringify(P, null, 2)
    out.style.display = 'block'
    out.select()
  })

  btns.append(reset, dump)
  root.appendChild(btns)

  const out = document.createElement('textarea')
  out.className = 'panel-json'
  out.readOnly = true
  root.appendChild(out)
}

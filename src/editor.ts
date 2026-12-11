import { profiles, Spell } from './bowling'
import { clamp, defaultBall, lines, lengths, randomBall, type Delivery, type Style } from './simulation'

export function deliveryEditor() {
  const panel = document.querySelector<HTMLElement>('#settings')!
  const field = (id: string) => panel.querySelector<HTMLElement>(`#${id}`)!
  const input = (id: string) => panel.querySelector<HTMLInputElement>(`#${id}`)!
  const select = (id: string) => panel.querySelector<HTMLSelectElement>(`#${id}`)!
  const speed = input('speed'),
    line = select('line'),
    length = select('length')
  const lineCm = input('lineCm'),
    lengthCm = input('lengthCm')
  const style = select('style'),
    arm = select('arm'),
    movement = input('movement')
  const profile = select('profile')
  const spell = new Spell()
  let inSpell = false
  let preview = defaultBall
  for (const name of Object.keys(lines)) line.add(new Option(name, name))
  for (const name of Object.keys(lengths)) length.add(new Option(name, name))
  for (const name of Object.keys(profiles)) profile.add(new Option(name, name))
  line.add(new Option('Custom'))
  length.add(new Option('Custom'))

  function update() {
    field('value').textContent = speed.value
    speed.style.setProperty('--fill', `${(+speed.value - 60) / 0.9}%`)
    field('movement-panel').hidden = style.value === 'Pace'
    field('amount').textContent =
      `${Math.abs(+movement.value)} cm ${+movement.value < 0 ? 'off' : +movement.value > 0 ? 'leg' : ''}`
    field('description').textContent = profiles[profile.value].description
    field('count').textContent = `Next: ball ${profile.value === spell.profile ? spell.count + 1 : 1}`
    const chosen = profiles[profile.value]
    preview = inSpell
      ? { ...defaultBall, speed: chosen.speed, style: chosen.style, leftArm: chosen.leftArm }
      : custom()
  }
  function setMode(spells: boolean) {
    inSpell = spells
    field('custom-panel').hidden = field('shuffle').hidden = spells
    field('spell-panel').hidden = !spells
    field('spells').setAttribute('aria-pressed', String(spells))
    field('custom').setAttribute('aria-pressed', String(!spells))
    update()
  }
  function configure(d: Delivery) {
    speed.value = String(d.speed)
    line.value = d.line
    length.value = d.length
    lineCm.value = String(Math.round(lines[d.line] * 100))
    lengthCm.value = String(Math.round(lengths[d.length] * 100))
    style.value = d.style ?? 'Pace'
    arm.value = d.leftArm ? 'Left' : 'Right'
    movement.value = String(d.movement || -15)
    update()
  }
  const read = (input: HTMLInputElement) => clamp(Math.round(+input.value), +input.min, +input.max)
  function custom(): Delivery {
    const x = read(lineCm),
      z = read(lengthCm)
    return {
      speed: +speed.value,
      style: style.value as Style,
      leftArm: arm.value === 'Left',
      line: line.value === 'Custom' ? 'Middle' : (line.value as Delivery['line']),
      length: length.value === 'Custom' ? 'Good' : (length.value as Delivery['length']),
      lineCm: x,
      lengthCm: z,
      movement: style.value === 'Pace' ? 0 : +movement.value,
    }
  }
  const fine = panel.querySelector('details')!
  line.onchange = () => {
    if (line.value === 'Custom') fine.open = true
    else lineCm.value = String(Math.round(lines[line.value as Delivery['line']] * 100))
  }
  length.onchange = () => {
    if (length.value === 'Custom') fine.open = true
    else lengthCm.value = String(Math.round(lengths[length.value as Delivery['length']] * 100))
  }
  for (const [input, preset] of [
    [lineCm, line],
    [lengthCm, length],
  ] as const) {
    input.oninput = () => {
      preset.value = 'Custom'
    }
    input.onchange = () => {
      input.value = String(read(input))
    }
  }
  panel.oninput = update
  panel.onchange = (e) => {
    if (e.target instanceof HTMLSelectElement) e.target.blur()
    update()
  }
  field('shuffle').onclick = () => configure(randomBall())
  field('custom').onclick = () => setMode(false)
  field('spells').onclick = () => setMode(true)
  configure(defaultBall)
  return {
    get preview() {
      return preview
    },
    get inSpell() {
      return inSpell
    },
    next(): Delivery {
      if (!inSpell) return custom()
      const delivery = spell.next(profile.value)
      update()
      return delivery
    },
  }
}

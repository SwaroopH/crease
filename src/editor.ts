import { profiles, Spell } from './bowling'
import { settings } from './settings'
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
  const fine = panel.querySelector('details')!
  const spell = new Spell()
  let inSpell = false
  let preview = defaultBall
  for (const name of Object.keys(lines)) line.add(new Option(name, name))
  for (const name of Object.keys(lengths)) length.add(new Option(name, name))
  for (const name of Object.keys(profiles)) profile.add(new Option(name, name))
  line.add(new Option('Custom'))
  length.add(new Option('Custom'))

  function update(save = true) {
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
    // Preserve the editor, not the generated ball: Pace hides deviation and
    // a spell temporarily replaces the entire custom delivery.
    if (!save) return
    settings.save({
      inSpell,
      profile: profile.value,
      speed: +speed.value,
      style: style.value,
      arm: arm.value,
      movement: +movement.value,
      line: line.value,
      length: length.value,
      lineCm: read(lineCm),
      lengthCm: read(lengthCm),
      spellProfile: spell.profile,
      spellCount: spell.count,
      spellOffset: spell.offset,
    })
  }
  function setMode(spells: boolean, save = true) {
    inSpell = spells
    field('custom-panel').hidden = field('shuffle').hidden = spells
    field('spell-panel').hidden = !spells
    field('spells').setAttribute('aria-pressed', String(spells))
    field('custom').setAttribute('aria-pressed', String(!spells))
    update(save)
  }
  function configure(d: Delivery) {
    speed.value = String(d.speed)
    line.value = d.line
    length.value = d.length
    lineCm.value = String(Math.round(lines[d.line] * 100))
    lengthCm.value = String(Math.round(lengths[d.length] * 100))
    style.value = d.style ?? 'Pace'
    arm.value = d.leftArm ? 'Left' : 'Right'
    movement.value = String(d.movement ?? -15)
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
  configure(defaultBall)
  for (const control of [profile, style, arm, line, length]) {
    const choices = Array.from(control.options, (option) => option.value)
    control.value = settings.choice(control.id, choices, control.value)
  }
  for (const control of [speed, movement, lineCm, lengthCm]) {
    control.value = String(settings.integer(control.id, +control.min, +control.max, +control.value))
  }
  fine.open = settings.flag('fine')
  fine.ontoggle = () => settings.save({ fine: fine.open })
  function bindPreset(input: HTMLInputElement, preset: HTMLSelectElement, values: Record<string, number>) {
    const sync = () => {
      if (preset.value !== 'Custom') input.value = String(Math.round(values[preset.value] * 100))
    }
    sync()
    preset.onchange = () => {
      if (preset.value === 'Custom') fine.open = true
      else sync()
    }
    input.oninput = () => {
      preset.value = 'Custom'
    }
    input.onchange = () => {
      input.value = String(read(input))
    }
  }
  bindPreset(lineCm, line, lines)
  bindPreset(lengthCm, length, lengths)
  panel.oninput = (e) => {
    if (e.target instanceof HTMLInputElement) update()
  }
  panel.onchange = (e) => {
    if (e.target instanceof HTMLSelectElement) e.target.blur()
    update()
  }
  field('shuffle').onclick = () => {
    configure(randomBall())
    update()
  }
  field('custom').onclick = () => setMode(false)
  field('spells').onclick = () => setMode(true)
  spell.profile = settings.choice('spellProfile', Object.keys(profiles), '')
  if (spell.profile) {
    spell.count = settings.integer('spellCount', 0, Number.MAX_SAFE_INTEGER - 1, 0)
    spell.offset = settings.integer('spellOffset', 0, profiles[spell.profile].balls.length - 1, 0)
  }
  setMode(settings.flag('inSpell'), false)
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

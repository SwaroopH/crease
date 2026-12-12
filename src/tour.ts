import { settings } from './settings'

function steps() {
  const touch = matchMedia('(pointer: coarse)').matches
  const charge = settings.flag('chargeMode', true)
  const swing = touch ? 'Release the dial' : charge ? 'Release the mouse button' : 'Click the pitch'
  return [
    {
      target: 'delivery',
      title: 'Choose a delivery',
      text: 'In Delivery, try Custom at 90 km/h, Middle, Good. Change the line, length and movement to practise one shot, or pick Bowler spells for variety.',
    },
    {
      target: 'camera',
      title: 'Pick your view',
      text: 'High shows the full pitch. Shoulder puts you behind the batter. In TV view you face the batter, so aim down instead of up for a straight drive.',
    },
    {
      target: 'assists',
      title: 'Make the ball easier to read',
      text: 'Open Assists to mark the bounce, slow deliveries to 65% or widen the timing window. You can also automate footwork. Changes apply on the next ball.',
    },
    {
      target: 'feet',
      title: 'Plant your feet',
      text: touch
        ? 'When the run-up starts, drag the left pad up for a full ball, down for a short ball or sideways to line up. Lift to plant your feet. Tap the center to reset.'
        : 'During the run-up, hold W to step forward for a full ball or S to step back for a short ball. Move across with A or D. You can also drag the left pad.',
    },
    {
      target: 'field',
      title: 'Aim all the way around',
      text: touch
        ? 'Drag from the center of the right dial toward the gap. Keep your thumb down until you want to swing. Aim toward the bowler for a drive or behind you for a ramp.'
        : 'Move the mouse around the white dot on the batter. Aim toward the bowler for a drive, sideways for a square shot or behind you for a ramp. The dial shows your direction.',
    },
    {
      target: 'power-control',
      title: 'Set power and loft',
      text: touch
        ? 'The dial uses the power slider. Start at 65% for a forgiving swing. Tap Loft to hit over the infield, then tap it again to keep drives low.'
        : charge
          ? 'Hold the left mouse button on the pitch for up to 0.9 s to charge. For fixed power, turn off charging in Assists and use Q/E. Hold Shift at release or toggle Loft to hit high.'
          : 'Use Q/E or the slider for fixed power. Hold Shift when you click for a lofted shot, or toggle Loft to keep it on. Enable mouse charging in Assists to vary power by holding.',
    },
    {
      target: 'timing',
      title: 'Time your swing',
      text: `${swing} as the green ring meets the white circle, before the ball reaches the bat. You get one swing per ball.${settings.flag('ring', true) ? '' : ' Your ring is off. Turn it on in Assists.'}`,
    },
    {
      target: 'bowl',
      title: 'Play and review',
      text: 'Select Bowl ball or press Space to start. Check timing and potential runs after each shot. Choose Replay to inspect contact or Repeat ball to try again.',
    },
  ]
}

export function walkthrough(welcome: HTMLDialogElement, guide: HTMLDialogElement) {
  const tour = document.querySelector<HTMLDialogElement>('#tour')!
  const card = document.getElementById('tour-card')!
  const spot = document.getElementById('spotlight')!
  const back = document.getElementById('tour-back')!
  const next = document.getElementById('tour-next')!
  let pages: ReturnType<typeof steps>
  let index = 0

  function position() {
    if (!tour.open) return
    const { target } = pages[index]
    const { clientWidth: width, clientHeight: height } = tour
    const w = card.offsetWidth
    let top = 12
    let bottom = height - 12
    let x = (width - w) / 2
    let centerY = height / 2
    spot.hidden = target === 'timing'
    if (!spot.hidden) {
      const compact = document.getElementById('adjust')!.offsetWidth > 0
      const id = target === 'delivery' ? (compact ? 'adjust' : 'settings') : target
      const box = document.getElementById(id)!.getBoundingClientRect()
      Object.assign(spot.style, {
        left: `${box.left - 5}px`,
        top: `${box.top - 5}px`,
        width: `${box.width + 10}px`,
        height: `${box.height + 10}px`,
      })
      // Prefer the side next to the control, then stack on narrow screens.
      const gap = 24
      centerY = box.top + box.height / 2
      if (box.right + gap + w <= width - 12) x = box.right + gap
      else if (box.left - gap - w >= 12) x = box.left - gap - w
      else if (box.top > height - box.bottom) bottom = box.top - gap
      else top = box.bottom + gap
    }
    card.style.maxHeight = `${bottom - top}px`
    const h = card.offsetHeight
    card.style.left = `${x}px`
    card.style.top = `${Math.max(top, Math.min(centerY - h / 2, bottom - h))}px`
  }

  function show(step: number) {
    if (step === pages.length) return tour.close()
    index = step
    const page = pages[index]
    tour.dataset.target = page.target
    document.getElementById('tour-count')!.textContent = `Controls · ${index + 1} / ${pages.length}`
    document.getElementById('tour-title')!.textContent = page.title
    document.getElementById('tour-text')!.textContent = page.text
    back.hidden = index === 0
    card.scrollTop = 0
    next.textContent = index === pages.length - 1 ? 'Finish' : 'Next'
    if (back.hidden) next.focus()
    position()
  }
  function start() {
    pages = steps()
    tour.showModal()
    show(0)
  }
  next.onclick = () => show(index + 1)
  back.onclick = () => show(index - 1)
  document.getElementById('tour-skip')!.onclick = () => tour.close()
  tour.onkeydown = (event) => {
    if (event.key === 'ArrowLeft' && index > 0) show(index - 1)
    if (event.key === 'ArrowRight') show(index + 1)
  }
  tour.onclose = () => settings.save({ tourSeen: true })
  const observer = new ResizeObserver(position)
  observer.observe(tour)
  observer.observe(card)
  document.getElementById('start-tour')!.onclick = () => {
    guide.close()
    start()
  }
  if (!settings.flag('tourSeen')) {
    if (welcome.open) welcome.addEventListener('close', start, { once: true })
    else start()
  }
  return tour
}

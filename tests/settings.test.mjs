import assert from 'node:assert/strict'
import test from 'node:test'
import { playerNameLimit, preferences } from '../src/settings.ts'

test('a first visit, saved name and returning guest are distinct', () => {
  let data = null
  const store = () => ({
    getItem: () => data,
    setItem: (_, value) => (data = value),
  })
  const first = preferences(store)
  assert.equal(first.playerName(), undefined)
  first.save({ playerName: '  Asha Rao  ', loft: true })
  const returning = preferences(store)
  assert.equal(returning.playerName(), 'Asha Rao')
  returning.save({ playerName: '' })
  const guest = preferences(store)
  assert.equal(guest.playerName(), '')
  assert.equal(guest.flag('loft'), true)
  for (const playerName of [false, 42, 'x'.repeat(playerNameLimit + 1)]) {
    guest.save({ playerName })
    assert.equal(preferences(store).playerName(), undefined)
  }
})

test('independent edits survive a reload, including zero and false', () => {
  const data = new Map()
  const store = () => ({
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  })
  const settings = preferences(store)
  settings.save({ camera: 'tv', movement: 0, ring: false })
  settings.save({ replayCamera: 'side', muted: true })
  const restored = preferences(store)
  assert.equal(restored.choice('camera', ['high', 'tv'], 'high'), 'tv')
  assert.equal(restored.choice('replayCamera', ['side', 'tv'], 'tv'), 'side')
  assert.equal(restored.integer('movement', -40, 40, -15), 0)
  assert.equal(restored.flag('ring', true), false)
  assert.equal(restored.flag('muted'), true)
})

test('invalid saved fields fall back individually', () => {
  const settings = preferences(() => ({
    getItem: () => JSON.stringify({ speed: 500, camera: 'side', ring: 'false', muted: true }),
  }))
  assert.equal(settings.integer('speed', 60, 150, 90), 90)
  assert.equal(settings.choice('camera', ['high', 'tv', 'shoulder'], 'high'), 'high')
  assert.equal(settings.flag('ring', true), true)
  assert.equal(settings.flag('muted'), true)
})

test('malformed, blocked or full storage still permits session changes', () => {
  const fail = () => {
    throw new Error('Storage unavailable')
  }
  for (const store of [fail, () => ({ getItem: () => '{', setItem: fail })]) {
    const settings = preferences(store)
    assert.equal(settings.flag('slow'), false)
    settings.save({ slow: true, playerName: 'Mira' })
    assert.equal(settings.playerName(), 'Mira')
    assert.equal(settings.flag('slow'), true)
  }
})

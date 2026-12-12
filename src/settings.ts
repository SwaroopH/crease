const key = 'crease.settings.v1'
export const playerNameLimit = 24

type Store = () => Pick<Storage, 'getItem' | 'setItem'>

function load(store: Store): Record<string, unknown> {
  try {
    const data = JSON.parse(store().getItem(key) ?? 'null')
    if (data && typeof data === 'object' && !Array.isArray(data)) return data
  } catch {
    // A blocked store or malformed save should not prevent play.
  }
  return {}
}

export function preferences(store: Store = () => window.localStorage) {
  const saved = load(store)
  return {
    // An empty name is an explicit guest choice; no name means first visit.
    playerName() {
      const name = saved.playerName
      if (typeof name === 'string' && name.length <= playerNameLimit) return name.trim()
    },
    flag(name: string, fallback = false) {
      const value = saved[name]
      return typeof value === 'boolean' ? value : fallback
    },
    choice<const T extends string>(name: string, options: readonly T[], fallback: T): T {
      const value = saved[name]
      return options.find((option) => option === value) ?? fallback
    },
    integer(name: string, min: number, max: number, fallback: number) {
      const value = saved[name]
      return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max
        ? value
        : fallback
    },
    save(changes: Record<string, string | boolean | number>) {
      if (Object.entries(changes).every(([name, value]) => saved[name] === value)) return
      Object.assign(saved, changes)
      try {
        store().setItem(key, JSON.stringify(saved))
      } catch {
        // Keep the current session usable even when storage is full or disabled.
      }
    },
  }
}

export const settings = preferences()

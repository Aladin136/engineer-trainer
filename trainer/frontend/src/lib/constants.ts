export const DIRECTION_META: Record<string, { color: string; gradient: string; ring: string; badge: string; textColor: string }> = {
  java: {
    color: 'amber',
    gradient: 'from-amber-500 to-orange-500',
    ring: '#f59e0b',
    badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
    textColor: 'text-amber-400',
  },
  go: {
    color: 'cyan',
    gradient: 'from-cyan-500 to-teal-500',
    ring: '#06b6d4',
    badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
    textColor: 'text-cyan-400',
  },
  architecture: {
    color: 'violet',
    gradient: 'from-violet-500 to-purple-500',
    ring: '#8b5cf6',
    badge: 'bg-violet-500/20 text-violet-300 border-violet-500/30',
    textColor: 'text-violet-400',
  },
  tools: {
    color: 'emerald',
    gradient: 'from-emerald-500 to-green-500',
    ring: '#10b981',
    badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
    textColor: 'text-emerald-400',
  },
  algorithms: {
    color: 'rose',
    gradient: 'from-rose-500 to-pink-500',
    ring: '#f43f5e',
    badge: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
    textColor: 'text-rose-400',
  },
  trends: {
    color: 'blue',
    gradient: 'from-blue-500 to-indigo-500',
    ring: '#3b82f6',
    badge: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
    textColor: 'text-blue-400',
  },
}

export const LEVEL_NAMES: Record<number, string> = {
  1: 'Junior',
  2: 'Middle',
  3: 'Senior I',
  4: 'Senior II',
  5: 'Senior III',
  6: 'Lead',
  7: 'Principal',
  8: 'Staff',
  9: 'Architect',
  10: 'Distinguished',
}

export function getLevelName(level: number): string {
  return LEVEL_NAMES[level] ?? `Level ${level}`
}

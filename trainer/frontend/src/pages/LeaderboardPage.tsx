import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Trophy, Crown, Medal } from 'lucide-react'
import { getLeaderboard } from '../api/progress'
import type { LeaderboardEntry } from '../lib/types'
import { useAuth } from '../context/AuthContext'

export default function LeaderboardPage() {
  const { user } = useAuth()
  const [entries, setEntries] = useState<LeaderboardEntry[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getLeaderboard()
      .then(setEntries)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const rankIcon = (rank: number) => {
    if (rank === 1) return <Crown className="w-5 h-5 text-amber-400" />
    if (rank === 2) return <Medal className="w-5 h-5 text-gray-400" />
    if (rank === 3) return <Medal className="w-5 h-5 text-amber-700" />
    return <span className="text-sm font-bold w-5 text-center" style={{ color: 'var(--text-muted)' }}>{rank}</span>
  }

  const rowStyle = (rank: number): React.CSSProperties => {
    if (rank === 1) return { backgroundColor: 'rgba(245,158,11,0.06)', borderColor: 'rgba(245,158,11,0.22)' }
    if (rank === 2) return { backgroundColor: 'rgba(148,163,184,0.05)', borderColor: 'rgba(148,163,184,0.15)' }
    if (rank === 3) return { backgroundColor: 'rgba(180,83,9,0.05)', borderColor: 'rgba(180,83,9,0.15)' }
    return { backgroundColor: 'var(--surface)', borderColor: 'var(--border-soft)' }
  }

  return (
    <div className="max-w-2xl mx-auto px-4 md:px-8 py-8">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center gap-3 mb-8"
      >
        <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center">
          <Trophy className="w-5 h-5 text-amber-400" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold" style={{ color: 'var(--text-primary)' }}>Лидерборд</h1>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Топ участников по XP</p>
        </div>
      </motion.div>

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="w-8 h-8 border-2 border-amber-500/30 border-t-amber-500 rounded-full animate-spin" />
        </div>
      ) : (
        <div className="space-y-2">
          {entries.map((entry, i) => {
            const isMe = entry.displayName === user?.displayName
            return (
              <motion.div
                key={entry.rank}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                className={`flex items-center gap-4 p-4 rounded-2xl border transition-all ${isMe ? 'ring-1 ring-indigo-500/40' : ''}`}
                style={rowStyle(entry.rank)}
              >
                <div className="w-6 flex items-center justify-center shrink-0">
                  {rankIcon(entry.rank)}
                </div>

                {/* Avatar */}
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${
                    entry.rank <= 3
                      ? 'bg-gradient-to-br from-amber-500 to-orange-600 text-white'
                      : ''
                  }`}
                  style={entry.rank > 3 ? { backgroundColor: 'var(--surface-3)', color: 'var(--text-secondary)' } : {}}
                >
                  {entry.displayName.charAt(0).toUpperCase()}
                </div>

                {/* Name + level */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className={`font-semibold truncate ${isMe ? 'text-indigo-300' : ''}`}
                      style={!isMe ? { color: 'var(--text-primary)' } : {}}
                    >
                      {entry.displayName}
                      {isMe && <span className="ml-1 text-xs text-indigo-400">(Вы)</span>}
                    </p>
                  </div>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Ур. {entry.level}</p>
                </div>

                {/* XP */}
                <div className="text-right shrink-0">
                  <p className="font-bold" style={{ color: 'var(--text-primary)' }}>{entry.xp.toLocaleString()}</p>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>XP</p>
                </div>
              </motion.div>
            )
          })}

          {entries.length === 0 && (
            <div className="text-center py-20" style={{ color: 'var(--text-muted)' }}>
              Лидерборд пока пуст. Будь первым!
            </div>
          )}
        </div>
      )}
    </div>
  )
}

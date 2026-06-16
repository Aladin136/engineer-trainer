import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { Trophy, RefreshCw, TrendingUp } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { getDirections } from '../api/directions'
import { getProgress } from '../api/progress'
import type { Direction, UserProgress } from '../lib/types'
import DirectionCard from '../components/DirectionCard'
import AchievementBadge from '../components/AchievementBadge'
import ProgressRing from '../components/ProgressRing'

export default function DashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [directions, setDirections] = useState<Direction[]>([])
  const [progress, setProgress] = useState<UserProgress | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([getDirections(), getProgress()])
      .then(([dirs, prog]) => {
        setDirections(dirs)
        setProgress(prog)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (!user) return null

  const xpPct = progress?.levelProgressPct ?? (user.xp % 1000) / 10
  const recentAchievements = progress?.achievements.filter(a => a.unlockedAt).slice(0, 5) ?? []
  const levelLabel = user.levelTitle || `Уровень ${user.level}`

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 py-8">
      {/* Hero header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8 rounded-2xl backdrop-blur-sm p-6 md:p-8 overflow-hidden relative"
        style={{
          background: 'linear-gradient(135deg, rgba(67,56,202,0.18) 0%, var(--surface) 100%)',
          border: '1px solid var(--border-soft)',
        }}
      >
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-600/10 rounded-full blur-3xl" />
          <div className="absolute bottom-0 left-20 w-48 h-48 bg-purple-600/8 rounded-full blur-3xl" />
        </div>
        <div className="relative flex flex-col sm:flex-row items-start sm:items-center gap-6">
          {/* Avatar + level ring */}
          <div className="relative">
            <ProgressRing pct={xpPct} size={80} stroke={5} color="#6366f1">
              <div className="w-14 h-14 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-xl font-bold text-white">
                {user.displayName.charAt(0).toUpperCase()}
              </div>
            </ProgressRing>
          </div>

          {/* Info */}
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-3 mb-1">
              <h1 className="text-2xl font-extrabold" style={{ color: 'var(--text-primary)' }}>
                {user.displayName}
              </h1>
              <span className="px-3 py-0.5 rounded-full text-xs font-bold bg-indigo-500/20 border border-indigo-500/30 text-indigo-300">
                Ур. {user.level} · {levelLabel}
              </span>
            </div>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                {progress?.totalXp ?? user.xp} XP
              </span>
              <span style={{ color: 'var(--text-muted)' }}>·</span>
              <span className="text-sm text-orange-400 font-medium">
                🔥 {user.streakCount} день стрик
              </span>
              {progress && (
                <>
                  <span style={{ color: 'var(--text-muted)' }}>·</span>
                  <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                    Рекорд: {progress.longestStreak} дн.
                  </span>
                </>
              )}
            </div>
            {/* XP Bar */}
            <div className="max-w-sm">
              <div className="flex justify-between text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
                <span>{progress?.totalXp ?? user.xp} XP</span>
                <span>+{progress?.xpToNext ?? '—'} до след. уровня</span>
              </div>
              <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--surface-3)' }}>
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500"
                  initial={{ width: 0 }}
                  animate={{ width: `${xpPct}%` }}
                  transition={{ duration: 1, ease: 'easeOut', delay: 0.3 }}
                />
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-col gap-2 shrink-0">
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => navigate('/direction/java')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-sm font-semibold shadow-lg"
            >
              <RefreshCw className="w-4 h-4" />
              Повторить слабые
            </motion.button>
            <button
              onClick={() => navigate('/leaderboard')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all hover:brightness-110"
              style={{
                border: '1px solid var(--border-soft)',
                backgroundColor: 'var(--surface-2)',
                color: 'var(--text-secondary)',
              }}
            >
              <Trophy className="w-4 h-4 text-amber-400" />
              Лидерборд
            </button>
          </div>
        </div>
      </motion.div>

      {/* Directions grid */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <TrendingUp className="w-5 h-5 text-indigo-400" />
            Направления
          </h2>
          <button
            onClick={() => navigate('/profile')}
            className="text-sm text-indigo-400 hover:text-indigo-300 transition-colors"
          >
            Весь прогресс →
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-44 rounded-2xl animate-pulse"
                style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border-soft)' }}
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {directions.map((dir, i) => (
              <DirectionCard key={dir.id} direction={dir} index={i} />
            ))}
          </div>
        )}
      </div>

      {/* Recent achievements */}
      {recentAchievements.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="rounded-2xl p-6"
          style={{ border: '1px solid var(--border-soft)', backgroundColor: 'var(--surface)' }}
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
              Последние достижения
            </h2>
            <button
              onClick={() => navigate('/profile')}
              className="text-sm text-indigo-400 hover:text-indigo-300"
            >
              Все →
            </button>
          </div>
          <div className="flex flex-wrap gap-6">
            {recentAchievements.map(a => (
              <AchievementBadge key={a.id} achievement={a} size="md" />
            ))}
          </div>
        </motion.div>
      )}
    </div>
  )
}

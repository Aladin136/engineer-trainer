import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  RadarChart, PolarGrid, PolarAngleAxis, Radar
} from 'recharts'
import { getProgress } from '../api/progress'
import type { UserProgress } from '../lib/types'
import AchievementBadge from '../components/AchievementBadge'
import ProgressRing from '../components/ProgressRing'
import { DIRECTION_META } from '../lib/constants'
import { useAuth } from '../context/AuthContext'
import { Flame, Award, Target, BarChart3 } from 'lucide-react'

export default function ProfilePage() {
  const { user } = useAuth()
  const [progress, setProgress] = useState<UserProgress | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getProgress()
      .then(setProgress)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (!user) return null

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
      </div>
    )
  }

  const levelLabel = user.levelTitle || progress?.levelTitle || `Уровень ${user.level}`

  const radarData = progress?.byDirection.map(d => ({
    subject: d.title,
    value: Math.round(d.progressPct),
    fullMark: 100,
  })) ?? []

  const activityData = progress?.recentActivity ?? []
  const unlockedAchievements = progress?.achievements.filter(a => a.unlockedAt) ?? []
  const lockedAchievements = progress?.achievements.filter(a => !a.unlockedAt) ?? []

  const surfaceCard = {
    borderRadius: '1rem',
    border: '1px solid var(--border-soft)',
    backgroundColor: 'var(--surface)',
    padding: '1.5rem',
  }

  return (
    <div className="max-w-5xl mx-auto px-4 md:px-8 py-8 space-y-6">
      <motion.h1
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-2xl font-extrabold"
        style={{ color: 'var(--text-primary)' }}
      >
        Мой прогресс
      </motion.h1>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { icon: <Target className="w-5 h-5 text-indigo-400" />, label: 'Уровень', value: `${user.level} · ${levelLabel}` },
          { icon: <BarChart3 className="w-5 h-5 text-amber-400" />, label: 'Всего XP', value: progress?.totalXp ?? user.xp },
          { icon: <Flame className="w-5 h-5 text-orange-400" />, label: 'Стрик', value: `${progress?.streakCount ?? user.streakCount} дн.` },
          { icon: <Award className="w-5 h-5 text-purple-400" />, label: 'Достижений', value: `${unlockedAchievements.length}/${(progress?.achievements.length ?? 0)}` },
        ].map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="rounded-2xl p-4"
            style={{ border: '1px solid var(--border-soft)', backgroundColor: 'var(--surface)' }}
          >
            <div className="flex items-center gap-2 mb-2">
              {card.icon}
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{card.label}</span>
            </div>
            <p className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>{card.value}</p>
          </motion.div>
        ))}
      </div>

      {/* XP Progress */}
      {progress && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          style={surfaceCard}
        >
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-bold" style={{ color: 'var(--text-primary)' }}>Прогресс уровня</h2>
            <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              {progress.xpToNext} XP до следующего
            </span>
          </div>
          <div className="h-3 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--surface-3)' }}>
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500"
              initial={{ width: 0 }}
              animate={{ width: `${progress.levelProgressPct}%` }}
              transition={{ duration: 1, ease: 'easeOut' }}
            />
          </div>
          <div className="flex justify-between text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            <span>Ур. {user.level}</span>
            <span>{Math.round(progress.levelProgressPct)}%</span>
            <span>Ур. {user.level + 1}</span>
          </div>
        </motion.div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Activity chart */}
        {activityData.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            style={surfaceCard}
          >
            <h2 className="font-bold mb-4" style={{ color: 'var(--text-primary)' }}>XP по дням</h2>
            <ResponsiveContainer width="100%" height={180}>
              <AreaChart data={activityData}>
                <defs>
                  <linearGradient id="xpGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis hide />
                <Tooltip
                  contentStyle={{
                    background: 'var(--surface-2)',
                    border: '1px solid var(--border-soft)',
                    borderRadius: 12,
                    color: 'var(--text-primary)',
                    fontSize: 12,
                  }}
                  labelStyle={{ color: 'var(--text-muted)' }}
                />
                <Area type="monotone" dataKey="xp" stroke="#6366f1" strokeWidth={2} fill="url(#xpGrad)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </motion.div>
        )}

        {/* Direction radar */}
        {radarData.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
            style={surfaceCard}
          >
            <h2 className="font-bold mb-4" style={{ color: 'var(--text-primary)' }}>Прогресс по направлениям</h2>
            <ResponsiveContainer width="100%" height={180}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="rgba(255,255,255,0.07)" />
                <PolarAngleAxis dataKey="subject" tick={{ fill: '#64748b', fontSize: 10 }} />
                <Radar name="Прогресс" dataKey="value" stroke="#6366f1" fill="#6366f1" fillOpacity={0.15} strokeWidth={2} />
              </RadarChart>
            </ResponsiveContainer>
          </motion.div>
        )}
      </div>

      {/* Direction progress list */}
      {progress?.byDirection && progress.byDirection.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          style={surfaceCard}
        >
          <h2 className="font-bold mb-4" style={{ color: 'var(--text-primary)' }}>По направлениям</h2>
          <div className="space-y-4">
            {progress.byDirection.map((d, i) => {
              const m = DIRECTION_META[d.slug] ?? DIRECTION_META.java
              return (
                <div key={d.slug} className="flex items-center gap-4">
                  <ProgressRing pct={d.progressPct} size={40} stroke={3} color={m.ring}>
                    <span className="text-[9px] font-bold" style={{ color: m.ring }}>
                      {Math.round(d.progressPct)}
                    </span>
                  </ProgressRing>
                  <div className="flex-1">
                    <div className="flex justify-between text-sm mb-1">
                      <span className="font-medium" style={{ color: 'var(--text-secondary)' }}>{d.title}</span>
                      <span style={{ color: 'var(--text-muted)' }}>{d.masteredCount}/{d.totalQuestions}</span>
                    </div>
                    <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--surface-3)' }}>
                      <motion.div
                        className={`h-full rounded-full bg-gradient-to-r ${m.gradient}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${d.progressPct}%` }}
                        transition={{ delay: 0.4 + i * 0.06, duration: 0.7 }}
                      />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </motion.div>
      )}

      {/* Achievements */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        style={surfaceCard}
      >
        <h2 className="font-bold mb-6" style={{ color: 'var(--text-primary)' }}>Достижения</h2>
        {unlockedAchievements.length > 0 && (
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: 'var(--text-muted)' }}>
              Разблокировано
            </p>
            <div className="flex flex-wrap gap-4">
              {unlockedAchievements.map(a => (
                <AchievementBadge key={a.id} achievement={a} size="md" />
              ))}
            </div>
          </div>
        )}
        {lockedAchievements.length > 0 && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: 'var(--text-muted)' }}>
              Заблокировано
            </p>
            <div className="flex flex-wrap gap-4">
              {lockedAchievements.map(a => (
                <AchievementBadge key={a.id} achievement={a} size="md" showProgress />
              ))}
            </div>
          </div>
        )}
        {progress?.achievements.length === 0 && (
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Пока нет достижений. Начни отвечать на вопросы!
          </p>
        )}
      </motion.div>
    </div>
  )
}

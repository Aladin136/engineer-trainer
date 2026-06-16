import React from 'react'
import { motion } from 'framer-motion'
import type { Achievement } from '../lib/types'

interface AchievementBadgeProps {
  achievement: Achievement
  size?: 'sm' | 'md' | 'lg'
  showProgress?: boolean
}

export default function AchievementBadge({
  achievement,
  size = 'md',
  showProgress = false,
}: AchievementBadgeProps) {
  const unlocked = !!achievement.unlockedAt
  const sizeClasses = {
    sm: 'w-10 h-10 text-xl',
    md: 'w-14 h-14 text-2xl',
    lg: 'w-20 h-20 text-4xl',
  }

  return (
    <motion.div
      whileHover={{ scale: 1.05 }}
      className="flex flex-col items-center gap-2"
      title={`${achievement.title}: ${achievement.description}`}
    >
      <div
        className={`${sizeClasses[size]} rounded-2xl flex items-center justify-center border transition-all duration-300 ${
          unlocked
            ? 'bg-gradient-to-br from-amber-500/20 to-yellow-500/10 border-amber-500/40 shadow-[0_0_20px_rgba(245,158,11,0.2)]'
            : 'bg-gray-900/50 border-gray-700/40 grayscale opacity-40'
        }`}
      >
        <span>{achievement.icon}</span>
      </div>
      {size !== 'sm' && (
        <div className="text-center">
          <p className={`text-xs font-semibold leading-tight ${unlocked ? 'text-gray-200' : 'text-gray-600'}`}>
            {achievement.title}
          </p>
          {showProgress && !unlocked && achievement.maxProgress !== undefined && (
            <div className="mt-1 w-full h-1 rounded-full bg-gray-800">
              <div
                className="h-full rounded-full bg-indigo-500"
                style={{ width: `${((achievement.progress ?? 0) / achievement.maxProgress) * 100}%` }}
              />
            </div>
          )}
          {showProgress && !unlocked && (
            <p className="text-[10px] text-gray-600 mt-0.5">
              {achievement.progress ?? 0}/{achievement.maxProgress ?? '?'}
            </p>
          )}
        </div>
      )}
    </motion.div>
  )
}

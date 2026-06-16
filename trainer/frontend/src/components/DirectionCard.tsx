import React from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import {
  Coffee, Zap, Network, Wrench, Binary, TrendingUp
} from 'lucide-react'
import type { Direction } from '../lib/types'
import { DIRECTION_META } from '../lib/constants'
import ProgressRing from './ProgressRing'

const ICON_MAP: Record<string, React.ElementType> = {
  java: Coffee,
  go: Zap,
  architecture: Network,
  tools: Wrench,
  algorithms: Binary,
  trends: TrendingUp,
}

interface DirectionCardProps {
  direction: Direction
  index: number
}

export default function DirectionCard({ direction, index }: DirectionCardProps) {
  const navigate = useNavigate()
  const meta = DIRECTION_META[direction.slug] ?? DIRECTION_META.java
  const Icon = ICON_MAP[direction.slug] ?? Zap

  return (
    <motion.button
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.07, type: 'spring', stiffness: 200, damping: 20 }}
      whileHover={{ y: -4, scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      onClick={() => navigate(`/direction/${direction.slug}`)}
      className="group relative w-full text-left p-5 rounded-2xl backdrop-blur-sm transition-all duration-300 overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      style={{
        backgroundColor: 'var(--surface)',
        border: '1px solid var(--border-soft)',
      }}
    >
      {/* Gradient glow on hover */}
      <div
        className={`absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-gradient-to-br ${meta.gradient} blur-2xl scale-150`}
        style={{ opacity: 0, transition: 'opacity 0.5s' }}
        aria-hidden
      />

      {/* Top row */}
      <div className="flex items-start justify-between mb-4">
        <div
          className={`w-11 h-11 rounded-xl flex items-center justify-center bg-gradient-to-br ${meta.gradient} shadow-lg group-hover:scale-110 transition-transform duration-200`}
        >
          <Icon className="w-5 h-5 text-white" />
        </div>
        <ProgressRing
          pct={direction.progressPct}
          size={52}
          stroke={4}
          color={meta.ring}
        >
          <span className="text-[11px] font-bold" style={{ color: meta.ring }}>
            {Math.round(direction.progressPct)}%
          </span>
        </ProgressRing>
      </div>

      {/* Title & description */}
      <h3 className="font-bold text-base leading-snug" style={{ color: 'var(--text-primary)' }}>
        {direction.title}
      </h3>
      <p className="text-xs mt-1 line-clamp-2 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
        {direction.description}
      </p>

      {/* Stats */}
      <div className="mt-4 flex items-center gap-3 text-xs">
        <span style={{ color: 'var(--text-muted)' }}>
          <span className={`font-semibold ${meta.textColor}`}>{direction.masteredCount}</span>
          /{direction.totalQuestions} освоено
        </span>
        <span style={{ color: 'var(--border-soft)' }}>•</span>
        <span style={{ color: 'var(--text-muted)' }}>
          <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>{direction.answeredCount}</span> отвечено
        </span>
      </div>

      {/* Progress bar */}
      <div className="mt-3 h-1 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--surface-3)' }}>
        <motion.div
          className={`h-full rounded-full bg-gradient-to-r ${meta.gradient}`}
          initial={{ width: 0 }}
          animate={{ width: `${direction.progressPct}%` }}
          transition={{ delay: index * 0.07 + 0.3, duration: 0.8, ease: 'easeOut' }}
        />
      </div>
    </motion.button>
  )
}

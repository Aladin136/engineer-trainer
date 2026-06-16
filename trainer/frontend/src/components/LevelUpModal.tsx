import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Star, X } from 'lucide-react'

interface LevelUpModalProps {
  level: number
  levelTitle: string
  visible: boolean
  onClose: () => void
}

const CONFETTI_COLORS = ['#f59e0b', '#6366f1', '#10b981', '#f43f5e', '#06b6d4', '#8b5cf6']

function Particle({ color, delay }: { color: string; delay: number }) {
  const x = (Math.random() - 0.5) * 300
  const y = (Math.random() - 0.5) * 300
  return (
    <motion.div
      className="absolute w-2 h-2 rounded-full pointer-events-none"
      style={{ background: color, top: '50%', left: '50%' }}
      initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
      animate={{ x, y, opacity: 0, scale: 0.3 }}
      transition={{ duration: 1.2, delay, ease: 'easeOut' }}
    />
  )
}

export default function LevelUpModal({ level, levelTitle, visible, onClose }: LevelUpModalProps) {
  const particles = Array.from({ length: 24 }, (_, i) => ({
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    delay: i * 0.03,
  }))

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            className="relative z-10 text-center px-12 py-10 rounded-3xl border border-indigo-500/40 shadow-[0_0_60px_rgba(99,102,241,0.4)]"
            style={{ backgroundColor: 'var(--surface)' }}
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          >
            <div className="relative inline-block">
              {particles.map((p, i) => (
                <Particle key={i} color={p.color} delay={p.delay} />
              ))}
              <motion.div
                animate={{ rotate: [0, 10, -10, 10, 0] }}
                transition={{ duration: 0.5, delay: 0.3 }}
              >
                <Star className="w-16 h-16 text-amber-400 mx-auto mb-4 drop-shadow-[0_0_20px_rgba(251,191,36,0.8)]" />
              </motion.div>
            </div>
            <h2 className="text-4xl font-extrabold mt-2" style={{ color: 'var(--text-primary)' }}>
              Уровень {level}!
            </h2>
            <p className="text-xl text-indigo-300 mt-1 font-semibold">
              {levelTitle || `Уровень ${level}`}
            </p>
            <p className="mt-3 text-sm" style={{ color: 'var(--text-muted)' }}>
              Продолжай в том же духе!
            </p>
            <button
              onClick={onClose}
              className="mt-6 px-8 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl transition-all duration-200 hover:scale-105"
            >
              Продолжить
            </button>
            <button
              onClick={onClose}
              className="absolute top-3 right-3 hover:text-gray-300 transition-colors"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="w-5 h-5" />
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

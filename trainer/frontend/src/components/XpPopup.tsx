import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'

interface XpPopupProps {
  xp: number
  visible: boolean
}

export default function XpPopup({ xp, visible }: XpPopupProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="xp-popup"
          initial={{ opacity: 1, y: 0, scale: 0.8 }}
          animate={{ opacity: 0, y: -80, scale: 1.2 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
          className="pointer-events-none fixed z-50 select-none"
          style={{ top: '50%', left: '50%', transform: 'translate(-50%,-50%)' }}
        >
          <span className="text-3xl font-extrabold text-amber-400 drop-shadow-[0_0_12px_rgba(251,191,36,0.8)]">
            +{xp} XP
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

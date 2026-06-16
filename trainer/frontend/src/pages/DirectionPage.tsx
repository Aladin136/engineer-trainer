import { useEffect, useState } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, BookOpen, Zap, CheckCircle } from 'lucide-react'
import { getQuestions } from '../api/directions'
import type { Question, AttemptResult } from '../lib/types'
import { DIRECTION_META } from '../lib/constants'
import QuestionCard from '../components/QuestionCard'

export default function DirectionPage() {
  const { slug = '' } = useParams<{ slug: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  const mode = (searchParams.get('mode') as 'study' | 'quiz') ?? 'study'
  const [questions, setQuestions] = useState<Question[]>([])
  const [current, setCurrent] = useState(0)
  const [loading, setLoading] = useState(true)
  const [results, setResults] = useState<AttemptResult[]>([])
  const [done, setDone] = useState(false)

  const meta = DIRECTION_META[slug] ?? DIRECTION_META.java

  useEffect(() => {
    setLoading(true)
    setDone(false)
    setCurrent(0)
    setResults([])
    getQuestions(slug, mode)
      .then(setQuestions)
      .catch(() => setQuestions([]))
      .finally(() => setLoading(false))
  }, [slug, mode])

  const handleNext = (result: AttemptResult) => {
    setResults(prev => [...prev, result])
    if (current + 1 >= questions.length) {
      setDone(true)
    } else {
      setCurrent(c => c + 1)
    }
  }

  const totalXp = results.reduce((s, r) => s + r.xpGained, 0)
  const correct = results.filter(r => r.correct).length

  return (
    <div className="max-w-2xl mx-auto px-4 md:px-8 py-8">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <button
          onClick={() => navigate('/')}
          className="p-2 rounded-xl transition-all hover:brightness-110"
          style={{
            border: '1px solid var(--border-soft)',
            backgroundColor: 'transparent',
            color: 'var(--text-muted)',
          }}
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="flex-1">
          <h1 className="text-xl font-bold capitalize" style={{ color: 'var(--text-primary)' }}>{slug}</h1>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            {mode === 'study' ? 'Режим изучения' : 'Режим теста'}
          </p>
        </div>
        {/* Mode switcher */}
        <div className="flex rounded-xl p-1" style={{ backgroundColor: 'var(--surface-2)' }}>
          {(['study', 'quiz'] as const).map(m => (
            <button
              key={m}
              onClick={() => setSearchParams({ mode: m })}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                mode === m ? 'bg-indigo-600 text-white' : 'hover:text-gray-200'
              }`}
              style={mode !== m ? { color: 'var(--text-muted)' } : {}}
            >
              {m === 'study' ? <BookOpen className="w-3.5 h-3.5" /> : <Zap className="w-3.5 h-3.5" />}
              {m === 'study' ? 'Study' : 'Quiz'}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="w-8 h-8 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
        </div>
      ) : questions.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-lg" style={{ color: 'var(--text-muted)' }}>Вопросы не найдены</p>
          <button onClick={() => navigate('/')} className="mt-4 text-indigo-400 hover:text-indigo-300">
            На главную
          </button>
        </div>
      ) : done ? (
        <SessionSummary
          results={results}
          totalXp={totalXp}
          correct={correct}
          total={questions.length}
          onRestart={() => {
            setCurrent(0)
            setResults([])
            setDone(false)
          }}
          onHome={() => navigate('/')}
          gradient={meta.gradient}
        />
      ) : (
        <AnimatePresence mode="wait">
          <QuestionCard
            key={questions[current]?.id}
            question={questions[current]}
            onNext={handleNext}
            sessionIndex={current}
            sessionTotal={questions.length}
          />
        </AnimatePresence>
      )}
    </div>
  )
}

function SessionSummary({
  results, totalXp, correct, total, onRestart, onHome, gradient,
}: {
  results: AttemptResult[]
  totalXp: number
  correct: number
  total: number
  onRestart: () => void
  onHome: () => void
  gradient: string
}) {
  const pct = Math.round((correct / total) * 100)

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="text-center py-8"
    >
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 200, delay: 0.1 }}
        className={`w-24 h-24 rounded-full bg-gradient-to-br ${gradient} mx-auto mb-6 flex items-center justify-center shadow-2xl`}
      >
        <CheckCircle className="w-12 h-12 text-white" />
      </motion.div>

      <h2 className="text-3xl font-extrabold mb-2" style={{ color: 'var(--text-primary)' }}>
        Сессия завершена!
      </h2>
      <p className="mb-8" style={{ color: 'var(--text-secondary)' }}>Отличная работа!</p>

      <div className="grid grid-cols-3 gap-4 mb-8">
        {[
          { label: 'Правильно', value: `${correct}/${total}`, sub: `${pct}%` },
          { label: 'XP заработано', value: `+${totalXp}`, sub: 'опыта' },
          { label: 'Стрик', value: results[results.length - 1]?.streakCount ?? 0, sub: 'дней' },
        ].map(stat => (
          <div
            key={stat.label}
            className="rounded-2xl p-4"
            style={{ border: '1px solid var(--border-soft)', backgroundColor: 'var(--surface)' }}
          >
            <p className="text-2xl font-extrabold" style={{ color: 'var(--text-primary)' }}>{stat.value}</p>
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{stat.sub}</p>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="flex gap-3 justify-center">
        <motion.button
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          onClick={onRestart}
          className={`px-6 py-3 rounded-xl bg-gradient-to-r ${gradient} text-white font-semibold`}
        >
          Ещё раз
        </motion.button>
        <button
          onClick={onHome}
          className="px-6 py-3 rounded-xl font-medium transition-all hover:brightness-110"
          style={{
            border: '1px solid var(--border-soft)',
            backgroundColor: 'var(--surface-2)',
            color: 'var(--text-secondary)',
          }}
        >
          На главную
        </button>
      </div>
    </motion.div>
  )
}

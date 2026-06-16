import { useEffect, useState } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, BookOpen, Zap, CheckCircle, XCircle, ChevronRight } from 'lucide-react'
import { getQuestions } from '../api/directions'
import type { Question, AttemptResult } from '../lib/types'
import { DIRECTION_META } from '../lib/constants'
import QuestionCard from '../components/QuestionCard'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

export default function DirectionPage() {
  const { slug = '' } = useParams<{ slug: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  const mode = (searchParams.get('mode') as 'study' | 'quiz') ?? null
  const [questions, setQuestions] = useState<Question[]>([])
  const [current, setCurrent] = useState(0)
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState<AttemptResult[]>([])
  const [done, setDone] = useState(false)

  const meta = DIRECTION_META[slug] ?? DIRECTION_META.java

  useEffect(() => {
    if (!mode) return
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

  const handleRestart = () => {
    setCurrent(0)
    setResults([])
    setDone(false)
    // Re-trigger fetch for quiz (fresh random set), study just resets index
    if (mode === 'quiz') {
      setLoading(true)
      getQuestions(slug, 'quiz')
        .then(setQuestions)
        .catch(() => setQuestions([]))
        .finally(() => setLoading(false))
    }
  }

  const totalXp = results.reduce((s, r) => s + r.xpGained, 0)
  const correct = results.filter(r => r.correct).length

  // Mode picker screen
  if (!mode) {
    return <ModePicker slug={slug} meta={meta} onSelect={m => setSearchParams({ mode: m })} onBack={() => navigate('/')} />
  }

  return (
    <div className="max-w-2xl mx-auto px-4 md:px-8 py-8">
      {/* Header */}
      {mode === 'study' ? (
        <StudyHeader slug={slug} onBack={() => navigate('/')} onSwitchMode={() => setSearchParams({ mode: 'quiz' })} />
      ) : (
        <QuizHeader
          slug={slug}
          current={current}
          total={questions.length}
          correct={correct}
          loading={loading}
          done={done}
          onBack={() => navigate('/')}
          onSwitchMode={() => setSearchParams({ mode: 'study' })}
        />
      )}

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
        mode === 'quiz' ? (
          <QuizResults
            results={results}
            questions={questions}
            totalXp={totalXp}
            correct={correct}
            onRestart={handleRestart}
            onHome={() => navigate('/')}
            gradient={meta.gradient}
          />
        ) : (
          <SessionSummary
            results={results}
            totalXp={totalXp}
            correct={correct}
            total={questions.length}
            onRestart={handleRestart}
            onHome={() => navigate('/')}
            gradient={meta.gradient}
          />
        )
      ) : (
        <>
          {/* Study mode: free navigation */}
          {mode === 'study' && (
            <StudyNav
              current={current}
              total={questions.length}
              onPrev={() => setCurrent(c => Math.max(0, c - 1))}
              onNext={() => setCurrent(c => Math.min(questions.length - 1, c + 1))}
              gradient={meta.gradient}
            />
          )}
          <AnimatePresence mode="wait">
            <QuestionCard
              key={questions[current]?.id + '-' + current}
              question={questions[current]}
              onNext={handleNext}
              sessionIndex={current}
              sessionTotal={questions.length}
              mode={mode}
            />
          </AnimatePresence>
        </>
      )}
    </div>
  )
}

/* ── Mode picker ────────────────────────────────────────── */
function ModePicker({
  slug,
  meta,
  onSelect,
  onBack,
}: {
  slug: string
  meta: typeof DIRECTION_META[string]
  onSelect: (m: 'study' | 'quiz') => void
  onBack: () => void
}) {
  return (
    <div className="max-w-2xl mx-auto px-4 md:px-8 py-8">
      <div className="flex items-center gap-4 mb-10">
        <button
          onClick={onBack}
          className="p-2 rounded-xl transition-all hover:brightness-110"
          style={{ border: '1px solid var(--border-soft)', backgroundColor: 'transparent', color: 'var(--text-muted)' }}
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h1 className="text-2xl font-extrabold capitalize" style={{ color: 'var(--text-primary)' }}>{slug}</h1>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Выберите режим</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Study card */}
        <motion.button
          whileHover={{ scale: 1.03, y: -2 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => onSelect('study')}
          className="rounded-2xl p-6 text-left flex flex-col gap-4 transition-all"
          style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border-soft)' }}
        >
          <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ backgroundColor: 'rgba(99,102,241,0.15)' }}>
            <BookOpen className="w-6 h-6 text-indigo-400" />
          </div>
          <div>
            <h2 className="text-lg font-bold mb-1" style={{ color: 'var(--text-primary)' }}>Обучение</h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Весь банк вопросов. Свободная навигация, ответы доступны сразу. Учитесь в своём темпе без стресса.
            </p>
          </div>
          <ul className="space-y-1 mt-auto">
            {['Все вопросы направления', 'Перемотка вперёд и назад', 'Ответ и разбор доступны сразу', 'История ваших ответов'].map(item => (
              <li key={item} className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                <CheckCircle className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                {item}
              </li>
            ))}
          </ul>
          <div
            className="mt-2 py-2.5 rounded-xl text-center text-sm font-semibold text-indigo-300"
            style={{ border: '1px solid rgba(99,102,241,0.3)', backgroundColor: 'rgba(99,102,241,0.1)' }}
          >
            Начать обучение
          </div>
        </motion.button>

        {/* Quiz card */}
        <motion.button
          whileHover={{ scale: 1.03, y: -2 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => onSelect('quiz')}
          className="rounded-2xl p-6 text-left flex flex-col gap-4 transition-all"
          style={{ backgroundColor: 'var(--surface)', border: `1px solid rgba(139,92,246,0.3)` }}
        >
          <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ backgroundColor: 'rgba(139,92,246,0.15)' }}>
            <Zap className="w-6 h-6 text-violet-400" />
          </div>
          <div>
            <h2 className="text-lg font-bold mb-1" style={{ color: 'var(--text-primary)' }}>Экзамен</h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              10 случайных вопросов. Линейный проход без возврата. Ответ сначала — разбор потом. Итог — счёт и XP.
            </p>
          </div>
          <ul className="space-y-1 mt-auto">
            {['10 случайных вопросов', 'Нет навигации назад', 'Ответы скрыты до ответа', 'Детальный результат в конце'].map(item => (
              <li key={item} className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                <Zap className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                {item}
              </li>
            ))}
          </ul>
          <div
            className="mt-2 py-2.5 rounded-xl text-center text-sm font-semibold text-white"
            style={{ background: 'linear-gradient(to right, #7c3aed, #6d28d9)' }}
          >
            Начать экзамен
          </div>
        </motion.button>
      </div>
    </div>
  )
}

/* ── Study header ───────────────────────────────────────── */
function StudyHeader({
  slug, onBack, onSwitchMode,
}: {
  slug: string
  onBack: () => void
  onSwitchMode: () => void
}) {
  return (
    <div className="flex items-center gap-4 mb-6">
      <button
        onClick={onBack}
        className="p-2 rounded-xl transition-all hover:brightness-110"
        style={{ border: '1px solid var(--border-soft)', backgroundColor: 'transparent', color: 'var(--text-muted)' }}
      >
        <ArrowLeft className="w-4 h-4" />
      </button>
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-bold capitalize" style={{ color: 'var(--text-primary)' }}>{slug}</h1>
          <span
            className="flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold"
            style={{ backgroundColor: 'rgba(99,102,241,0.15)', color: '#a5b4fc', border: '1px solid rgba(99,102,241,0.3)' }}
          >
            <BookOpen className="w-3 h-3" />
            Обучение
          </span>
        </div>
        <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
          Свободный просмотр всего банка вопросов
        </p>
      </div>
      <button
        onClick={onSwitchMode}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all hover:brightness-110"
        style={{ border: '1px solid rgba(139,92,246,0.3)', backgroundColor: 'rgba(139,92,246,0.1)', color: '#c4b5fd' }}
      >
        <Zap className="w-3.5 h-3.5" />
        Экзамен
      </button>
    </div>
  )
}

/* ── Quiz header ────────────────────────────────────────── */
function QuizHeader({
  slug, current, total, correct, loading, done, onBack, onSwitchMode,
}: {
  slug: string
  current: number
  total: number
  correct: number
  loading: boolean
  done: boolean
  onBack: () => void
  onSwitchMode: () => void
}) {
  const progress = total > 0 ? ((current) / total) * 100 : 0

  return (
    <div className="mb-6">
      <div className="flex items-center gap-4 mb-4">
        <button
          onClick={onBack}
          className="p-2 rounded-xl transition-all hover:brightness-110"
          style={{ border: '1px solid var(--border-soft)', backgroundColor: 'transparent', color: 'var(--text-muted)' }}
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold capitalize" style={{ color: 'var(--text-primary)' }}>{slug}</h1>
            <span
              className="flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold"
              style={{ background: 'linear-gradient(to right, #7c3aed, #6d28d9)', color: '#fff' }}
            >
              <Zap className="w-3 h-3" />
              Экзамен
            </span>
          </div>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {loading || done ? 'Завершение...' : `Вопрос ${current + 1} из ${total} · Верно: ${correct}`}
          </p>
        </div>
        <button
          onClick={onSwitchMode}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all hover:brightness-110"
          style={{ border: '1px solid rgba(99,102,241,0.3)', backgroundColor: 'rgba(99,102,241,0.1)', color: '#a5b4fc' }}
        >
          <BookOpen className="w-3.5 h-3.5" />
          Обучение
        </button>
      </div>

      {/* Quiz progress bar */}
      {!loading && total > 0 && !done && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
            <span>Прогресс</span>
            <span>{current} / {total}</span>
          </div>
          <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--surface-3)' }}>
            <motion.div
              className="h-full rounded-full"
              style={{ background: 'linear-gradient(to right, #7c3aed, #6d28d9)' }}
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
            />
          </div>
          {/* Score indicator */}
          <div className="flex justify-end text-xs pt-0.5" style={{ color: 'var(--text-muted)' }}>
            {correct > 0 && <span className="text-emerald-400 font-semibold">{correct} верно</span>}
          </div>
        </div>
      )}
    </div>
  )
}

/* ── Study navigation strip ─────────────────────────────── */
function StudyNav({
  current, total, onPrev, onNext, gradient,
}: {
  current: number
  total: number
  onPrev: () => void
  onNext: () => void
  gradient: string
}) {
  return (
    <div className="flex items-center justify-between mb-4">
      <button
        onClick={onPrev}
        disabled={current === 0}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all disabled:opacity-30"
        style={{ border: '1px solid var(--border-soft)', color: 'var(--text-muted)' }}
      >
        ← Назад
      </button>
      <div className="flex-1 mx-3 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
        {current + 1} / {total}
        <div className="h-1 mt-1.5 rounded-full mx-auto" style={{ backgroundColor: 'var(--surface-3)', maxWidth: 200 }}>
          <motion.div
            className={`h-full rounded-full bg-gradient-to-r ${gradient}`}
            initial={{ width: 0 }}
            animate={{ width: `${((current + 1) / total) * 100}%` }}
            transition={{ duration: 0.4 }}
          />
        </div>
      </div>
      <button
        onClick={onNext}
        disabled={current >= total - 1}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all disabled:opacity-30"
        style={{ border: '1px solid var(--border-soft)', color: 'var(--text-muted)' }}
      >
        Вперёд →
      </button>
    </div>
  )
}

/* ── Quiz results screen ────────────────────────────────── */
function QuizResults({
  results, questions, totalXp, correct, onRestart, onHome, gradient,
}: {
  results: AttemptResult[]
  questions: Question[]
  totalXp: number
  correct: number
  onRestart: () => void
  onHome: () => void
  gradient: string
}) {
  const total = questions.length
  const pct = total > 0 ? Math.round((correct / total) * 100) : 0
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null)

  const grade =
    pct >= 90 ? { label: 'Отлично!', color: 'text-emerald-400' } :
    pct >= 70 ? { label: 'Хорошо!', color: 'text-indigo-400' } :
    pct >= 50 ? { label: 'Неплохо', color: 'text-amber-400' } :
                { label: 'Нужно повторить', color: 'text-rose-400' }

  const badges = results.flatMap(r => r.newAchievements)

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="py-4"
    >
      {/* Score circle */}
      <div className="text-center mb-8">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 200, delay: 0.1 }}
          className={`w-28 h-28 rounded-full bg-gradient-to-br ${gradient} mx-auto mb-4 flex flex-col items-center justify-center shadow-2xl`}
        >
          <span className="text-3xl font-extrabold text-white">{pct}%</span>
          <span className="text-xs text-white/70">{correct}/{total}</span>
        </motion.div>
        <h2 className={`text-2xl font-extrabold mb-1 ${grade.color}`}>{grade.label}</h2>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Экзамен завершён</p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        {[
          { label: 'Правильно', value: `${correct}/${total}`, sub: `${pct}%` },
          { label: 'XP получено', value: `+${totalXp}`, sub: 'опыта' },
          { label: 'Стрик', value: results[results.length - 1]?.streakCount ?? 0, sub: 'дней' },
        ].map(stat => (
          <div
            key={stat.label}
            className="rounded-2xl p-4 text-center"
            style={{ border: '1px solid var(--border-soft)', backgroundColor: 'var(--surface)' }}
          >
            <p className="text-2xl font-extrabold" style={{ color: 'var(--text-primary)' }}>{stat.value}</p>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{stat.sub}</p>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Unlocked achievements */}
      {badges.length > 0 && (
        <div className="mb-6 rounded-2xl p-4" style={{ border: '1px solid rgba(251,191,36,0.3)', backgroundColor: 'rgba(251,191,36,0.05)' }}>
          <p className="text-xs font-bold uppercase tracking-wider mb-3" style={{ color: '#fbbf24' }}>
            Разблокированные бейджи
          </p>
          <div className="flex flex-wrap gap-2">
            {badges.map((b, i) => (
              <span
                key={i}
                className="px-3 py-1.5 rounded-full text-xs font-semibold"
                style={{ backgroundColor: 'rgba(251,191,36,0.1)', color: '#fbbf24', border: '1px solid rgba(251,191,36,0.3)' }}
              >
                {b.title}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Per-question breakdown */}
      <div className="mb-6">
        <p className="text-xs font-bold uppercase tracking-wider mb-3" style={{ color: 'var(--text-muted)' }}>
          Разбор по вопросам
        </p>
        <div className="space-y-2">
          {questions.map((q, i) => {
            const res = results[i]
            const isOpen = expandedIdx === i
            if (!res) return null
            return (
              <div
                key={q.id}
                className="rounded-xl overflow-hidden"
                style={{ border: `1px solid ${res.correct ? 'rgba(16,185,129,0.25)' : 'rgba(244,63,94,0.25)'}`, backgroundColor: 'var(--surface)' }}
              >
                <button
                  onClick={() => setExpandedIdx(isOpen ? null : i)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-white/[0.02] transition-colors"
                >
                  {res.correct
                    ? <CheckCircle className="w-4 h-4 shrink-0 text-emerald-400" />
                    : <XCircle className="w-4 h-4 shrink-0 text-rose-400" />
                  }
                  <span className="flex-1 text-sm font-medium line-clamp-1" style={{ color: 'var(--text-primary)' }}>
                    {i + 1}. {q.prompt}
                  </span>
                  <span className="text-xs shrink-0 mr-2" style={{ color: 'var(--text-muted)' }}>
                    +{res.xpGained} XP
                  </span>
                  <ChevronRight
                    className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-90' : ''}`}
                    style={{ color: 'var(--text-muted)' }}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      key="details"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className="overflow-hidden"
                    >
                      <div className="px-4 pb-4 pt-2" style={{ borderTop: '1px solid var(--border-soft)' }}>
                        {q.type === 'mcq' ? (
                          <div className="space-y-1">
                            {q.options.map(opt => {
                              const isCorrect = opt.correct === true
                              return (
                                <div
                                  key={opt.id}
                                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm"
                                  style={{
                                    backgroundColor: isCorrect ? 'rgba(16,185,129,0.07)' : 'var(--surface-2)',
                                    color: isCorrect ? '#6ee7b7' : 'var(--text-muted)',
                                  }}
                                >
                                  {isCorrect
                                    ? <CheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                    : <span className="w-3.5 h-3.5 shrink-0 rounded-full border border-current opacity-30 inline-block" />
                                  }
                                  {opt.text}
                                </div>
                              )
                            })}
                          </div>
                        ) : (
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
                              Эталонный ответ
                            </p>
                            <div className="prose-dark text-sm">
                              <ReactMarkdown remarkPlugins={[remarkGfm]}>{q.referenceAnswer}</ReactMarkdown>
                            </div>
                          </div>
                        )}
                        {q.explanation && (
                          <details className="mt-3">
                            <summary className="text-xs font-semibold cursor-pointer" style={{ color: 'var(--text-muted)' }}>
                              Разобраться
                            </summary>
                            <div className="prose-dark text-sm mt-2">
                              <ReactMarkdown remarkPlugins={[remarkGfm]}>{q.explanation}</ReactMarkdown>
                            </div>
                          </details>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })}
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex gap-3 justify-center">
        <motion.button
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          onClick={onRestart}
          className="px-6 py-3 rounded-xl font-semibold text-white"
          style={{ background: 'linear-gradient(to right, #7c3aed, #6d28d9)' }}
        >
          Пройти ещё раз
        </motion.button>
        <button
          onClick={onHome}
          className="px-6 py-3 rounded-xl font-medium transition-all hover:brightness-110"
          style={{ border: '1px solid var(--border-soft)', backgroundColor: 'var(--surface-2)', color: 'var(--text-secondary)' }}
        >
          На дашборд
        </button>
      </div>
    </motion.div>
  )
}

/* ── Study session summary ──────────────────────────────── */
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

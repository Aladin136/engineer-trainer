import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown, CheckCircle, XCircle, Tag, ChevronRight } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { Question, AttemptResult, AttemptHistoryItem } from '../lib/types'
import { DIRECTION_META } from '../lib/constants'
import { submitAttempt } from '../api/attempts'
import { getQuestionHistory } from '../api/directions'
import { useToast } from '../context/ToastContext'
import { useAuth } from '../context/AuthContext'
import XpPopup from './XpPopup'
import LevelUpModal from './LevelUpModal'

interface QuestionCardProps {
  question: Question
  onNext: (result: AttemptResult) => void
  sessionIndex: number
  sessionTotal: number
  mode?: 'study' | 'quiz'
}

type SelfRating = 'again' | 'hard' | 'good' | 'easy'
type CardTab = 'answer' | 'explain' | 'followups'

const RATING_CONFIG: { key: SelfRating; label: string; color: string; shortcut: string }[] = [
  { key: 'again', label: 'Снова', color: 'bg-rose-600 hover:bg-rose-500', shortcut: '1' },
  { key: 'hard', label: 'Сложно', color: 'bg-orange-600 hover:bg-orange-500', shortcut: '2' },
  { key: 'good', label: 'Хорошо', color: 'bg-emerald-600 hover:bg-emerald-500', shortcut: '3' },
  { key: 'easy', label: 'Легко', color: 'bg-indigo-600 hover:bg-indigo-500', shortcut: '4' },
]

export default function QuestionCard({ question, onNext, sessionIndex, sessionTotal, mode = 'study' }: QuestionCardProps) {
  const [revealed, setRevealed] = useState(false)
  const [selectedOption, setSelectedOption] = useState<string | null>(null)
  const [result, setResult] = useState<AttemptResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [showXp, setShowXp] = useState(false)
  const [showLevelUp, setShowLevelUp] = useState(false)
  const [userAnswer, setUserAnswer] = useState('')
  const [activeTab, setActiveTab] = useState<CardTab>('answer')
  // quiz mcq: after answer chosen, waiting for user to click "Next"
  const [quizMcqAnswered, setQuizMcqAnswered] = useState(false)
  const { addToast } = useToast()
  const { setUser } = useAuth()
  const meta = DIRECTION_META[question.directionSlug] ?? DIRECTION_META.java

  const isQuiz = mode === 'quiz'

  const applyResultToUser = (res: AttemptResult) => {
    setUser(prev => {
      if (!prev) return prev
      return {
        ...prev,
        xp: res.totalXp,
        level: res.level,
        levelTitle: res.levelTitle,
        streakCount: res.streakCount,
      }
    })
  }

  const handleSelfRate = async (rating: SelfRating) => {
    if (loading) return
    setLoading(true)
    try {
      const res = await submitAttempt({
        questionId: question.id,
        selfRating: rating,
        userAnswer: userAnswer.trim() || undefined,
      })
      setResult(res)
      applyResultToUser(res)
      setShowXp(true)
      setTimeout(() => setShowXp(false), 1200)
      if (res.leveledUp) setShowLevelUp(true)
      if (res.newAchievements.length > 0) {
        res.newAchievements.forEach(a => {
          addToast({ type: 'achievement', title: `🏆 ${a.title}`, message: a.description })
        })
      }
      setTimeout(() => {
        if (!res.leveledUp) onNext(res)
      }, 1500)
    } catch {
      addToast({ type: 'error', title: 'Ошибка', message: 'Не удалось сохранить ответ' })
    } finally {
      setLoading(false)
    }
  }

  const handleOptionSelect = async (optionId: string) => {
    if (selectedOption || loading) return
    setSelectedOption(optionId)
    setLoading(true)
    try {
      const res = await submitAttempt({ questionId: question.id, selectedOptionId: optionId })
      setResult(res)
      applyResultToUser(res)
      setShowXp(true)
      setTimeout(() => setShowXp(false), 1200)
      if (res.leveledUp) setShowLevelUp(true)
      if (res.newAchievements.length > 0) {
        res.newAchievements.forEach(a => {
          addToast({ type: 'achievement', title: `🏆 ${a.title}`, message: a.description })
        })
      }
      if (isQuiz) {
        // In quiz mode: show result, wait for explicit "Next" click
        setQuizMcqAnswered(true)
      } else {
        setTimeout(() => {
          if (!res.leveledUp) onNext(res)
        }, 2000)
      }
    } catch {
      addToast({ type: 'error', title: 'Ошибка', message: 'Не удалось сохранить ответ' })
    } finally {
      setLoading(false)
    }
  }

  const handleQuizNext = () => {
    if (result) onNext(result)
  }

  const levelBadge = question.level === 'architect'
    ? 'bg-violet-500/20 text-violet-300 border-violet-500/30'
    : 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30'

  const hasExplanation = !!question.explanation
  const hasFollowUps = question.followUps && question.followUps.length > 0

  // In quiz mode: hide explain/followup tabs until answered
  const canShowExtraTabsInQuiz = isQuiz ? (revealed || quizMcqAnswered) : true

  const tabs: { key: CardTab; label: string }[] = [
    { key: 'answer', label: 'Ответ' },
    ...(hasExplanation && canShowExtraTabsInQuiz ? [{ key: 'explain' as CardTab, label: 'Разобраться' }] : []),
    ...(hasFollowUps && canShowExtraTabsInQuiz ? [{ key: 'followups' as CardTab, label: `Follow-up (${question.followUps.length})` }] : []),
  ]

  const showTabs = (question.type === 'mcq' ? quizMcqAnswered || !isQuiz || !!selectedOption : revealed) && tabs.length > 1

  return (
    <>
      <XpPopup xp={result?.xpGained ?? 0} visible={showXp} />
      <LevelUpModal
        level={result?.level ?? 1}
        levelTitle={result?.levelTitle ?? ''}
        visible={showLevelUp}
        onClose={() => { setShowLevelUp(false); if (result) onNext(result) }}
      />

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -24 }}
        transition={{ type: 'spring', stiffness: 300, damping: 25 }}
        className="w-full"
      >
        {/* Card */}
        <div
          className="rounded-2xl backdrop-blur-sm overflow-hidden"
          style={{ backgroundColor: 'var(--surface)', border: `1px solid ${isQuiz ? 'var(--border-mid)' : 'var(--border-soft)'}` }}
        >
          {/* Header */}
          <div className="px-6 pt-6 pb-4" style={{ borderBottom: '1px solid var(--border-soft)' }}>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${levelBadge}`}>
                {question.level === 'architect' ? 'Architect' : 'Senior'}
              </span>
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${meta.badge}`}>
                {question.type === 'mcq' ? 'MCQ' : 'Self'}
              </span>
              {question.tags.slice(0, 3).map(tag => (
                <span
                  key={tag}
                  className="flex items-center gap-1 px-2 py-0.5 rounded-full text-xs"
                  style={{ color: 'var(--text-muted)', border: '1px solid var(--border-soft)' }}
                >
                  <Tag className="w-3 h-3" />
                  {tag}
                </span>
              ))}
            </div>
            <p className="text-lg font-semibold leading-relaxed" style={{ color: 'var(--text-primary)' }}>
              {question.prompt}
            </p>
          </div>

          {/* Tabs */}
          {showTabs && (
            <div
              className="flex gap-1 px-6 pt-3 pb-0"
              style={{ borderBottom: '1px solid var(--border-soft)' }}
            >
              {tabs.map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-3 py-2 text-xs font-semibold rounded-t-lg transition-all duration-150 ${
                    activeTab === tab.key
                      ? 'text-indigo-300 border-b-2 border-indigo-500'
                      : 'hover:text-gray-200'
                  }`}
                  style={{ color: activeTab === tab.key ? undefined : 'var(--text-muted)' }}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {/* Body */}
          <div className="px-6 py-4">
            {question.type === 'self' ? (
              <SelfQuestion
                question={question}
                revealed={revealed}
                onReveal={() => setRevealed(true)}
                onRate={handleSelfRate}
                loading={loading}
                userAnswer={userAnswer}
                onUserAnswerChange={setUserAnswer}
                activeTab={activeTab}
                mode={mode}
              />
            ) : (
              <>
                {activeTab === 'answer' && (
                  <>
                    <McqQuestion
                      question={question}
                      selectedOption={selectedOption}
                      onSelect={handleOptionSelect}
                      result={result}
                      loading={loading}
                    />
                    {/* Quiz mode: explicit Next button after answer */}
                    {isQuiz && quizMcqAnswered && result && (
                      <motion.button
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        onClick={handleQuizNext}
                        className="mt-4 w-full py-3 rounded-xl font-semibold text-white transition-all"
                        style={{ background: 'linear-gradient(to right, #6366f1, #8b5cf6)' }}
                      >
                        Дальше →
                      </motion.button>
                    )}
                  </>
                )}
                {activeTab === 'explain' && hasExplanation && (
                  <MarkdownBlock content={question.explanation} />
                )}
                {activeTab === 'followups' && hasFollowUps && (
                  <FollowUpCards followUps={question.followUps} />
                )}
              </>
            )}
          </div>
        </div>
      </motion.div>
    </>
  )
}

/* ── Markdown renderer ──────────────────────────────────── */
function MarkdownBlock({ content }: { content: string }) {
  return (
    <div className="prose-dark">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
    </div>
  )
}

/* ── Follow-up cards ────────────────────────────────────── */
function FollowUpCards({ followUps }: { followUps: { question: string; answer: string }[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(null)

  return (
    <div className="space-y-3">
      {followUps.map((fu, i) => (
        <div
          key={i}
          className="rounded-xl overflow-hidden"
          style={{ backgroundColor: 'var(--surface-2)', border: '1px solid var(--border-soft)' }}
        >
          <button
            onClick={() => setOpenIdx(openIdx === i ? null : i)}
            className="w-full flex items-center justify-between px-4 py-3 text-left transition-colors hover:bg-white/[0.03]"
          >
            <span className="text-sm font-medium pr-4" style={{ color: 'var(--text-primary)' }}>
              {fu.question}
            </span>
            <ChevronRight
              className={`w-4 h-4 shrink-0 transition-transform duration-200 ${openIdx === i ? 'rotate-90' : ''}`}
              style={{ color: 'var(--text-muted)' }}
            />
          </button>
          <AnimatePresence initial={false}>
            {openIdx === i && (
              <motion.div
                key="body"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="overflow-hidden"
              >
                <div
                  className="px-4 pb-4 pt-1"
                  style={{ borderTop: '1px solid var(--border-soft)' }}
                >
                  <div className="prose-dark">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{fu.answer}</ReactMarkdown>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </div>
  )
}

/* ── Self question ──────────────────────────────────────── */
function SelfQuestion({
  question, revealed, onReveal, onRate, loading, userAnswer, onUserAnswerChange, activeTab, mode,
}: {
  question: Question
  revealed: boolean
  onReveal: () => void
  onRate: (r: SelfRating) => void
  loading: boolean
  userAnswer: string
  onUserAnswerChange: (v: string) => void
  activeTab: CardTab
  mode: 'study' | 'quiz'
}) {
  const [history, setHistory] = useState<AttemptHistoryItem[]>([])
  const [historyLoaded, setHistoryLoaded] = useState(false)
  const isQuiz = mode === 'quiz'

  useEffect(() => {
    if (revealed && !historyLoaded) {
      getQuestionHistory(question.id)
        .then(h => { setHistory(h); setHistoryLoaded(true) })
        .catch(() => setHistoryLoaded(true))
    }
  }, [revealed, question.id, historyLoaded])

  const hasExplanation = !!question.explanation
  const hasFollowUps = question.followUps && question.followUps.length > 0

  if (!revealed) {
    return (
      <div className="space-y-4">
        {/* Textarea for user's own answer */}
        <div>
          <label className="text-xs font-semibold uppercase tracking-wider mb-2 block" style={{ color: 'var(--text-muted)' }}>
            {isQuiz ? 'Ваш ответ (обязательно)' : 'Ваш ответ (необязательно)'}
          </label>
          <textarea
            value={userAnswer}
            onChange={e => onUserAnswerChange(e.target.value)}
            rows={4}
            placeholder={isQuiz
              ? 'Напишите ответ — затем нажмите «Ответить»...'
              : 'Напишите свой ответ перед тем, как смотреть эталон...'
            }
            className="w-full px-4 py-3 rounded-xl text-sm resize-none outline-none transition-all duration-200 placeholder:opacity-40 focus:ring-1 focus:ring-indigo-500/50"
            style={{
              backgroundColor: 'var(--surface-2)',
              border: '1px solid var(--border-mid)',
              color: 'var(--text-primary)',
            }}
          />
        </div>
        <motion.button
          onClick={onReveal}
          disabled={isQuiz && !userAnswer.trim()}
          whileHover={{ scale: isQuiz && !userAnswer.trim() ? 1 : 1.02 }}
          whileTap={{ scale: isQuiz && !userAnswer.trim() ? 1 : 0.98 }}
          className="w-full py-3 rounded-xl font-semibold flex items-center justify-center gap-2 transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
          style={
            isQuiz
              ? { background: 'linear-gradient(to right, #6366f1, #8b5cf6)', color: '#fff' }
              : { border: '1px solid rgba(99,102,241,0.3)', backgroundColor: 'rgba(99,102,241,0.1)', color: '#a5b4fc' }
          }
        >
          <ChevronDown className="w-4 h-4" />
          {isQuiz ? 'Ответить' : 'Показать ответ'}
        </motion.button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <AnimatePresence>
        <motion.div
          key="answer"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          transition={{ duration: 0.4 }}
        >
          {activeTab === 'answer' && (
            <div className="space-y-4">
              {/* User answer vs reference side-by-side if user wrote something */}
              {userAnswer.trim() ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div
                    className="p-4 rounded-xl"
                    style={{ backgroundColor: 'var(--surface-2)', border: '1px solid var(--border-soft)' }}
                  >
                    <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
                      Ваш ответ
                    </p>
                    <p className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--text-secondary)' }}>
                      {userAnswer}
                    </p>
                  </div>
                  <div
                    className="p-4 rounded-xl"
                    style={{ backgroundColor: 'var(--surface-2)', border: '1px solid var(--border-soft)' }}
                  >
                    <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
                      Эталонный ответ
                    </p>
                    <div className="prose-dark">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{question.referenceAnswer}</ReactMarkdown>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  className="p-4 rounded-xl"
                  style={{ backgroundColor: 'var(--surface-2)', border: '1px solid var(--border-soft)' }}
                >
                  <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
                    Эталонный ответ
                  </p>
                  <div className="prose-dark">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{question.referenceAnswer}</ReactMarkdown>
                  </div>
                </div>
              )}

              {/* History of past attempts — only in study mode */}
              {!isQuiz && history.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
                    История ответов
                  </p>
                  <div className="space-y-2">
                    {history.slice(0, 5).map((h, i) => (
                      <div
                        key={i}
                        className="px-3 py-2 rounded-lg text-xs"
                        style={{ backgroundColor: 'var(--surface-3)', border: '1px solid var(--border-soft)' }}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span style={{ color: 'var(--text-muted)' }}>
                            {new Date(h.at).toLocaleDateString('ru-RU')}
                          </span>
                          <span
                            className={`font-semibold ${h.correct ? 'text-emerald-400' : 'text-rose-400'}`}
                          >
                            {h.selfRating}
                          </span>
                        </div>
                        {h.userAnswer && (
                          <p className="whitespace-pre-wrap" style={{ color: 'var(--text-secondary)' }}>
                            {h.userAnswer}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Rating buttons */}
              <div>
                <p className="text-xs mb-2 text-center" style={{ color: 'var(--text-muted)' }}>
                  {isQuiz ? 'Оцените свой ответ (good/easy = зачтено)' : 'Как вы ответили?'}
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {RATING_CONFIG.map(r => (
                    <motion.button
                      key={r.key}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => onRate(r.key)}
                      disabled={loading}
                      className={`py-2.5 rounded-xl text-white text-sm font-semibold ${r.color} transition-all duration-150 disabled:opacity-50`}
                    >
                      <span className="text-xs text-white/50 block">[{r.shortcut}]</span>
                      {r.label}
                    </motion.button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'explain' && hasExplanation && !isQuiz && (
            <MarkdownBlock content={question.explanation} />
          )}

          {activeTab === 'followups' && hasFollowUps && !isQuiz && (
            <FollowUpCards followUps={question.followUps} />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

/* ── MCQ question ───────────────────────────────────────── */
function McqQuestion({
  question, selectedOption, onSelect, result, loading,
}: {
  question: Question
  selectedOption: string | null
  onSelect: (id: string) => void
  result: AttemptResult | null
  loading: boolean
}) {
  return (
    <div className="space-y-2">
      {question.options.map(option => {
        const isSelected = selectedOption === option.id
        const isCorrect = option.correct === true
        const showResult = !!selectedOption && !loading

        let style: React.CSSProperties = {
          backgroundColor: 'var(--surface-2)',
          borderColor: 'var(--border-soft)',
          color: 'var(--text-secondary)',
        }
        if (showResult) {
          if (isCorrect) {
            style = { backgroundColor: 'rgba(16,185,129,0.08)', borderColor: 'rgba(16,185,129,0.5)', color: '#6ee7b7' }
          } else if (isSelected && !isCorrect) {
            style = { backgroundColor: 'rgba(244,63,94,0.08)', borderColor: 'rgba(244,63,94,0.5)', color: '#fda4af' }
          } else {
            style = { backgroundColor: 'var(--surface-2)', borderColor: 'var(--border-soft)', color: 'var(--text-muted)' }
          }
        }

        return (
          <motion.button
            key={option.id}
            whileHover={!selectedOption ? { x: 4 } : {}}
            whileTap={!selectedOption ? { scale: 0.99 } : {}}
            onClick={() => onSelect(option.id)}
            disabled={!!selectedOption || loading}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-left text-sm font-medium transition-all duration-200 disabled:cursor-default hover:brightness-110"
            style={style}
          >
            {showResult && isCorrect && <CheckCircle className="w-4 h-4 shrink-0 text-emerald-400" />}
            {showResult && isSelected && !isCorrect && <XCircle className="w-4 h-4 shrink-0 text-rose-400" />}
            {(!showResult || (!isCorrect && !isSelected)) && (
              <span className="w-4 h-4 shrink-0 rounded-full border border-current opacity-30 inline-block" />
            )}
            <span>{option.text}</span>
          </motion.button>
        )
      })}
      {result && (
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className={`text-sm font-semibold text-center mt-3 ${result.correct ? 'text-emerald-400' : 'text-rose-400'}`}
        >
          {result.correct ? '✓ Верно!' : '✗ Неверно'} +{result.xpGained} XP
        </motion.p>
      )}
    </div>
  )
}

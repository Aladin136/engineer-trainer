import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Users, HelpCircle, BarChart3, Shield, Plus, Trash2 } from 'lucide-react'
import {
  getAdminUsers, patchAdminUser, getAdminStats,
  getAdminQuestions, createAdminQuestion, deleteAdminQuestion
} from '../api/admin'
import type { AdminUser, AdminStats, Question } from '../lib/types'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import { useToast } from '../context/ToastContext'

type Tab = 'stats' | 'users' | 'questions'

export default function AdminPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { addToast } = useToast()
  const [tab, setTab] = useState<Tab>('stats')
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [users, setUsers] = useState<AdminUser[]>([])
  const [questions, setQuestions] = useState<Question[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (user?.role !== 'admin') navigate('/')
  }, [user, navigate])

  useEffect(() => {
    setLoading(true)
    if (tab === 'stats') {
      getAdminStats().then(setStats).catch(() => {}).finally(() => setLoading(false))
    } else if (tab === 'users') {
      getAdminUsers().then(setUsers).catch(() => {}).finally(() => setLoading(false))
    } else {
      getAdminQuestions().then(setQuestions).catch(() => {}).finally(() => setLoading(false))
    }
  }, [tab])

  const handleToggleRole = async (u: AdminUser) => {
    const newRole = u.role === 'admin' ? 'user' : 'admin'
    try {
      const updated = await patchAdminUser(u.id, { role: newRole })
      setUsers(prev => prev.map(x => x.id === updated.id ? updated : x))
      addToast({ type: 'success', title: 'Роль обновлена' })
    } catch {
      addToast({ type: 'error', title: 'Ошибка', message: 'Не удалось обновить роль' })
    }
  }

  const handleDeleteQuestion = async (id: string) => {
    if (!confirm('Удалить вопрос?')) return
    try {
      await deleteAdminQuestion(id)
      setQuestions(prev => prev.filter(q => q.id !== id))
      addToast({ type: 'success', title: 'Вопрос удалён' })
    } catch {
      addToast({ type: 'error', title: 'Ошибка' })
    }
  }

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'stats', label: 'Статистика', icon: <BarChart3 className="w-4 h-4" /> },
    { key: 'users', label: 'Пользователи', icon: <Users className="w-4 h-4" /> },
    { key: 'questions', label: 'Вопросы', icon: <HelpCircle className="w-4 h-4" /> },
  ]

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-8 py-8">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex items-center gap-3 mb-6"
      >
        <Shield className="w-6 h-6 text-indigo-400" />
        <h1 className="text-2xl font-extrabold" style={{ color: 'var(--text-primary)' }}>
          Панель администратора
        </h1>
      </motion.div>

      {/* Tabs */}
      <div
        className="flex gap-1 p-1 rounded-xl mb-6 w-fit"
        style={{ backgroundColor: 'var(--surface-2)' }}
      >
        {tabs.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              tab === t.key ? 'bg-indigo-600 text-white' : 'hover:text-gray-200'
            }`}
            style={tab !== t.key ? { color: 'var(--text-muted)' } : {}}
          >
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="w-8 h-8 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
        </div>
      ) : (
        <>
          {tab === 'stats' && stats && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Пользователей', value: stats.totalUsers, icon: '👥' },
                { label: 'Активны сегодня', value: stats.activeToday, icon: '🟢' },
                { label: 'Вопросов', value: stats.totalQuestions, icon: '❓' },
                { label: 'Попыток', value: stats.totalAttempts, icon: '🎯' },
              ].map((card, i) => (
                <motion.div
                  key={card.label}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.08 }}
                  className="rounded-2xl p-6"
                  style={{ border: '1px solid var(--border-soft)', backgroundColor: 'var(--surface)' }}
                >
                  <div className="text-2xl mb-2">{card.icon}</div>
                  <p className="text-3xl font-extrabold" style={{ color: 'var(--text-primary)' }}>
                    {card.value?.toLocaleString() ?? '—'}
                  </p>
                  <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>{card.label}</p>
                </motion.div>
              ))}
            </div>
          )}

          {tab === 'users' && (
            <div
              className="rounded-2xl overflow-hidden"
              style={{ border: '1px solid var(--border-soft)', backgroundColor: 'var(--surface)' }}
            >
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border-soft)' }}>
                      {['Имя', 'Email', 'Роль', 'Уровень', 'XP', 'Действие'].map(h => (
                        <th
                          key={h}
                          className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u, i) => (
                      <motion.tr
                        key={u.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: i * 0.04 }}
                        className="transition-colors hover:brightness-110"
                        style={{ borderBottom: '1px solid var(--border-soft)' }}
                      >
                        <td className="px-4 py-3 font-medium" style={{ color: 'var(--text-primary)' }}>
                          {u.displayName}
                        </td>
                        <td className="px-4 py-3" style={{ color: 'var(--text-muted)' }}>{u.email}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                            u.role === 'admin'
                              ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                              : 'bg-gray-700/50 text-gray-400 border border-gray-700/50'
                          }`}>
                            {u.role}
                          </span>
                        </td>
                        <td className="px-4 py-3" style={{ color: 'var(--text-secondary)' }}>{u.level}</td>
                        <td className="px-4 py-3" style={{ color: 'var(--text-secondary)' }}>{u.xp?.toLocaleString()}</td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => handleToggleRole(u)}
                            className="text-xs px-2 py-1 rounded-lg transition-all hover:text-gray-200"
                            style={{
                              border: '1px solid var(--border-mid)',
                              color: 'var(--text-muted)',
                            }}
                          >
                            {u.role === 'admin' ? 'Убрать admin' : 'Сделать admin'}
                          </button>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
                {users.length === 0 && (
                  <div className="text-center py-12" style={{ color: 'var(--text-muted)' }}>
                    Нет пользователей
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'questions' && (
            <div>
              <div className="flex justify-end mb-4">
                <button
                  onClick={async () => {
                    const prompt = window.prompt('Текст вопроса:')
                    if (!prompt) return
                    try {
                      const q = await createAdminQuestion({
                        prompt,
                        type: 'self',
                        level: 'senior',
                        directionSlug: 'java',
                        referenceAnswer: '',
                        explanation: '',
                        options: [],
                        followUps: [],
                        tags: [],
                      })
                      setQuestions(prev => [q, ...prev])
                      addToast({ type: 'success', title: 'Вопрос создан' })
                    } catch {
                      addToast({ type: 'error', title: 'Ошибка' })
                    }
                  }}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition-all"
                >
                  <Plus className="w-4 h-4" />
                  Добавить вопрос
                </button>
              </div>
              <div
                className="rounded-2xl overflow-hidden"
                style={{ border: '1px solid var(--border-soft)', backgroundColor: 'var(--surface)' }}
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border-soft)' }}>
                        {['Вопрос', 'Направление', 'Уровень', 'Тип', ''].map(h => (
                          <th
                            key={h}
                            className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {questions.map((q, i) => (
                        <motion.tr
                          key={q.id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: i * 0.03 }}
                          className="transition-colors hover:brightness-110"
                          style={{ borderBottom: '1px solid var(--border-soft)' }}
                        >
                          <td className="px-4 py-3 max-w-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                            {q.prompt}
                          </td>
                          <td className="px-4 py-3" style={{ color: 'var(--text-muted)' }}>{q.directionSlug}</td>
                          <td className="px-4 py-3">
                            <span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${
                              q.level === 'architect'
                                ? 'bg-violet-500/20 text-violet-300 border-violet-500/30'
                                : 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30'
                            }`}>
                              {q.level}
                            </span>
                          </td>
                          <td className="px-4 py-3" style={{ color: 'var(--text-muted)' }}>{q.type}</td>
                          <td className="px-4 py-3">
                            <button
                              onClick={() => handleDeleteQuestion(q.id)}
                              className="p-1.5 rounded-lg hover:bg-rose-500/10 hover:text-rose-400 transition-all"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </motion.tr>
                      ))}
                    </tbody>
                  </table>
                  {questions.length === 0 && (
                    <div className="text-center py-12" style={{ color: 'var(--text-muted)' }}>
                      Нет вопросов
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

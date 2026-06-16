export interface User {
  id: string
  email: string
  displayName: string
  role: 'user' | 'admin'
  xp: number
  level: number
  levelTitle: string
  streakCount: number
  createdAt: string
}

export interface AuthResponse {
  user: User
  accessToken: string
  refreshToken: string
}

export interface Direction {
  id: string
  slug: string
  title: string
  description: string
  icon: string
  color: string
  totalQuestions: number
  answeredCount: number
  masteredCount: number
  progressPct: number
}

export interface QuestionOption {
  id: string
  text: string
  correct?: boolean
}

export interface Question {
  id: string
  directionSlug: string
  level: 'senior' | 'architect'
  type: 'self' | 'mcq'
  prompt: string
  referenceAnswer: string
  explanation: string
  options: QuestionOption[]
  followUps: { question: string; answer: string }[]
  tags: string[]
}

export interface AttemptResult {
  correct: boolean
  xpGained: number
  totalXp: number
  level: number
  levelTitle: string
  leveledUp: boolean
  newAchievements: Achievement[]
  streakCount: number
  nextReviewAt: string
}

export interface AttemptHistoryItem {
  userAnswer: string
  selfRating: string
  correct: boolean
  at: string
}

export interface Achievement {
  id: string
  title: string
  description: string
  icon: string
  unlockedAt?: string
  progress?: number
  maxProgress?: number
}

export interface DirectionProgress {
  slug: string
  title: string
  answeredCount: number
  masteredCount: number
  totalQuestions: number
  progressPct: number
}

export interface ActivityPoint {
  date: string
  xp: number
  count: number
}

export interface UserProgress {
  totalXp: number
  level: number
  levelTitle: string
  levelProgressPct: number
  xpToNext: number
  streakCount: number
  longestStreak: number
  byDirection: DirectionProgress[]
  achievements: Achievement[]
  recentActivity: ActivityPoint[]
}

export interface LeaderboardEntry {
  rank: number
  displayName: string
  xp: number
  level: number
}

export interface AdminStats {
  totalUsers: number
  activeToday: number
  totalQuestions: number
  totalAttempts: number
}

export interface AdminUser {
  id: string
  email: string
  displayName: string
  role: 'user' | 'admin'
  xp: number
  level: number
  active: boolean
  createdAt: string
}

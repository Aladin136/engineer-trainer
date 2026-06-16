import { apiFetch } from './client'
import type { UserProgress, Achievement, LeaderboardEntry } from '../lib/types'

export async function getProgress(): Promise<UserProgress> {
  return apiFetch<UserProgress>('/me/progress')
}

export async function getAchievements(): Promise<Achievement[]> {
  return apiFetch<Achievement[]>('/me/achievements')
}

export async function getLeaderboard(): Promise<LeaderboardEntry[]> {
  return apiFetch<LeaderboardEntry[]>('/leaderboard')
}

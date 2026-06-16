import { apiFetch } from './client'
import type { Direction, Question, AttemptHistoryItem } from '../lib/types'

export async function getDirections(): Promise<Direction[]> {
  return apiFetch<Direction[]>('/directions')
}

export async function getQuestions(
  slug: string,
  mode: 'study' | 'quiz' = 'study'
): Promise<Question[]> {
  return apiFetch<Question[]>(`/directions/${slug}/questions?mode=${mode}`)
}

export async function getQuestionHistory(id: string): Promise<AttemptHistoryItem[]> {
  return apiFetch<AttemptHistoryItem[]>(`/questions/${id}/history`)
}

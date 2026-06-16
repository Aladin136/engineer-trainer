import { apiFetch } from './client'
import type { AttemptResult } from '../lib/types'

export interface AttemptPayload {
  questionId: string
  selfRating?: 'again' | 'hard' | 'good' | 'easy'
  selectedOptionId?: string
  userAnswer?: string
}

export async function submitAttempt(payload: AttemptPayload): Promise<AttemptResult> {
  return apiFetch<AttemptResult>('/attempts', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

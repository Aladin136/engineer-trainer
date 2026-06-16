import { apiFetch } from './client'
import type { AdminUser, AdminStats, Question } from '../lib/types'

export async function getAdminUsers(): Promise<AdminUser[]> {
  return apiFetch<AdminUser[]>('/admin/users')
}

export async function patchAdminUser(
  id: string,
  data: Partial<{ role: string; active: boolean }>
): Promise<AdminUser> {
  return apiFetch<AdminUser>(`/admin/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  })
}

export async function getAdminStats(): Promise<AdminStats> {
  return apiFetch<AdminStats>('/admin/stats')
}

export async function getAdminQuestions(): Promise<Question[]> {
  return apiFetch<Question[]>('/admin/questions')
}

export async function createAdminQuestion(q: Partial<Question>): Promise<Question> {
  return apiFetch<Question>('/admin/questions', {
    method: 'POST',
    body: JSON.stringify(q),
  })
}

export async function updateAdminQuestion(
  id: string,
  q: Partial<Question>
): Promise<Question> {
  return apiFetch<Question>(`/admin/questions/${id}`, {
    method: 'PUT',
    body: JSON.stringify(q),
  })
}

export async function deleteAdminQuestion(id: string): Promise<void> {
  return apiFetch<void>(`/admin/questions/${id}`, { method: 'DELETE' })
}

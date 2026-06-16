import React, { createContext, useContext, useEffect, useState, useCallback } from 'react'
import type { User } from '../lib/types'
import { getMe } from '../api/auth'
import { clearTokens } from '../api/client'

interface AuthContextValue {
  user: User | null
  loading: boolean
  setUser: (u: User | null | ((prev: User | null) => User | null)) => void
  logout: () => void
  refetchUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const refetchUser = useCallback(async () => {
    try {
      const u = await getMe()
      setUser(u)
    } catch {
      setUser(null)
    }
  }, [])

  useEffect(() => {
    const token = localStorage.getItem('accessToken')
    if (token) {
      refetchUser().finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [refetchUser])

  const logout = useCallback(() => {
    clearTokens()
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, setUser, logout, refetchUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}

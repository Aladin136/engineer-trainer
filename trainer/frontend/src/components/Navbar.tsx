import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Sun, Moon, Trophy, User, Settings, LogOut, Zap } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import ProgressRing from './ProgressRing'

export default function Navbar() {
  const { user, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/auth')
  }

  if (!user) return null

  return (
    <motion.nav
      initial={{ y: -60, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="sticky top-0 z-40 flex items-center justify-between px-4 md:px-8 h-16 backdrop-blur-xl"
      style={{
        backgroundColor: 'rgba(10,14,22,0.85)',
        borderBottom: '1px solid var(--border-soft)',
      }}
    >
      {/* Logo */}
      <Link to="/" className="flex items-center gap-2 group">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center group-hover:scale-110 transition-transform">
          <Zap className="w-4 h-4 text-white" />
        </div>
        <span className="font-bold hidden sm:block" style={{ color: 'var(--text-primary)' }}>
          Java/Go <span className="text-indigo-400">Trainer</span>
        </span>
      </Link>

      {/* Center nav links */}
      <div className="hidden md:flex items-center gap-1">
        <NavLink to="/">Дашборд</NavLink>
        <NavLink to="/leaderboard">Лидерборд</NavLink>
        <NavLink to="/profile">Прогресс</NavLink>
        {user.role === 'admin' && <NavLink to="/admin">Админка</NavLink>}
      </div>

      {/* Right side */}
      <div className="flex items-center gap-3">
        {/* Streak */}
        <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-orange-500/10 border border-orange-500/20">
          <span className="text-base">🔥</span>
          <span className="text-sm font-semibold text-orange-400">{user.streakCount}</span>
        </div>

        {/* Level + XP */}
        <Link to="/profile" className="hidden sm:flex items-center gap-2 group">
          <ProgressRing
            pct={(user.xp % 1000) / 10}
            size={36}
            stroke={3}
            color="#6366f1"
          >
            <span className="text-[10px] font-bold text-indigo-400">{user.level}</span>
          </ProgressRing>
          <div className="hidden md:block">
            <p className="text-xs font-semibold leading-none" style={{ color: 'var(--text-primary)' }}>
              {user.displayName}
            </p>
            <p className="text-[10px] text-indigo-400 leading-none mt-0.5">
              {user.levelTitle || `Уровень ${user.level}`}
            </p>
          </div>
        </Link>

        {/* Theme toggle */}
        <button
          onClick={toggleTheme}
          className="p-2 rounded-lg hover:bg-white/5 transition-colors"
          style={{ color: 'var(--text-muted)' }}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* User menu */}
        <div className="flex items-center gap-1">
          <Link
            to="/profile"
            className="p-2 rounded-lg hover:bg-white/5 transition-colors"
            style={{ color: 'var(--text-muted)' }}
          >
            <User className="w-4 h-4" />
          </Link>
          <Link
            to="/leaderboard"
            className="p-2 rounded-lg hover:bg-white/5 transition-colors"
            style={{ color: 'var(--text-muted)' }}
          >
            <Trophy className="w-4 h-4" />
          </Link>
          {user.role === 'admin' && (
            <Link
              to="/admin"
              className="p-2 rounded-lg hover:bg-white/5 transition-colors"
              style={{ color: 'var(--text-muted)' }}
            >
              <Settings className="w-4 h-4" />
            </Link>
          )}
          <button
            onClick={handleLogout}
            className="p-2 rounded-lg hover:bg-rose-500/5 hover:text-rose-400 transition-colors"
            style={{ color: 'var(--text-muted)' }}
            aria-label="Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </motion.nav>
  )
}

function NavLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      className="px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-white/5 transition-colors"
      style={{ color: 'var(--text-muted)' }}
    >
      {children}
    </Link>
  )
}

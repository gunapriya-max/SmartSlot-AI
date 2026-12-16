import { createContext, useContext, useEffect, useState } from 'react'
import { authService } from '../services/authService'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('smartslot_user')
    return saved ? JSON.parse(saved) : null
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('smartslot_token')
    if (!token) {
      setLoading(false)
      return
    }
    authService
      .getMe()
      .then((profile) => {
        setUser(profile)
        localStorage.setItem('smartslot_user', JSON.stringify(profile))
      })
      .catch(() => {
        localStorage.removeItem('smartslot_token')
        localStorage.removeItem('smartslot_user')
        setUser(null)
      })
      .finally(() => setLoading(false))
  }, [])

  const login = async (email, password) => {
    const data = await authService.login(email, password)
    localStorage.setItem('smartslot_token', data.access_token)
    localStorage.setItem('smartslot_user', JSON.stringify(data.user))
    setUser(data.user)
    return data.user
  }

  const logout = async () => {
    await authService.logout()
    localStorage.removeItem('smartslot_token')
    localStorage.removeItem('smartslot_user')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

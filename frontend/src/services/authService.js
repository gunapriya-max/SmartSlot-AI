import api from './api'

export const authService = {
  async login(email, password) {
    const { data } = await api.post('/auth/login', { email, password })
    return data
  },

  async getMe() {
    const { data } = await api.get('/auth/me')
    return data
  },

  async logout() {
    try {
      await api.post('/auth/logout')
    } catch {
      // Ignore network errors on stateless logout
    }
  },
}

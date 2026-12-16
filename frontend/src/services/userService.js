import api from './api'

export const userService = {
  async listUsers({ search = '', role = '', isActive = '' } = {}) {
    const params = {}
    if (search) params.search = search
    if (role) params.role = role
    if (isActive !== '') params.is_active = isActive
    const { data } = await api.get('/users', { params })
    return data
  },

  async getStats() {
    const { data } = await api.get('/users/stats')
    return data
  },

  async createUser(payload) {
    const { data } = await api.post('/users', payload)
    return data
  },

  async updateUser(userId, payload) {
    const { data } = await api.patch(`/users/${userId}`, payload)
    return data
  },
}

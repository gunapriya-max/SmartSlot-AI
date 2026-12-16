import api from './api'

export const analyticsService = {
  async getSummary(params = {}) {
    const { data } = await api.get('/analytics/summary', { params })
    return data
  },

  async getOccupancy(params = {}) {
    const { data } = await api.get('/analytics/occupancy', { params })
    return data
  },

  async getBookings(params = {}) {
    const { data } = await api.get('/analytics/bookings', { params })
    return data
  },

  async getRecommendations() {
    const { data } = await api.get('/analytics/recommendations')
    return data
  },

  async getFaceAnalytics() {
    const { data } = await api.get('/analytics/face-recognition')
    return data
  },

  async getPeakHours() {
    const { data } = await api.get('/analytics/peak-hours')
    return data
  },
}

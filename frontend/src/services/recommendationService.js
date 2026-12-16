import api from './api'

export const recommendationService = {
  async getRecommendations(payload) {
    const { data } = await api.post('/recommendations', payload)
    return data
  },
}

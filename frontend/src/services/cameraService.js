import api from './api'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1'

export const cameraService = {
  async listCameras() {
    const { data } = await api.get('/cameras')
    return data
  },

  async getOccupancy() {
    const { data } = await api.get('/cameras/occupancy')
    return data
  },

  async getYoloStatus() {
    const { data } = await api.get('/cameras/yolo-status')
    return data
  },

  async createCamera(payload) {
    const { data } = await api.post('/cameras', payload)
    return data
  },

  async updateCamera(cameraId, payload) {
    const { data } = await api.patch(`/cameras/${cameraId}`, payload)
    return data
  },

  async connectCamera(cameraId) {
    const { data } = await api.post(`/cameras/${cameraId}/connect`)
    return data
  },

  async disconnectCamera(cameraId) {
    const { data } = await api.post(`/cameras/${cameraId}/disconnect`)
    return data
  },

  async deleteCamera(cameraId) {
    const { data } = await api.delete(`/cameras/${cameraId}`)
    return data
  },

  getStreamUrl(cameraId) {
    return `${API_BASE_URL}/cameras/${cameraId}/stream`
  },

  getOccupancyWsUrl() {
    const wsBase = API_BASE_URL.replace(/^http/, 'ws')
    return `${wsBase}/cameras/ws/occupancy`
  },
}

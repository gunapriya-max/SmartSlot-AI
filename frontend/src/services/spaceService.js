import api from './api'

export const SPACE_TYPES = [
  'Classroom',
  'Computer Lab',
  'Science Lab',
  'Seminar Hall',
  'Auditorium',
  'Library',
  'Multipurpose Hall',
  'Conference Room',
  'Other',
]

export const FACILITY_OPTIONS = [
  'Projector',
  'Smart Board',
  'White Board',
  'Audio System',
  'Microphone',
  'Air Conditioning',
  'Wi-Fi',
  'Computer Systems',
  'Power Backup',
  'Other Facilities',
]

export const spaceService = {
  async listSpaces({ search = '', department = '', spaceType = '', isActive = '', sortBy = '' } = {}) {
    const params = {}
    if (search) params.search = search
    if (department) params.department = department
    if (spaceType) params.space_type = spaceType
    if (isActive !== '') params.is_active = isActive
    if (sortBy) params.sort_by = sortBy
    const { data } = await api.get('/spaces', { params })
    return data
  },

  async getStats() {
    const { data } = await api.get('/spaces/stats')
    return data
  },

  async getSpace(id) {
    const { data } = await api.get(`/spaces/${id}`)
    return data
  },

  async createSpace(payload) {
    const { data } = await api.post('/spaces', payload)
    return data
  },

  async updateSpace(id, payload) {
    const { data } = await api.patch(`/spaces/${id}`, payload)
    return data
  },

  async deleteSpace(id) {
    const { data } = await api.delete(`/spaces/${id}`)
    return data
  },
}

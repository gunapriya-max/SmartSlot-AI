import api from './api'

export const bookingService = {
  async listBookings({ department = '', spaceId = '', status = '', bookingDate = '', mineOnly = false } = {}) {
    const params = {}
    if (department) params.department = department
    if (spaceId) params.space_id = spaceId
    if (status) params.status = status
    if (bookingDate) params.booking_date = bookingDate
    if (mineOnly) params.mine_only = true
    const { data } = await api.get('/bookings', { params })
    return data
  },

  async createBooking(payload) {
    const { data } = await api.post('/bookings', payload)
    return data
  },

  async approveBooking(bookingId) {
    const { data } = await api.post(`/bookings/${bookingId}/approve`)
    return data
  },

  async rejectBooking(bookingId, rejectionReason) {
    const { data } = await api.post(`/bookings/${bookingId}/reject`, {
      rejection_reason: rejectionReason,
    })
    return data
  },

  async cancelBooking(bookingId) {
    const { data } = await api.post(`/bookings/${bookingId}/cancel`)
    return data
  },
}

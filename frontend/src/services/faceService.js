import api from './api'

export const faceService = {
  async getEngineStatus() {
    const { data } = await api.get('/face-recognition/engine-status')
    return data
  },

  async getMyStatus() {
    const { data } = await api.get('/face-recognition/me')
    return data
  },

  async updateConsent(consentGiven) {
    const { data } = await api.post('/face-recognition/consent', { consent_given: consentGiven })
    return data
  },

  async registerFaceFromBlob(blob, consentGiven) {
    const formData = new FormData()
    formData.append('consent_given', String(consentGiven))
    formData.append('file', blob, 'webcam-capture.jpg')
    const { data } = await api.post('/face-recognition/register-upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return data
  },

  async verifyMyFaceFromBlob(blob) {
    const formData = new FormData()
    formData.append('file', blob, 'webcam-verify.jpg')
    const { data } = await api.post('/face-recognition/verify-upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return data
  },

  async registerFace(cameraId, consentGiven) {
    const { data } = await api.post('/face-recognition/register', {
      camera_id: Number(cameraId),
      consent_given: consentGiven,
    })
    return data
  },

  async deleteMyFace() {
    const { data } = await api.delete('/face-recognition/me')
    return data
  },

  async identifyUser(cameraId, confidenceThreshold = 0.45) {
    const { data } = await api.post('/face-recognition/identify', {
      camera_id: Number(cameraId),
      confidence_threshold: confidenceThreshold,
    })
    return data
  },

  async adminListRecords() {
    const { data } = await api.get('/face-recognition/admin/records')
    return data
  },

  async adminToggleUser(userId, isEnabled) {
    const { data } = await api.patch(`/face-recognition/admin/records/${userId}`, {
      is_enabled: isEnabled,
    })
    return data
  },

  async adminDeleteUser(userId) {
    const { data } = await api.delete(`/face-recognition/admin/records/${userId}`)
    return data
  },
}

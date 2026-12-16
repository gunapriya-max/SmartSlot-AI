import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ScanFace,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react'
import DashboardLayout from '../components/DashboardLayout'
import { useAuth } from '../context/AuthContext'
import { cameraService } from '../services/cameraService'
import { faceService } from '../services/faceService'

export default function FaceRecognitionPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const canIdentify = user?.role === 'ADMIN' || user?.role === 'HOD'

  const [tab, setTab] = useState('register')
  const [engineStatus, setEngineStatus] = useState({ ready: true, error: null })
  const [myStatus, setMyStatus] = useState(null)
  const [cameras, setCameras] = useState([])
  const [selectedCameraId, setSelectedCameraId] = useState('')
  const [consentChecked, setConsentChecked] = useState(false)
  const [webcamActive, setWebcamActive] = useState(false)
  const videoRef = useRef(null)
  const streamRef = useRef(null)

  const [identResult, setIdentResult] = useState(null)
  const [verifyResult, setVerifyResult] = useState(null)
  const [adminRecords, setAdminRecords] = useState([])

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const loadData = async () => {
    setLoading(true)
    setError('')
    try {
      const [eng, me, cams] = await Promise.all([
        faceService.getEngineStatus(),
        faceService.getMyStatus(),
        cameraService.listCameras(),
      ])
      setEngineStatus(eng)
      setMyStatus(me)
      setConsentChecked(me.consent_given)
      setCameras(cams)
      if (!selectedCameraId && cams.length > 0) {
        setSelectedCameraId(String(cams[0].id))
      }
      if (isAdmin) {
        const recs = await faceService.adminListRecords()
        setAdminRecords(recs)
      }
    } catch {
      setError('Failed to load face recognition data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop())
      }
    }
  }, [])

  const startWebcam = async () => {
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
      }
      setWebcamActive(true)
    } catch {
      setError('Unable to access laptop webcam. Please allow camera permissions.')
    }
  }

  const stopWebcam = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setWebcamActive(false)
  }

  const showSuccess = (msg) => {
    setSuccess(msg)
    setTimeout(() => setSuccess(''), 3500)
  }

  const handleRegister = async (e) => {
    e.preventDefault()
    setError('')
    if (!consentChecked) {
      setError('You must provide explicit consent before registering your face.')
      return
    }
    if (!webcamActive || !videoRef.current) {
      setError('Please click Start Camera before registering your face.')
      return
    }

    setSubmitting(true)
    try {
      const video = videoRef.current
      const canvas = document.createElement('canvas')
      canvas.width = video.videoWidth || 640
      canvas.height = video.videoHeight || 480
      canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height)

      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
      const updated = await faceService.registerFaceFromBlob(blob, consentChecked)
      setMyStatus(updated)
      showSuccess('Facial embedding registered and encrypted securely.')
      stopWebcam()
      if (isAdmin) {
        setAdminRecords(await faceService.adminListRecords())
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Face registration failed.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRecognizeSelf = async () => {
    setError('')
    setVerifyResult(null)
    if (!webcamActive || !videoRef.current) {
      setError('Please click Start Camera before recognizing your face.')
      return
    }
    setSubmitting(true)
    try {
      const video = videoRef.current
      const canvas = document.createElement('canvas')
      canvas.width = video.videoWidth || 640
      canvas.height = video.videoHeight || 480
      canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
      const res = await faceService.verifyMyFaceFromBlob(blob)
      setVerifyResult(res)
    } catch (err) {
      setError(err.response?.data?.detail || 'Face recognition test failed.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleWithdrawAndDelete = async () => {
    if (!window.confirm('Withdraw consent and permanently delete your facial biometric data?')) {
      return
    }
    setError('')
    try {
      await faceService.deleteMyFace()
      showSuccess('Biometric data deleted and consent withdrawn.')
      await loadData()
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to delete biometric data.')
    }
  }

  const handleIdentify = async () => {
    setError('')
    setSubmitting(true)
    try {
      const res = await faceService.identifyUser(selectedCameraId)
      setIdentResult(res)
    } catch (err) {
      setError(err.response?.data?.detail || 'Identification failed.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleAdminToggle = async (rec) => {
    try {
      await faceService.adminToggleUser(rec.user_id, !rec.is_enabled)
      setAdminRecords(await faceService.adminListRecords())
    } catch {
      setError('Failed to update user biometric status.')
    }
  }

  const handleAdminDelete = async (rec) => {
    if (!window.confirm(`Delete biometric data for ${rec.full_name}?`)) return
    try {
      await faceService.adminDeleteUser(rec.user_id)
      showSuccess(`Biometric data deleted for ${rec.full_name}.`)
      setAdminRecords(await faceService.adminListRecords())
    } catch {
      setError('Failed to delete user biometric data.')
    }
  }

  return (
    <DashboardLayout
      title="Face Recognition & Identification"
      subtitle="Consent-based biometric registration and user identification"
    >
      {!engineStatus.ready && (
        <div className="mb-5 p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-800 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">InsightFace Engine Setup Required</p>
            <p className="text-xs mt-0.5">{engineStatus.error}</p>
          </div>
        </div>
      )}

      {error && (
        <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">
          {success}
        </div>
      )}

      {/* Tabs */}
      <div className="inline-flex bg-white rounded-xl border border-slate-200 p-1 shadow-sm mb-6">
        <button
          onClick={() => setTab('register')}
          className={`px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${
            tab === 'register' ? 'bg-royal-600 text-white' : 'text-slate-600'
          }`}
        >
          My Registration &amp; Consent
        </button>
        {canIdentify && (
          <button
            onClick={() => setTab('identify')}
            className={`px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${
              tab === 'identify' ? 'bg-royal-600 text-white' : 'text-slate-600'
            }`}
          >
            Live Identification
          </button>
        )}
        {isAdmin && (
          <button
            onClick={() => setTab('admin')}
            className={`px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${
              tab === 'admin' ? 'bg-royal-600 text-white' : 'text-slate-600'
            }`}
          >
            Admin Biometric Management
          </button>
        )}
      </div>

      {/* Tab 1: My Registration & Consent */}
      {tab === 'register' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <ScanFace className="h-5 w-5 text-royal-600" />
              My Biometric Status
            </h3>

            {loading ? (
              <p className="text-sm text-slate-500">Loading status...</p>
            ) : (
              <div className="space-y-3 text-sm">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex justify-between">
                  <span className="text-slate-500">Consent Status</span>
                  <span className="font-semibold text-slate-900">
                    {myStatus?.consent_given ? 'Granted' : 'Not Granted'}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex justify-between">
                  <span className="text-slate-500">Face Registration</span>
                  <span className="font-semibold text-slate-900">
                    {myStatus?.is_registered ? 'Registered (Encrypted)' : 'Not Registered'}
                  </span>
                </div>
                {myStatus?.is_registered && (
                  <button
                    onClick={handleWithdrawAndDelete}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-sm font-semibold cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                    Withdraw Consent &amp; Delete Face Data
                  </button>
                )}
              </div>
            )}
          </div>

          <form
            onSubmit={handleRegister}
            className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4"
          >
            <h3 className="text-base font-semibold text-slate-900">
              Voluntary Face Registration (Laptop Webcam)
            </h3>

            <div className="bg-slate-900 rounded-xl overflow-hidden aspect-video flex items-center justify-center">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover ${webcamActive ? 'block' : 'hidden'}`}
              />
              {!webcamActive && (
                <p className="text-xs text-slate-400">
                  Click &quot;Start Camera&quot; to preview your laptop webcam
                </p>
              )}
            </div>

            <div className="flex gap-2">
              {!webcamActive ? (
                <button
                  type="button"
                  onClick={startWebcam}
                  className="flex-1 py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer"
                >
                  Start Camera
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopWebcam}
                  className="flex-1 py-2 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold cursor-pointer"
                >
                  Stop Camera
                </button>
              )}
            </div>

            <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-royal-50 border border-royal-100 text-xs text-royal-900 cursor-pointer">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-0.5 rounded border-royal-300 text-royal-600"
              />
              <span>
                I explicitly consent to SmartSlot AI generating and securely storing an encrypted
                facial embedding for my account. I understand I can withdraw consent and delete my
                data at any time.
              </span>
            </label>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={submitting || !webcamActive}
                className="flex-1 py-2.5 px-4 rounded-xl bg-royal-600 hover:bg-royal-700 text-white text-sm font-semibold shadow-sm disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Processing...' : 'Register Face'}
              </button>
              <button
                type="button"
                onClick={handleRecognizeSelf}
                disabled={submitting || !webcamActive || !myStatus?.is_registered}
                className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm disabled:opacity-50 cursor-pointer"
              >
                Recognize Face
              </button>
            </div>

            {verifyResult && (
              <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm space-y-1">
                <p className="font-bold text-slate-900">{verifyResult.user_name}</p>
                {verifyResult.confidence !== null && (
                  <p className="text-xs text-slate-600">Confidence: {verifyResult.confidence}</p>
                )}
                <p className="text-xs text-slate-500">
                  {new Date(verifyResult.timestamp).toLocaleString()}
                </p>
              </div>
            )}
          </form>
        </div>
      )}

      {/* Tab 2: Live Identification */}
      {tab === 'identify' && canIdentify && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm max-w-2xl space-y-4">
          <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Camera className="h-5 w-5 text-royal-600" />
            Identify Registered User
          </h3>

          <div className="flex flex-col sm:flex-row gap-3">
            <select
              value={selectedCameraId}
              onChange={(e) => setSelectedCameraId(e.target.value)}
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-royal-500"
            >
              {cameras.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.status})
                </option>
              ))}
            </select>
            <button
              onClick={handleIdentify}
              disabled={submitting || !selectedCameraId}
              className="px-5 py-2.5 rounded-xl bg-royal-600 hover:bg-royal-700 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Scanning...' : 'Identify Now'}
            </button>
          </div>

          {identResult && (
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 flex items-center gap-2">
                  {identResult.identified ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  ) : (
                    <ShieldAlert className="h-5 w-5 text-amber-600" />
                  )}
                  {identResult.user_name}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-royal-50 text-royal-700">
                  {identResult.status}
                </span>
              </div>
              {identResult.user_id && <p className="text-xs text-slate-600">User ID: {identResult.user_id}</p>}
              {identResult.confidence !== null && (
                <p className="text-xs text-slate-600">Confidence: {identResult.confidence}</p>
              )}
              <p className="text-xs text-slate-500">
                Timestamp: {new Date(identResult.timestamp).toLocaleString()}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Admin Biometric Management */}
      {tab === 'admin' && isAdmin && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="px-6 py-3.5">User</th>
                  <th className="px-6 py-3.5">Consent</th>
                  <th className="px-6 py-3.5">Registered</th>
                  <th className="px-6 py-3.5">Identification</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {adminRecords.map((rec) => (
                  <tr key={rec.user_id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4">
                      <p className="font-medium text-slate-900">{rec.full_name}</p>
                      <p className="text-xs text-slate-500">{rec.email}</p>
                    </td>
                    <td className="px-6 py-4">
                      {rec.consent_given ? 'Granted' : 'Not Granted'}
                    </td>
                    <td className="px-6 py-4">{rec.is_registered ? 'Yes' : 'No'}</td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          rec.is_enabled
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {rec.is_enabled ? 'Enabled' : 'Disabled'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right space-x-2">
                      <button
                        onClick={() => handleAdminToggle(rec)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                      >
                        {rec.is_enabled ? (
                          <>
                            <UserX className="h-3.5 w-3.5" /> Disable
                          </>
                        ) : (
                          <>
                            <UserCheck className="h-3.5 w-3.5" /> Enable
                          </>
                        )}
                      </button>
                      {rec.is_registered && (
                        <button
                          onClick={() => handleAdminDelete(rec)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-red-50 hover:bg-red-100 text-red-700 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </DashboardLayout>
  )
}

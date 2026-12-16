import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Plus,
  Power,
  PowerOff,
  Settings,
  Trash2,
  Users,
  Video,
} from 'lucide-react'
import DashboardLayout from '../components/DashboardLayout'
import CameraModal from '../components/CameraModal'
import { useAuth } from '../context/AuthContext'
import { cameraService } from '../services/cameraService'
import { spaceService } from '../services/spaceService'

const ALERT_BADGES = {
  NORMAL: { label: 'Normal', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  EMPTY: { label: 'Empty Space', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  HIGH_OCCUPANCY: { label: 'High Occupancy', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  OVERCROWDING: { label: 'Overcrowding!', cls: 'bg-red-50 text-red-700 border-red-200' },
  CAMERA_DISCONNECTED: {
    label: 'Camera Disconnected',
    cls: 'bg-slate-100 text-slate-600 border-slate-200',
  },
}

export default function OccupancyMonitoringPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'

  const [occupancyList, setOccupancyList] = useState([])
  const [cameras, setCameras] = useState([])
  const [spaces, setSpaces] = useState([])
  const [selectedSpaceId, setSelectedSpaceId] = useState('')
  const [yoloStatus, setYoloStatus] = useState({ yolo_ready: true, error: null })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingCamera, setEditingCamera] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [streamNonce, setStreamNonce] = useState(() => Date.now())

  const loadInitial = async () => {
    setLoading(true)
    setError('')
    try {
      const [occData, camData, spaceData, yoloData] = await Promise.all([
        cameraService.getOccupancy(),
        cameraService.listCameras(),
        spaceService.listSpaces({ isActive: true }),
        cameraService.getYoloStatus(),
      ])
      setOccupancyList(occData)
      setCameras(camData)
      setSpaces(spaceData)
      setYoloStatus(yoloData)
    } catch {
      setError('Failed to load camera & occupancy monitoring data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadInitial()

    // Real-time WebSocket updates
    let ws
    try {
      ws = new WebSocket(cameraService.getOccupancyWsUrl())
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          if (Array.isArray(data)) {
            setOccupancyList(data)
          }
        } catch {
          // Ignore malformed WS payload
        }
      }
    } catch {
      // Fallback to manual refresh if WS fails
    }

    return () => {
      if (ws) ws.close()
    }
  }, [])

  const showSuccess = (msg) => {
    setSuccess(msg)
    setTimeout(() => setSuccess(''), 3500)
  }

  const handleSaveCamera = async (payload) => {
    setSubmitting(true)
    try {
      if (editingCamera) {
        await cameraService.updateCamera(editingCamera.id, payload)
        showSuccess('Camera configuration updated.')
      } else {
        await cameraService.createCamera(payload)
        showSuccess('Camera assigned to space.')
      }
      setModalOpen(false)
      await loadInitial()
    } finally {
      setSubmitting(false)
    }
  }

  const handleConnect = async (cameraId) => {
    setError('')
    try {
      await cameraService.connectCamera(cameraId)
      setStreamNonce(Date.now())
      showSuccess('Camera connected successfully.')
      await loadInitial()
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to connect camera.')
    }
  }

  const handleDisconnect = async (cameraId) => {
    setError('')
    try {
      await cameraService.disconnectCamera(cameraId)
      showSuccess('Camera disconnected.')
      await loadInitial()
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to disconnect camera.')
    }
  }

  const handleDelete = async (cameraId) => {
    if (!window.confirm('Remove this camera assignment?')) return
    setError('')
    try {
      await cameraService.deleteCamera(cameraId)
      showSuccess('Camera removed.')
      await loadInitial()
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to delete camera.')
    }
  }

  const filteredList = selectedSpaceId
    ? occupancyList.filter((item) => String(item.space_id) === String(selectedSpaceId))
    : occupancyList

  const assignedSpaceIds = new Set(cameras.map((c) => c.space_id))
  const unassignedSpaces = spaces.filter((s) => !assignedSpaceIds.has(s.id))

  return (
    <DashboardLayout
      title="Live Occupancy Monitoring"
      subtitle="AI-powered people detection, seat availability, and camera management"
    >
      {!yoloStatus.yolo_ready && (
        <div className="mb-5 p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-800 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">YOLO Model / OpenCV Setup Required</p>
            <p className="text-xs mt-0.5">{yoloStatus.error}</p>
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

      {/* Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-6 shadow-sm flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex items-center gap-3 flex-1">
          <select
            value={selectedSpaceId}
            onChange={(e) => setSelectedSpaceId(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-royal-500 max-w-xs w-full"
          >
            <option value="">All Registered Spaces</option>
            {occupancyList.map((item) => (
              <option key={item.space_id} value={item.space_id}>
                {item.space_name} ({item.space_code})
              </option>
            ))}
          </select>
        </div>

        {isAdmin && (
          <button
            disabled={unassignedSpaces.length === 0}
            onClick={() => {
              setEditingCamera(null)
              setModalOpen(true)
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-royal-600 hover:bg-royal-700 text-white text-sm font-semibold shadow-sm disabled:opacity-50 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Assign Camera
          </button>
        )}
      </div>

      {/* Monitoring Cards Grid */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
          Loading live occupancy monitors...
        </div>
      ) : filteredList.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
          No active spaces found. Register a space in Module 02 first.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredList.map((item) => {
            const cam = cameras.find((c) => c.id === item.camera_id)
            const isConnected = item.camera_status === 'CONNECTED'
            const badge = ALERT_BADGES[item.alert_status] || ALERT_BADGES.CAMERA_DISCONNECTED

            return (
              <div
                key={item.space_id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col"
              >
                {/* Card Header */}
                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-royal-600 uppercase tracking-wider">
                      {item.space_code} &bull; {item.department}
                    </p>
                    <h3 className="text-base font-bold text-slate-900">{item.space_name}</h3>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${badge.cls}`}
                  >
                    {badge.label}
                  </span>
                </div>

                {/* Live Camera Preview */}
                <div className="bg-slate-900 aspect-video relative flex items-center justify-center">
                  {isConnected && item.camera_id ? (
                    <img
                      key={`${item.camera_id}-${item.camera_status}-${streamNonce}`}
                      src={`${cameraService.getStreamUrl(item.camera_id)}?t=${streamNonce}`}
                      alt={`Live feed for ${item.space_name}`}
                      className="w-full h-full object-contain"
                      onError={(e) => {
                        console.error('MJPEG stream failed to load:', e.currentTarget.src)
                        setError(`Unable to load live video stream for ${item.space_name}.`)
                      }}
                    />
                  ) : (
                    <div className="flex flex-col items-center text-slate-400 p-6 text-center">
                      <CameraOff className="h-10 w-10 mb-2 text-slate-500" />
                      <p className="text-sm font-medium text-slate-300">
                        {item.camera_id ? 'Camera Disconnected' : 'No Camera Assigned'}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        {item.camera_id
                          ? 'Click Connect to start live AI people detection.'
                          : 'Admin can assign a webcam or RTSP stream to this space.'}
                      </p>
                    </div>
                  )}

                  <div className="absolute top-3 left-3">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                        isConnected
                          ? 'bg-emerald-600/90 text-white'
                          : 'bg-slate-800/90 text-slate-300'
                      }`}
                    >
                      <Video className="h-3.5 w-3.5" />
                      {item.camera_status}
                    </span>
                  </div>
                </div>

                {/* Occupancy Metrics */}
                <div className="p-6 space-y-4">
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="p-3 rounded-xl bg-royal-50 border border-royal-100">
                      <p className="text-xs text-royal-700 font-medium">Detected</p>
                      <p className="text-xl font-bold text-royal-900 mt-0.5">
                        {item.detected_occupants}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100">
                      <p className="text-xs text-emerald-700 font-medium">Available Seats</p>
                      <p className="text-xl font-bold text-emerald-900 mt-0.5">
                        {item.available_seats}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <p className="text-xs text-slate-600 font-medium">Total Capacity</p>
                      <p className="text-xl font-bold text-slate-900 mt-0.5">
                        {item.total_capacity}
                      </p>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div>
                    <div className="flex items-center justify-between text-xs font-medium text-slate-600 mb-1.5">
                      <span className="flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" /> Occupancy
                      </span>
                      <span>{item.occupancy_percentage}%</span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          item.alert_status === 'OVERCROWDING'
                            ? 'bg-red-600'
                            : item.alert_status === 'HIGH_OCCUPANCY'
                            ? 'bg-amber-500'
                            : 'bg-royal-600'
                        }`}
                        style={{ width: `${Math.min(100, item.occupancy_percentage)}%` }}
                      />
                    </div>
                  </div>

                  {/* Admin Camera Controls */}
                  {isAdmin && cam && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                      <div className="flex items-center gap-2">
                        {isConnected ? (
                          <button
                            onClick={() => handleDisconnect(cam.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 text-amber-700 hover:bg-amber-100 cursor-pointer"
                          >
                            <PowerOff className="h-3.5 w-3.5" /> Disconnect
                          </button>
                        ) : (
                          <button
                            onClick={() => handleConnect(cam.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                          >
                            <Power className="h-3.5 w-3.5" /> Connect &amp; Start AI
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            setEditingCamera(cam)
                            setModalOpen(true)
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                        >
                          <Settings className="h-3.5 w-3.5" /> Configure
                        </button>
                        <button
                          onClick={() => handleDelete(cam.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <CameraModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveCamera}
        spaces={unassignedSpaces}
        editingCamera={editingCamera}
        submitting={submitting}
      />
    </DashboardLayout>
  )
}

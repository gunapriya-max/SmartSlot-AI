import { useEffect, useState } from 'react'
import { X } from 'lucide-react'

const INITIAL_FORM = {
  space_id: '',
  name: '',
  camera_type: 'WEBCAM',
  source: '0',
  high_occupancy_threshold: 80,
  overcrowding_threshold: 100,
}

export default function CameraModal({
  isOpen,
  onClose,
  onSubmit,
  spaces,
  editingCamera,
  submitting,
}) {
  const [form, setForm] = useState(INITIAL_FORM)
  const [error, setError] = useState('')

  useEffect(() => {
    if (editingCamera) {
      setForm({
        space_id: editingCamera.space_id,
        name: editingCamera.name || '',
        camera_type: editingCamera.camera_type || 'WEBCAM',
        source: editingCamera.source || '0',
        high_occupancy_threshold: editingCamera.high_occupancy_threshold ?? 80,
        overcrowding_threshold: editingCamera.overcrowding_threshold ?? 100,
      })
    } else {
      setForm({
        ...INITIAL_FORM,
        space_id: spaces[0]?.id || '',
      })
    }
    setError('')
  }, [editingCamera, isOpen])

  if (!isOpen) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    const high = Number(form.high_occupancy_threshold)
    const over = Number(form.overcrowding_threshold)
    if (high > over) {
      setError('High occupancy threshold cannot exceed overcrowding threshold.')
      return
    }

    const payload = {
      space_id: Number(form.space_id),
      name: form.name.trim(),
      camera_type: form.camera_type,
      source: form.source.trim(),
      high_occupancy_threshold: high,
      overcrowding_threshold: over,
    }

    try {
      await onSubmit(payload)
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to save camera configuration.')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="text-lg font-semibold text-slate-900">
            {editingCamera ? 'Configure Camera' : 'Assign Camera to Space'}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          {!editingCamera && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Target Space (1 Camera per Space)
              </label>
              <select
                required
                value={form.space_id}
                onChange={(e) => setForm({ ...form, space_id: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-royal-500"
              >
                <option value="" disabled>
                  Select a space...
                </option>
                {spaces.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.space_id})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Camera Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Lab 101 Main Webcam"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Camera Type</label>
              <select
                value={form.camera_type}
                onChange={(e) => setForm({ ...form, camera_type: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-royal-500"
              >
                <option value="WEBCAM">Laptop Webcam</option>
                <option value="USB">USB Webcam</option>
                <option value="RTSP">CCTV / RTSP Stream</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Source (Index or RTSP URL)
              </label>
              <input
                type="text"
                required
                value={form.source}
                onChange={(e) => setForm({ ...form, source: e.target.value })}
                placeholder="0 for default webcam"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                High Occupancy Alert (%)
              </label>
              <input
                type="number"
                min={10}
                max={100}
                required
                value={form.high_occupancy_threshold}
                onChange={(e) =>
                  setForm({ ...form, high_occupancy_threshold: e.target.value })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Overcrowding Alert (%)
              </label>
              <input
                type="number"
                min={50}
                max={200}
                required
                value={form.overcrowding_threshold}
                onChange={(e) => setForm({ ...form, overcrowding_threshold: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl text-sm font-semibold bg-royal-600 hover:bg-royal-700 text-white shadow-sm disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Saving...' : editingCamera ? 'Save Changes' : 'Assign Camera'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

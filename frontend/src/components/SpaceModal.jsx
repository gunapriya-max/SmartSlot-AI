import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { FACILITY_OPTIONS, SPACE_TYPES } from '../services/spaceService'

const INITIAL_FORM = {
  space_id: '',
  name: '',
  department: '',
  space_type: 'Classroom',
  building_name: '',
  floor_number: '',
  max_capacity: 60,
  num_seats: 60,
  description: '',
  facilities: [],
  is_active: true,
}

export default function SpaceModal({
  isOpen,
  onClose,
  onSubmit,
  editingSpace,
  submitting,
  userRole,
  userDepartment,
}) {
  const [form, setForm] = useState(INITIAL_FORM)
  const [error, setError] = useState('')

  const isHod = userRole === 'HOD'

  useEffect(() => {
    if (editingSpace) {
      setForm({
        space_id: editingSpace.space_id || '',
        name: editingSpace.name || '',
        department: editingSpace.department || '',
        space_type: editingSpace.space_type || 'Classroom',
        building_name: editingSpace.building_name || '',
        floor_number: editingSpace.floor_number || '',
        max_capacity: editingSpace.max_capacity ?? 60,
        num_seats: editingSpace.num_seats ?? 60,
        description: editingSpace.description || '',
        facilities: editingSpace.facilities || [],
        is_active: editingSpace.is_active ?? true,
      })
    } else {
      setForm({
        ...INITIAL_FORM,
        department: isHod ? userDepartment || '' : '',
      })
    }
    setError('')
  }, [editingSpace, isOpen, isHod, userDepartment])

  if (!isOpen) return null

  const toggleFacility = (facility) => {
    setForm((prev) => {
      const exists = prev.facilities.includes(facility)
      return {
        ...prev,
        facilities: exists
          ? prev.facilities.filter((f) => f !== facility)
          : [...prev.facilities, facility],
      }
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    const maxCap = Number(form.max_capacity)
    const seats = Number(form.num_seats)

    if (!form.space_id.trim() || form.space_id.trim().length < 2) {
      setError('Unique Space ID must be at least 2 characters.')
      return
    }
    if (!form.name.trim() || form.name.trim().length < 2) {
      setError('Space Name must be at least 2 characters.')
      return
    }
    if (!Number.isInteger(maxCap) || maxCap <= 0) {
      setError('Maximum Capacity must be a positive whole number.')
      return
    }
    if (!Number.isInteger(seats) || seats < 0) {
      setError('Number of Seats must be 0 or greater.')
      return
    }
    if (seats > maxCap) {
      setError('Number of Seats cannot exceed Maximum Capacity.')
      return
    }

    const payload = {
      space_id: form.space_id.trim().toUpperCase(),
      name: form.name.trim(),
      department: form.department.trim(),
      space_type: form.space_type,
      building_name: form.building_name.trim(),
      floor_number: form.floor_number.trim(),
      max_capacity: maxCap,
      num_seats: seats,
      description: form.description.trim() || null,
      facilities: form.facilities,
      is_active: form.is_active,
    }

    try {
      await onSubmit(payload)
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to save space. Please try again.')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="text-lg font-semibold text-slate-900">
            {editingSpace ? 'Edit Space' : 'Register New Space'}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Unique Space ID
              </label>
              <input
                type="text"
                required
                value={form.space_id}
                onChange={(e) => setForm({ ...form, space_id: e.target.value })}
                placeholder="e.g. CS-LAB-101"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-royal-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Space Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. AI & Robotics Lab"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Department</label>
              <input
                type="text"
                required
                disabled={isHod}
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                placeholder="e.g. Computer Science"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-royal-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Space Type</label>
              <select
                value={form.space_type}
                onChange={(e) => setForm({ ...form, space_type: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-royal-500"
              >
                {SPACE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Building Name
              </label>
              <input
                type="text"
                required
                value={form.building_name}
                onChange={(e) => setForm({ ...form, building_name: e.target.value })}
                placeholder="e.g. Academic Block A"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Floor Number
              </label>
              <input
                type="text"
                required
                value={form.floor_number}
                onChange={(e) => setForm({ ...form, floor_number: e.target.value })}
                placeholder="e.g. 2nd Floor"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Maximum Capacity
              </label>
              <input
                type="number"
                min={1}
                required
                value={form.max_capacity}
                onChange={(e) => setForm({ ...form, max_capacity: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Number of Seats
              </label>
              <input
                type="number"
                min={0}
                required
                value={form.num_seats}
                onChange={(e) => setForm({ ...form, num_seats: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Available Facilities
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {FACILITY_OPTIONS.map((facility) => {
                const checked = form.facilities.includes(facility)
                return (
                  <label
                    key={facility}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                      checked
                        ? 'bg-royal-50 border-royal-300 text-royal-800'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleFacility(facility)}
                      className="rounded border-slate-300 text-royal-600 focus:ring-royal-500"
                    />
                    <span className="truncate">{facility}</span>
                  </label>
                )
              })}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Optional notes about equipment, layout, or access..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              id="space_is_active"
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-royal-600 focus:ring-royal-500"
            />
            <label htmlFor="space_is_active" className="text-sm font-medium text-slate-700">
              Space is operational (Active)
            </label>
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
              {submitting ? 'Saving...' : editingSpace ? 'Save Changes' : 'Register Space'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

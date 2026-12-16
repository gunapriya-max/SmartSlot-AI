import { useEffect, useState } from 'react'
import {
  Building2,
  CheckCircle2,
  Edit2,
  Eye,
  Plus,
  Search,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react'
import DashboardLayout from '../components/DashboardLayout'
import SpaceModal from '../components/SpaceModal'
import SpaceDetailModal from '../components/SpaceDetailModal'
import { useAuth } from '../context/AuthContext'
import { SPACE_TYPES, spaceService } from '../services/spaceService'

export default function SpaceManagementPage() {
  const { user } = useAuth()
  const [spaces, setSpaces] = useState([])
  const [stats, setStats] = useState({
    total_spaces: 0,
    active_spaces: 0,
    inactive_spaces: 0,
    total_capacity: 0,
    type_distribution: {},
  })
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [sortBy, setSortBy] = useState('')

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingSpace, setEditingSpace] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [detailSpace, setDetailSpace] = useState(null)

  const canCreate = user?.role === 'ADMIN' || user?.role === 'HOD'

  const canModifySpace = (space) => {
    if (user?.role === 'ADMIN') return true
    if (user?.role === 'HOD') {
      return user.department?.trim().toLowerCase() === space.department?.trim().toLowerCase()
    }
    return false
  }

  const fetchData = async () => {
    setLoading(true)
    setError('')
    try {
      const [spacesData, statsData] = await Promise.all([
        spaceService.listSpaces({
          search,
          department: departmentFilter,
          spaceType: typeFilter,
          isActive: statusFilter,
          sortBy,
        }),
        spaceService.getStats(),
      ])
      setSpaces(spacesData)
      setStats(statsData)
    } catch {
      setError('Failed to load space data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchData()
    }, 200)
    return () => clearTimeout(timer)
  }, [search, departmentFilter, typeFilter, statusFilter, sortBy])

  const showSuccess = (msg) => {
    setSuccess(msg)
    setTimeout(() => setSuccess(''), 3500)
  }

  const handleSaveSpace = async (payload) => {
    setSubmitting(true)
    try {
      if (editingSpace) {
        await spaceService.updateSpace(editingSpace.id, payload)
        showSuccess('Space updated successfully.')
      } else {
        await spaceService.createSpace(payload)
        showSuccess('Space registered successfully.')
      }
      setModalOpen(false)
      await fetchData()
    } finally {
      setSubmitting(false)
    }
  }

  const handleToggleStatus = async (space) => {
    setError('')
    try {
      await spaceService.updateSpace(space.id, { is_active: !space.is_active })
      showSuccess(`Space ${space.is_active ? 'deactivated' : 'activated'} successfully.`)
      await fetchData()
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not update space status.')
    }
  }

  const handleDelete = async (space) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${space.name}" (${space.space_id})? This action cannot be undone.`
    )
    if (!confirmed) return

    setError('')
    try {
      await spaceService.deleteSpace(space.id)
      showSuccess('Space deleted successfully.')
      await fetchData()
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not delete space.')
    }
  }

  const statCards = [
    {
      label: 'Total Spaces',
      value: stats.total_spaces,
      icon: Building2,
      accent: 'bg-royal-50 text-royal-600',
    },
    {
      label: 'Active Spaces',
      value: stats.active_spaces,
      icon: CheckCircle2,
      accent: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Inactive Spaces',
      value: stats.inactive_spaces,
      icon: XCircle,
      accent: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Total Capacity',
      value: stats.total_capacity,
      icon: Users,
      accent: 'bg-indigo-50 text-indigo-600',
    },
  ]

  return (
    <DashboardLayout
      title="Space & Infrastructure Management"
      subtitle="Register, monitor, and manage college classrooms, labs, and halls"
    >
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

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-6">
        {statCards.map((card) => {
          const Icon = card.icon
          return (
            <div
              key={card.label}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex items-center justify-between"
            >
              <div>
                <p className="text-sm font-medium text-slate-500">{card.label}</p>
                <p className="text-3xl font-bold text-slate-900 mt-1">
                  {loading ? '—' : card.value}
                </p>
              </div>
              <div className={`h-12 w-12 rounded-2xl flex items-center justify-center ${card.accent}`}>
                <Icon className="h-6 w-6" />
              </div>
            </div>
          )
        })}
      </div>

      {/* Space Type Distribution */}
      {Object.keys(stats.type_distribution || {}).length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-6 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2.5">
            Space Type Distribution
          </p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(stats.type_distribution).map(([type, count]) => (
              <span
                key={type}
                className="px-3 py-1 rounded-full text-xs font-medium bg-royal-50 text-royal-800 border border-royal-100"
              >
                {type}: <strong>{count}</strong>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Search & Filters Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-6 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by space name, ID, building, or department..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
            />
          </div>

          {canCreate && (
            <button
              onClick={() => {
                setEditingSpace(null)
                setModalOpen(true)
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-royal-600 hover:bg-royal-700 text-white text-sm font-semibold shadow-sm cursor-pointer shrink-0"
            >
              <Plus className="h-4 w-4" />
              Add Space
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            placeholder="Filter by Department..."
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
          />

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-royal-500"
          >
            <option value="">All Space Types</option>
            {SPACE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-royal-500"
          >
            <option value="">All Statuses</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-royal-500"
          >
            <option value="">Sort: Newest First</option>
            <option value="capacity_desc">Capacity: High to Low</option>
            <option value="capacity_asc">Capacity: Low to High</option>
          </select>
        </div>
      </div>

      {/* Spaces Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <th className="px-6 py-3.5">Space</th>
                <th className="px-6 py-3.5">Type</th>
                <th className="px-6 py-3.5">Department</th>
                <th className="px-6 py-3.5">Location</th>
                <th className="px-6 py-3.5">Capacity / Seats</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-slate-500">
                    Loading spaces...
                  </td>
                </tr>
              ) : spaces.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-slate-500">
                    No spaces found.
                  </td>
                </tr>
              ) : (
                spaces.map((space) => {
                  const editable = canModifySpace(space)
                  return (
                    <tr
                      key={space.id}
                      onClick={() => setDetailSpace(space)}
                      className="hover:bg-slate-50/80 cursor-pointer"
                    >
                      <td className="px-6 py-4">
                        <p className="font-semibold text-slate-900">{space.name}</p>
                        <p className="text-xs text-royal-600 font-medium">{space.space_id}</p>
                      </td>
                      <td className="px-6 py-4 text-slate-700">{space.space_type}</td>
                      <td className="px-6 py-4 text-slate-700">{space.department}</td>
                      <td className="px-6 py-4 text-slate-500">
                        {space.building_name}, {space.floor_number}
                      </td>
                      <td className="px-6 py-4 text-slate-700">
                        {space.max_capacity} / {space.num_seats}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${
                            space.is_active
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {space.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td
                        className="px-6 py-4 text-right space-x-1.5 whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => setDetailSpace(space)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" /> View
                        </button>
                        {editable && (
                          <>
                            <button
                              onClick={() => {
                                setEditingSpace(space)
                                setModalOpen(true)
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-royal-700 bg-royal-50 hover:bg-royal-100 cursor-pointer"
                            >
                              <Edit2 className="h-3.5 w-3.5" /> Edit
                            </button>
                            <button
                              onClick={() => handleToggleStatus(space)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                                space.is_active
                                  ? 'text-amber-700 bg-amber-50 hover:bg-amber-100'
                                  : 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                              }`}
                            >
                              {space.is_active ? 'Deactivate' : 'Activate'}
                            </button>
                            <button
                              onClick={() => handleDelete(space)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <SpaceModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveSpace}
        editingSpace={editingSpace}
        submitting={submitting}
        userRole={user?.role}
        userDepartment={user?.department}
      />

      <SpaceDetailModal space={detailSpace} onClose={() => setDetailSpace(null)} />
    </DashboardLayout>
  )
}

import { useEffect, useState } from 'react'
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import {
  Activity,
  BarChart3,
  Building2,
  CalendarCheck,
  Clock,
  ScanFace,
  Sparkles,
  Users,
} from 'lucide-react'
import DashboardLayout from '../components/DashboardLayout'
import { useAuth } from '../context/AuthContext'
import { analyticsService } from '../services/analyticsService'
import { SPACE_TYPES, spaceService } from '../services/spaceService'

const PIE_COLORS = ['#f59e0b', '#10b981', '#ef4444', '#64748b']

export default function AnalyticsPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const isAdminOrHod = user?.role === 'ADMIN' || user?.role === 'HOD'

  const [preset, setPreset] = useState('30d')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [department, setDepartment] = useState('')
  const [spaceType, setSpaceType] = useState('')
  const [spaceId, setSpaceId] = useState('')

  const [spaces, setSpaces] = useState([])
  const [summary, setSummary] = useState(null)
  const [occupancy, setOccupancy] = useState([])
  const [bookings, setBookings] = useState(null)
  const [recStats, setRecStats] = useState(null)
  const [faceStats, setFaceStats] = useState(null)
  const [peakHours, setPeakHours] = useState(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadAnalytics = async () => {
    setLoading(true)
    setError('')
    try {
      const commonParams = {}
      if (department) commonParams.department = department
      if (spaceType) commonParams.space_type = spaceType
      if (spaceId) commonParams.space_id = spaceId

      const bookingParams = { ...commonParams }
      if (preset !== 'custom') {
        bookingParams.preset = preset
      } else {
        if (startDate) bookingParams.start_date = startDate
        if (endDate) bookingParams.end_date = endDate
      }

      const [spList, sumData, occData, bkData, pkData] = await Promise.all([
        spaceService.listSpaces(),
        analyticsService.getSummary(commonParams),
        analyticsService.getOccupancy(commonParams),
        analyticsService.getBookings(bookingParams),
        analyticsService.getPeakHours(),
      ])

      setSpaces(spList)
      setSummary(sumData)
      setOccupancy(occData)
      setBookings(bkData)
      setPeakHours(pkData)

      if (isAdminOrHod) {
        setRecStats(await analyticsService.getRecommendations())
      }
      if (isAdmin) {
        setFaceStats(await analyticsService.getFaceAnalytics())
      }
    } catch {
      setError('Failed to load analytics data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAnalytics()
  }, [preset, startDate, endDate, department, spaceType, spaceId])

  const statusPieData = bookings
    ? Object.entries(bookings.status_distribution).map(([name, value]) => ({ name, value }))
    : []

  const exportCsv = () => {
    const headers = ['Space Code', 'Space Name', 'Department', 'Type', 'Camera Status', 'Detected', 'Capacity', 'Available', 'Occupancy %']
    const rows = occupancy.map((r) => [
      r.space_code,
      `"${r.space_name}"`,
      `"${r.department}"`,
      `"${r.space_type}"`,
      r.camera_status,
      r.detected_occupants,
      r.total_capacity,
      r.available_seats,
      r.occupancy_percentage,
    ])
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `smartslot-analytics-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const overcrowdedSpaces = occupancy.filter((o) => o.alert_status === 'OVERCROWDING')
  const emptySpaces = occupancy.filter((o) => o.camera_status === 'CONNECTED' && o.detected_occupants === 0)

  return (
    <DashboardLayout
      title="Analytics & Intelligence"
      subtitle="Real-time space utilization, occupancy, bookings, and system insights"
    >
      {error && (
        <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-6 shadow-sm space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-royal-500"
          >
            <option value="today">Today</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="month">This Month</option>
            <option value="custom">Custom Range</option>
          </select>

          {user?.role === 'ADMIN' && (
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="Filter Department..."
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
            />
          )}

          <select
            value={spaceType}
            onChange={(e) => setSpaceType(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-royal-500"
          >
            <option value="">All Space Types</option>
            {SPACE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={spaceId}
            onChange={(e) => setSpaceId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-royal-500"
          >
            <option value="">All Spaces</option>
            {spaces.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        {preset === 'custom' && (
          <div className="flex flex-wrap gap-3 pt-1">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
        )}
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
          {[
            { label: 'Total Spaces', value: summary.total_spaces, icon: Building2 },
            { label: 'Active Spaces', value: summary.active_spaces, icon: Activity },
            { label: 'Total Capacity', value: summary.total_capacity, icon: Users },
            { label: 'Detected Occupants', value: summary.total_detected_occupants, icon: Users },
            { label: "Today's Bookings", value: summary.todays_bookings, icon: CalendarCheck },
            { label: 'Pending Approvals', value: summary.pending_bookings, icon: Clock },
          ].map((c) => {
            const Icon = c.icon
            return (
              <div
                key={c.label}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm"
              >
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                  <span>{c.label}</span>
                  <Icon className="h-4 w-4 text-royal-600" />
                </div>
                <p className="text-2xl font-bold text-slate-900 mt-1">
                  {loading ? '—' : c.value}
                </p>
              </div>
            )
          })}
        </div>
      )}

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-base font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-royal-600" />
            Booking Trends
          </h3>
          {bookings?.daily_trends?.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={bookings.daily_trends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="count" stroke="#2563eb" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-12 text-center">
              No booking records for the selected period.
            </p>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-base font-semibold text-slate-900 mb-4">
            Booking Status Distribution
          </h3>
          {bookings?.total_bookings > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusPieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={85}
                    label
                  >
                    {statusPieData.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-12 text-center">
              No booking status data available.
            </p>
          )}
        </div>
      </div>

      {/* Charts Row 2: Top Booked Spaces & Peak Hours */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-base font-semibold text-slate-900 mb-4">
            Most Frequently Booked Spaces
          </h3>
          {bookings?.top_booked_spaces?.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bookings.top_booked_spaces}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="booking_count" fill="#1d4ed8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-12 text-center">No space booking data yet.</p>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-base font-semibold text-slate-900 mb-4">Peak-Hour Analysis</h3>
          {peakHours?.sufficient_data ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={peakHours.peak_hours}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="hour_label" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="booking_count" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-12 text-center">
              {peakHours?.message || 'Insufficient historical data.'}
            </p>
          )}
        </div>
      </div>

      {/* Recommendation & Face Recognition Aggregate Cards */}
      {(recStats || faceStats) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {recStats && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
              <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-royal-600" />
                Smart Recommendation Analytics
              </h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-xs text-slate-500">Total Requests</p>
                  <p className="text-xl font-bold text-slate-900">{recStats.total_requests}</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-xs text-slate-500">Alternative Suggestions</p>
                  <p className="text-xl font-bold text-slate-900">
                    {recStats.alternative_suggestions_count}
                  </p>
                </div>
              </div>
            </div>
          )}

          {faceStats && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
              <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <ScanFace className="h-5 w-5 text-royal-600" />
                Face Recognition Aggregate Stats (Privacy-Safe)
              </h3>
              <div className="grid grid-cols-3 gap-3 text-sm">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-xs text-slate-500">Registered</p>
                  <p className="text-xl font-bold text-slate-900">
                    {faceStats.total_registered_users}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-xs text-slate-500">Consent Enabled</p>
                  <p className="text-xl font-bold text-slate-900">
                    {faceStats.consent_enabled_profiles}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-xs text-slate-500">Disabled</p>
                  <p className="text-xl font-bold text-slate-900">
                    {faceStats.disabled_profiles}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Space-wise Occupancy Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mb-6">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">Space-Wise Live Occupancy</h3>
          <button
            onClick={exportCsv}
            disabled={occupancy.length === 0}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-royal-600 hover:bg-royal-700 text-white disabled:opacity-50 cursor-pointer"
          >
            Export CSV
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                <th className="px-6 py-3">Space</th>
                <th className="px-6 py-3">Camera</th>
                <th className="px-6 py-3">Detected / Capacity</th>
                <th className="px-6 py-3">Occupancy %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {occupancy.map((row) => (
                <tr key={row.space_id}>
                  <td className="px-6 py-3 font-medium text-slate-900">
                    {row.space_name} ({row.space_code})
                  </td>
                  <td className="px-6 py-3 text-xs text-slate-600">{row.camera_status}</td>
                  <td className="px-6 py-3">
                    {row.detected_occupants} / {row.total_capacity}
                  </td>
                  <td className="px-6 py-3 w-48">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-royal-600"
                          style={{ width: `${Math.min(100, row.occupancy_percentage)}%` }}
                        />
                      </div>
                      <span className="text-xs font-medium text-slate-700">
                        {row.occupancy_percentage}%
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Rule-Based Smart Insights */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
        <h3 className="text-base font-semibold text-slate-900">
          Smart Insights (Rule-Based Statistical Summary)
        </h3>
        <ul className="text-sm text-slate-600 space-y-1.5 list-disc pl-5">
          <li>
            <strong>Overcrowded Spaces:</strong>{' '}
            {overcrowdedSpaces.length > 0
              ? overcrowdedSpaces.map((s) => s.space_name).join(', ')
              : 'None detected.'}
          </li>
          <li>
            <strong>Empty Connected Spaces:</strong>{' '}
            {emptySpaces.length > 0
              ? emptySpaces.map((s) => s.space_name).join(', ')
              : 'None (or cameras disconnected).'}
          </li>
          <li>
            <strong>Peak Usage:</strong>{' '}
            {peakHours?.sufficient_data && peakHours.peak_hours.length > 0
              ? `Highest booking volume at ${peakHours.peak_hours[0].hour_label}.`
              : 'More booking history is required to determine peak hours.'}
          </li>
        </ul>
      </div>
    </DashboardLayout>
  )
}

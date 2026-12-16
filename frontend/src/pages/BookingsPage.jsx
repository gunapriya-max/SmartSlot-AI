import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  Plus,
  XCircle,
  Ban,
} from 'lucide-react'
import DashboardLayout from '../components/DashboardLayout'
import { useAuth } from '../context/AuthContext'
import { bookingService } from '../services/bookingService'
import { FACILITY_OPTIONS, spaceService } from '../services/spaceService'

const STATUS_BADGES = {
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Rejected: 'bg-red-50 text-red-700 border-red-200',
  Cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
}

export default function BookingsPage() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const preselectedSpaceId = searchParams.get('spaceId') || ''

  const [tab, setTab] = useState(preselectedSpaceId ? 'new' : 'list')
  const [calendarView, setCalendarView] = useState('daily')
  const [bookings, setBookings] = useState([])
  const [spaces, setSpaces] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Filters
  const [deptFilter, setDeptFilter] = useState('')
  const [spaceFilter, setSpaceFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [dateFilter, setDateFilter] = useState('')

  const today = new Date().toISOString().split('T')[0]
  const [form, setForm] = useState({
    space_id: preselectedSpaceId,
    title: '',
    purpose: '',
    attendees: 25,
    booking_date: today,
    start_time: '09:00',
    end_time: '11:00',
    required_facilities: [],
    notes: '',
  })
  const [submitting, setSubmitting] = useState(false)

  const canApprove = user?.role === 'ADMIN' || user?.role === 'HOD'

  const summaryStats = {
    total: bookings.length,
    pending: bookings.filter((b) => b.status === 'Pending').length,
    approved: bookings.filter((b) => b.status === 'Approved').length,
    rejected: bookings.filter((b) => b.status === 'Rejected').length,
    upcoming: bookings.filter(
      (b) => b.status === 'Approved' && b.booking_date >= today
    ).length,
  }

  const fetchData = async () => {
    setLoading(true)
    setError('')
    try {
      const [bData, sData] = await Promise.all([
        bookingService.listBookings({
          department: deptFilter,
          spaceId: spaceFilter,
          status: statusFilter,
          bookingDate: dateFilter,
        }),
        spaceService.listSpaces({ isActive: true }),
      ])
      setBookings(bData)
      setSpaces(sData)
      if (!form.space_id && sData.length > 0) {
        setForm((prev) => ({ ...prev, space_id: String(sData[0].id) }))
      }
    } catch {
      setError('Failed to load bookings.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [deptFilter, spaceFilter, statusFilter, dateFilter])

  const showSuccess = (msg) => {
    setSuccess(msg)
    setTimeout(() => setSuccess(''), 3500)
  }

  const handleCreate = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await bookingService.createBooking({
        space_id: Number(form.space_id),
        title: form.title.trim(),
        purpose: form.purpose.trim(),
        attendees: Number(form.attendees),
        booking_date: form.booking_date,
        start_time: `${form.start_time}:00`,
        end_time: `${form.end_time}:00`,
        required_facilities: form.required_facilities,
        notes: form.notes.trim() || null,
      })
      showSuccess('Booking request submitted successfully.')
      setForm((prev) => ({ ...prev, title: '', purpose: '', notes: '', required_facilities: [] }))
      setTab('list')
      await fetchData()
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to submit booking request.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleApprove = async (id) => {
    setError('')
    try {
      await bookingService.approveBooking(id)
      showSuccess('Booking approved.')
      await fetchData()
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not approve booking.')
    }
  }

  const handleReject = async (id) => {
    const reason = window.prompt('Enter rejection reason (min 3 characters):')
    if (!reason || reason.trim().length < 3) return
    setError('')
    try {
      await bookingService.rejectBooking(id, reason.trim())
      showSuccess('Booking rejected.')
      await fetchData()
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not reject booking.')
    }
  }

  const handleCancel = async (id) => {
    if (!window.confirm('Cancel this booking request?')) return
    setError('')
    try {
      await bookingService.cancelBooking(id)
      showSuccess('Booking cancelled.')
      await fetchData()
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not cancel booking.')
    }
  }

  const toggleFacility = (fac) => {
    setForm((prev) => {
      const exists = prev.required_facilities.includes(fac)
      return {
        ...prev,
        required_facilities: exists
          ? prev.required_facilities.filter((f) => f !== fac)
          : [...prev.required_facilities, fac],
      }
    })
  }

  return (
    <DashboardLayout
      title="Booking & Approval Management"
      subtitle="Request spaces, manage approvals, and view booking schedules"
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

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
        {[
          { label: 'Total Bookings', value: summaryStats.total },
          { label: 'Pending Requests', value: summaryStats.pending },
          { label: 'Approved', value: summaryStats.approved },
          { label: 'Rejected', value: summaryStats.rejected },
          { label: 'Upcoming', value: summaryStats.upcoming },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm"
          >
            <p className="text-xs font-medium text-slate-500">{card.label}</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {loading ? '—' : card.value}
            </p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="inline-flex bg-white rounded-xl border border-slate-200 p-1 shadow-sm">
          {[
            { id: 'list', label: 'Bookings & History' },
            { id: 'calendar', label: 'Booking Calendar' },
            { id: 'new', label: 'New Booking Request' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                tab === t.id
                  ? 'bg-royal-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filters (shown on list & calendar) */}
      {tab !== 'new' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-6 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            placeholder="Filter by Department..."
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
          />
          <select
            value={spaceFilter}
            onChange={(e) => setSpaceFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-royal-500"
          >
            <option value="">All Spaces</option>
            {spaces.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.space_id})
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-royal-500"
          >
            <option value="">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
            <option value="Cancelled">Cancelled</option>
          </select>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
          />
        </div>
      )}

      {/* Tab 1: Bookings & History Table */}
      {tab === 'list' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="px-6 py-3.5">Booking ID</th>
                  <th className="px-6 py-3.5">Space &amp; Purpose</th>
                  <th className="px-6 py-3.5">Date &amp; Time</th>
                  <th className="px-6 py-3.5">Requested By</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                      Loading bookings...
                    </td>
                  </tr>
                ) : bookings.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                      No bookings found.
                    </td>
                  </tr>
                ) : (
                  bookings.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4 font-mono text-xs font-semibold text-royal-700">
                        {b.booking_code}
                      </td>
                      <td className="px-6 py-4">
                        <p className="font-semibold text-slate-900">{b.space_name}</p>
                        <p className="text-xs text-slate-500">
                          {b.title} &bull; {b.purpose}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-slate-700 whitespace-nowrap">
                        <p>{b.booking_date}</p>
                        <p className="text-xs text-slate-500">
                          {b.start_time.slice(0, 5)} – {b.end_time.slice(0, 5)}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-slate-700">{b.requested_by_name}</td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold border ${
                            STATUS_BADGES[b.status]
                          }`}
                        >
                          {b.status}
                        </span>
                        {b.rejection_reason && (
                          <p className="text-xs text-red-600 mt-1">{b.rejection_reason}</p>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right space-x-1.5 whitespace-nowrap">
                        {canApprove && b.status === 'Pending' && (
                          <>
                            <button
                              onClick={() => handleApprove(b.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                            </button>
                            <button
                              onClick={() => handleReject(b.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-red-50 text-red-700 hover:bg-red-100 cursor-pointer"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Reject
                            </button>
                          </>
                        )}
                        {(b.user_id === user?.id || user?.role === 'ADMIN') &&
                          (b.status === 'Pending' || b.status === 'Approved') && (
                            <button
                              onClick={() => handleCancel(b.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                            >
                              <Ban className="h-3.5 w-3.5" /> Cancel
                            </button>
                          )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Booking Calendar */}
      {tab === 'calendar' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <CalendarIcon className="h-5 w-5 text-royal-600" />
              Schedule ({calendarView.charAt(0).toUpperCase() + calendarView.slice(1)} View)
            </h3>
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
              {['daily', 'weekly', 'monthly'].map((v) => (
                <button
                  key={v}
                  onClick={() => setCalendarView(v)}
                  className={`px-3 py-1 rounded-md text-xs font-medium capitalize cursor-pointer ${
                    calendarView === v ? 'bg-royal-600 text-white' : 'text-slate-600'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {bookings.length === 0 ? (
              <p className="text-sm text-slate-500 col-span-full py-6 text-center">
                No scheduled bookings match the selected filters.
              </p>
            ) : (
              bookings.map((b) => (
                <div
                  key={b.id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-royal-700">{b.booking_date}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                        STATUS_BADGES[b.status]
                      }`}
                    >
                      {b.status}
                    </span>
                  </div>
                  <p className="font-semibold text-slate-900 text-sm">{b.title}</p>
                  <p className="text-xs text-slate-600">{b.space_name}</p>
                  <p className="text-xs text-slate-500 flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {b.start_time.slice(0, 5)} – {b.end_time.slice(0, 5)}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab 3: New Booking Request Form */}
      {tab === 'new' && (
        <form
          onSubmit={handleCreate}
          className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm max-w-2xl space-y-4"
        >
          <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2 pb-3 border-b border-slate-100">
            <Plus className="h-5 w-5 text-royal-600" />
            Submit Space Booking Request
          </h3>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Select Space</label>
            <select
              required
              value={form.space_id}
              onChange={(e) => setForm({ ...form, space_id: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-royal-500"
            >
              {spaces.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.space_id}) — Cap: {s.max_capacity}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Event / Meeting Title
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. AI Seminar"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Booking Purpose
              </label>
              <input
                type="text"
                required
                value={form.purpose}
                onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                placeholder="e.g. Guest Lecture"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Number of Attendees
              </label>
              <input
                type="number"
                min={1}
                required
                value={form.attendees}
                onChange={(e) => setForm({ ...form, attendees: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Booking Date</label>
              <input
                type="date"
                required
                value={form.booking_date}
                onChange={(e) => setForm({ ...form, booking_date: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Start Time</label>
              <input
                type="time"
                required
                value={form.start_time}
                onChange={(e) => setForm({ ...form, start_time: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">End Time</label>
              <input
                type="time"
                required
                value={form.end_time}
                onChange={(e) => setForm({ ...form, end_time: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Required Facilities
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {FACILITY_OPTIONS.filter((f) => f !== 'Other Facilities').map((fac) => (
                <label
                  key={fac}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 text-xs cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={form.required_facilities.includes(fac)}
                    onChange={() => toggleFacility(fac)}
                    className="rounded border-slate-300 text-royal-600"
                  />
                  <span>{fac}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Additional Notes
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-xl bg-royal-600 hover:bg-royal-700 text-white text-sm font-semibold shadow-sm disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Submitting...' : 'Submit Booking Request'}
          </button>
        </form>
      )}
    </DashboardLayout>
  )
}

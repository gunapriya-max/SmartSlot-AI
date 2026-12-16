import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Award,
  Building2,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  Sparkles,
  Users,
} from 'lucide-react'
import DashboardLayout from '../components/DashboardLayout'
import { FACILITY_OPTIONS, SPACE_TYPES } from '../services/spaceService'
import { recommendationService } from '../services/recommendationService'

function SpaceResultCard({ item, highlight = false }) {
  return (
    <div
      className={`bg-white rounded-2xl border p-6 shadow-sm space-y-4 ${
        highlight ? 'border-royal-500 ring-2 ring-royal-100' : 'border-slate-200'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            {highlight && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-royal-600 text-white">
                <Award className="h-3.5 w-3.5" /> Best Match
              </span>
            )}
            {item.is_alternative && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                Alternative Suggestion
              </span>
            )}
            <span className="text-xs font-semibold text-royal-600 uppercase tracking-wider">
              {item.space_code} &bull; {item.space_type}
            </span>
          </div>
          <h3 className="text-lg font-bold text-slate-900 mt-1">{item.name}</h3>
        </div>

        <div className="text-right">
          <span className="text-xs text-slate-500 block">Rule-Based Score</span>
          <span className="text-2xl font-bold text-royal-700">{item.score}</span>
          <span className="text-xs text-slate-400"> / 100</span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
          <p className="text-xs text-slate-500 flex items-center gap-1">
            <Users className="h-3.5 w-3.5" /> Max Capacity
          </p>
          <p className="font-semibold text-slate-900 mt-0.5">{item.max_capacity}</p>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
          <p className="text-xs text-slate-500">Current Occupancy</p>
          <p className="font-semibold text-slate-900 mt-0.5">
            {item.live_occupancy_verified ? (
              <span>{item.current_occupancy} (Live)</span>
            ) : (
              <span className="text-amber-700 text-xs">Camera Disconnected</span>
            )}
          </p>
        </div>

        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100">
          <p className="text-xs text-emerald-700">Available Seats</p>
          <p className="font-semibold text-emerald-900 mt-0.5">{item.available_seats}</p>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
          <p className="text-xs text-slate-500 flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" /> Location
          </p>
          <p className="font-semibold text-slate-900 mt-0.5 truncate">
            {item.building_name}, {item.floor_number}
          </p>
        </div>
      </div>

      {item.facilities?.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {item.facilities.map((fac) => (
            <span
              key={fac}
              className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-royal-50 text-royal-700"
            >
              {fac}
            </span>
          ))}
        </div>
      )}

      <div className="pt-3 border-t border-slate-100 flex items-end justify-between gap-4">
        <div className="flex-1">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
            Why this space was recommended
          </p>
          <ul className="space-y-1 text-xs text-slate-600">
            {item.reasons.map((reason, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-royal-600 shrink-0 mt-0.5" />
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        </div>
        <Link
          to={`/bookings?spaceId=${item.space_id}`}
          className="px-4 py-2 rounded-xl bg-royal-600 hover:bg-royal-700 text-white text-xs font-semibold shrink-0 shadow-sm"
        >
          Book Space
        </Link>
      </div>
    </div>
  )
}

export default function RecommendationPage() {
  const today = new Date().toISOString().split('T')[0]

  const [form, setForm] = useState({
    space_type: '',
    attendees: 30,
    preferred_department: '',
    preferred_building: '',
    required_facilities: [],
    preferred_date: today,
    start_time: '09:00',
    end_time: '11:00',
  })

  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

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

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const payload = {
        space_type: form.space_type || null,
        attendees: Number(form.attendees),
        preferred_department: form.preferred_department.trim() || null,
        preferred_building: form.preferred_building.trim() || null,
        required_facilities: form.required_facilities,
        preferred_date: form.preferred_date,
        start_time: `${form.start_time}:00`,
        end_time: `${form.end_time}:00`,
      }
      const data = await recommendationService.getRecommendations(payload)
      setResult(data)
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to generate space recommendations.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <DashboardLayout
      title="Smart Space Recommendation"
      subtitle="Find the best available space based on capacity, facilities, and live occupancy"
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Requirements Form */}
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 h-fit"
        >
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Sparkles className="h-5 w-5 text-royal-600" />
            <h2 className="text-base font-semibold text-slate-900">Your Requirements</h2>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Required Space Type
            </label>
            <select
              value={form.space_type}
              onChange={(e) => setForm({ ...form, space_type: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-royal-500"
            >
              <option value="">Any Space Type</option>
              {SPACE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Number of Attendees
            </label>
            <input
              type="number"
              min={1}
              required
              value={form.attendees}
              onChange={(e) => setForm({ ...form, attendees: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Preferred Dept.
              </label>
              <input
                type="text"
                value={form.preferred_department}
                onChange={(e) => setForm({ ...form, preferred_department: e.target.value })}
                placeholder="Optional"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Preferred Building
              </label>
              <input
                type="text"
                value={form.preferred_building}
                onChange={(e) => setForm({ ...form, preferred_building: e.target.value })}
                placeholder="Optional"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Preferred Date
            </label>
            <input
              type="date"
              required
              value={form.preferred_date}
              onChange={(e) => setForm({ ...form, preferred_date: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1 flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" /> Start Time
              </label>
              <input
                type="time"
                required
                value={form.start_time}
                onChange={(e) => setForm({ ...form, start_time: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1 flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" /> End Time
              </label>
              <input
                type="time"
                required
                value={form.end_time}
                onChange={(e) => setForm({ ...form, end_time: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-royal-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-2">
              Required Facilities
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {FACILITY_OPTIONS.filter((f) => f !== 'Other Facilities').map((fac) => {
                const checked = form.required_facilities.includes(fac)
                return (
                  <label
                    key={fac}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${
                      checked
                        ? 'bg-royal-50 border-royal-300 text-royal-800 font-medium'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleFacility(fac)}
                      className="rounded border-slate-300 text-royal-600"
                    />
                    <span className="truncate">{fac}</span>
                  </label>
                )
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-xl bg-royal-600 hover:bg-royal-700 text-white text-sm font-semibold shadow-sm disabled:opacity-60 cursor-pointer"
          >
            {loading ? 'Finding Best Spaces...' : 'Find Recommended Spaces'}
          </button>
        </form>

        {/* Results Panel */}
        <div className="lg:col-span-2 space-y-6">
          {!result ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center shadow-sm">
              <Building2 className="h-10 w-10 text-royal-300 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-slate-900">
                Enter your requirements to get recommendations
              </h3>
              <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                The engine evaluates active spaces, capacity, mandatory facilities, and live
                camera occupancy from Module 03.
              </p>
            </div>
          ) : (
            <>
              <div className="p-4 rounded-xl bg-royal-50 border border-royal-200 text-sm text-royal-800 flex items-center gap-2">
                <Info className="h-4 w-4 shrink-0" />
                <span>{result.message}</span>
              </div>

              {result.best_match && <SpaceResultCard item={result.best_match} highlight />}

              {result.other_matches?.length > 0 && (
                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wider">
                    Other Suitable Spaces
                  </h3>
                  {result.other_matches.map((item) => (
                    <SpaceResultCard key={item.space_id} item={item} />
                  ))}
                </div>
              )}

              {result.alternatives?.length > 0 && (
                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-amber-700 uppercase tracking-wider">
                    Alternative Space Suggestions
                  </h3>
                  {result.alternatives.map((item) => (
                    <SpaceResultCard key={item.space_id} item={item} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </DashboardLayout>
  )
}

import { Building2, Calendar, CheckCircle2, Layers, MapPin, Users, X, XCircle } from 'lucide-react'

export default function SpaceDetailModal({ space, onClose }) {
  if (!space) return null

  const formatDate = (iso) => {
    if (!iso) return '—'
    return new Date(iso).toLocaleString()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
          <div>
            <span className="text-xs font-semibold text-royal-600 uppercase tracking-wider">
              {space.space_id} &bull; {space.space_type}
            </span>
            <h2 className="text-lg font-bold text-slate-900">{space.name}</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Status & Department */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-slate-700">
              <Building2 className="h-4 w-4 text-royal-600" />
              <span className="font-medium">Department:</span> {space.department}
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                space.is_active
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {space.is_active ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Active
                </>
              ) : (
                <>
                  <XCircle className="h-3.5 w-3.5" /> Inactive
                </>
              )}
            </span>
          </div>

          {/* Info Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-3">
              <MapPin className="h-4 w-4 text-royal-600 mt-0.5" />
              <div>
                <p className="text-xs text-slate-500">Building &amp; Floor</p>
                <p className="font-semibold text-slate-900">
                  {space.building_name} &bull; {space.floor_number}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-3">
              <Users className="h-4 w-4 text-royal-600 mt-0.5" />
              <div>
                <p className="text-xs text-slate-500">Capacity &amp; Seating</p>
                <p className="font-semibold text-slate-900">
                  {space.max_capacity} Max Capacity &bull; {space.num_seats} Seats
                </p>
              </div>
            </div>
          </div>

          {/* Description */}
          {space.description && (
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Description
              </p>
              <p className="text-sm text-slate-700 bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                {space.description}
              </p>
            </div>
          )}

          {/* Facilities */}
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5" /> Facilities
            </p>
            {space.facilities && space.facilities.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {space.facilities.map((fac) => (
                  <span
                    key={fac}
                    className="px-3 py-1 rounded-full text-xs font-medium bg-royal-50 text-royal-700 border border-royal-100"
                  >
                    {fac}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No facilities listed.</p>
            )}
          </div>

          {/* Timestamps */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-100 text-xs text-slate-500">
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              Created: {formatDate(space.created_at)}
            </div>
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              Last Updated: {formatDate(space.updated_at)}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

import { Building, CalendarClock, CheckCircle2, ClipboardList } from 'lucide-react'
import DashboardLayout from '../components/DashboardLayout'
import { useAuth } from '../context/AuthContext'

export default function HodDashboard() {
  const { user } = useAuth()

  return (
    <DashboardLayout
      title="HOD Dashboard"
      subtitle="Department overview and booking approval readiness"
    >
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-royal-700 to-royal-600 rounded-2xl p-6 sm:p-8 text-white shadow-md mb-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-royal-100">
          Head of Department Portal
        </p>
        <h2 className="text-2xl font-bold mt-1">Welcome back, {user?.full_name}</h2>
        <p className="text-sm text-royal-100 mt-2 max-w-2xl">
          You are signed in as HOD for the <strong>{user?.department}</strong> department.
          Booking approval workflows will be enabled here in Module 05.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Department Information */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Building className="h-5 w-5 text-royal-600" />
            <h3 className="text-base font-semibold text-slate-900">Department Information</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-xs text-slate-500">Department</p>
              <p className="font-semibold text-slate-900 mt-0.5">{user?.department}</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-xs text-slate-500">HOD Email</p>
              <p className="font-semibold text-slate-900 mt-0.5">{user?.email}</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-xs text-slate-500">Account Status</p>
              <p className="font-semibold text-emerald-700 mt-0.5 flex items-center gap-1">
                <CheckCircle2 className="h-4 w-4" /> Active
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-xs text-slate-500">Approval Queue (Demo)</p>
              <p className="font-semibold text-slate-900 mt-0.5">0 Pending Requests</p>
            </div>
          </div>
        </div>

        {/* Quick Navigation */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h3 className="text-base font-semibold text-slate-900">Quick Navigation</h3>
          <div className="space-y-3">
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex items-start gap-3">
              <ClipboardList className="h-5 w-5 text-royal-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-slate-900">Booking Approvals</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Coming in Module 05: Review and approve department space requests.
                </p>
              </div>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex items-start gap-3">
              <CalendarClock className="h-5 w-5 text-royal-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-slate-900">Department Schedule</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Coming in Module 02: View allocated rooms and labs.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}

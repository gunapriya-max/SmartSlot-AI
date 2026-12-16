import { CalendarPlus, Mail, Phone, User, Building } from 'lucide-react'
import DashboardLayout from '../components/DashboardLayout'
import { useAuth } from '../context/AuthContext'

export default function StaffDashboard() {
  const { user } = useAuth()

  return (
    <DashboardLayout
      title="Staff Dashboard"
      subtitle="Personal profile and space booking readiness"
    >
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-royal-700 to-royal-600 rounded-2xl p-6 sm:p-8 text-white shadow-md mb-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-royal-100">
          Staff Portal
        </p>
        <h2 className="text-2xl font-bold mt-1">Welcome, {user?.full_name}</h2>
        <p className="text-sm text-royal-100 mt-2 max-w-2xl">
          Access your SmartSlot AI profile below. Intelligent space booking and smart
          recommendations will be available in upcoming modules.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Summary */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-base font-semibold text-slate-900 mb-4">Profile Summary</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-3">
              <User className="h-4 w-4 text-royal-600 mt-0.5" />
              <div>
                <p className="text-xs text-slate-500">Full Name</p>
                <p className="font-semibold text-slate-900">{user?.full_name}</p>
              </div>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-3">
              <Mail className="h-4 w-4 text-royal-600 mt-0.5" />
              <div>
                <p className="text-xs text-slate-500">Email</p>
                <p className="font-semibold text-slate-900">{user?.email}</p>
              </div>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-3">
              <Building className="h-4 w-4 text-royal-600 mt-0.5" />
              <div>
                <p className="text-xs text-slate-500">Department</p>
                <p className="font-semibold text-slate-900">{user?.department}</p>
              </div>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-3">
              <Phone className="h-4 w-4 text-royal-600 mt-0.5" />
              <div>
                <p className="text-xs text-slate-500">Phone Number</p>
                <p className="font-semibold text-slate-900">{user?.phone_number || 'Not provided'}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Navigation */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h3 className="text-base font-semibold text-slate-900">Quick Navigation</h3>
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex items-start gap-3">
            <CalendarPlus className="h-5 w-5 text-royal-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-slate-900">Space Booking</p>
              <p className="text-xs text-slate-500 mt-0.5">
                Coming in Module 05: Request classrooms, labs, and seminar halls.
              </p>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}

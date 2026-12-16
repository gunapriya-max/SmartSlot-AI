import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  ShieldCheck,
  UserCheck,
  Users,
  Briefcase,
} from 'lucide-react'
import DashboardLayout from '../components/DashboardLayout'
import { userService } from '../services/userService'

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    total_users: 0,
    active_users: 0,
    inactive_users: 0,
    total_admins: 0,
    total_hods: 0,
    total_staff: 0,
  })
  const [recentUsers, setRecentUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([userService.getStats(), userService.listUsers()])
      .then(([statsData, usersData]) => {
        setStats(statsData)
        setRecentUsers(usersData.slice(0, 5))
      })
      .catch(() => setError('Failed to load dashboard metrics.'))
      .finally(() => setLoading(false))
  }, [])

  const cards = [
    {
      label: 'Total Users',
      value: stats.total_users,
      icon: Users,
      accent: 'bg-royal-50 text-royal-600',
    },
    {
      label: 'Total HODs',
      value: stats.total_hods,
      icon: ShieldCheck,
      accent: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Total Staff',
      value: stats.total_staff,
      icon: Briefcase,
      accent: 'bg-sky-50 text-sky-600',
    },
    {
      label: 'Active Accounts',
      value: stats.active_users,
      icon: UserCheck,
      accent: 'bg-emerald-50 text-emerald-600',
    },
  ]

  return (
    <DashboardLayout
      title="Admin Dashboard"
      subtitle="System overview, user metrics, and quick administration"
    >
      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        {cards.map((card) => {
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent User Activity */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-royal-600" />
              <h2 className="text-base font-semibold text-slate-900">Recent User Activity</h2>
            </div>
            <Link
              to="/admin/users"
              className="text-sm font-medium text-royal-600 hover:text-royal-700 flex items-center gap-1"
            >
              Manage Users <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {loading ? (
              <p className="p-6 text-sm text-slate-500">Loading recent users...</p>
            ) : recentUsers.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">No users found.</p>
            ) : (
              recentUsers.map((u) => (
                <div key={u.id} className="px-6 py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{u.full_name}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {u.email} &bull; {u.department}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-royal-50 text-royal-700">
                      {u.role}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        u.is_active
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {u.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Quick Navigation */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Quick Navigation</h2>
          <p className="text-sm text-slate-500">
            Jump directly to core administrative tasks for Module 01.
          </p>
          <div className="space-y-3 pt-2">
            <Link
              to="/admin/users"
              className="flex items-center justify-between p-4 rounded-xl border border-slate-200 hover:border-royal-300 hover:bg-royal-50/50 transition-colors"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900">User Management</p>
                <p className="text-xs text-slate-500">Add, edit, and manage roles</p>
              </div>
              <ArrowRight className="h-4 w-4 text-royal-600" />
            </Link>

            <div className="p-4 rounded-xl bg-slate-50 border border-dashed border-slate-200">
              <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                Upcoming Modules
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Space Management, AI Occupancy Monitoring, and Booking Approvals will plug into
                this sidebar in Modules 02–07.
              </p>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}

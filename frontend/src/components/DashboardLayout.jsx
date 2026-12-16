import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  Building2,
  CalendarDays,
  Camera,
  LayoutDashboard,
  LogOut,
  Menu,
  ScanFace,
  ShieldCheck,
  Sparkles,
  UserCircle,
  Users,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function DashboardLayout({ title, subtitle, children }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const navItems = (() => {
    if (user?.role === 'ADMIN') {
      return [
        { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
        { to: '/admin/users', label: 'User Management', icon: Users },
        { to: '/spaces', label: 'Space Management', icon: Building2 },
        { to: '/monitoring', label: 'Live Monitoring', icon: Camera },
        { to: '/recommendations', label: 'Recommendations', icon: Sparkles },
        { to: '/bookings', label: 'Bookings', icon: CalendarDays },
        { to: '/face-recognition', label: 'Face Recognition', icon: ScanFace },
        { to: '/analytics', label: 'Analytics', icon: BarChart3 },
      ]
    }
    if (user?.role === 'HOD') {
      return [
        { to: '/hod', label: 'HOD Dashboard', icon: LayoutDashboard, end: true },
        { to: '/spaces', label: 'Space Management', icon: Building2 },
        { to: '/monitoring', label: 'Live Monitoring', icon: Camera },
        { to: '/recommendations', label: 'Recommendations', icon: Sparkles },
        { to: '/bookings', label: 'Bookings', icon: CalendarDays },
        { to: '/face-recognition', label: 'Face Recognition', icon: ScanFace },
        { to: '/analytics', label: 'Analytics', icon: BarChart3 },
      ]
    }
    return [
      { to: '/staff', label: 'Staff Dashboard', icon: LayoutDashboard, end: true },
      { to: '/spaces', label: 'Spaces Directory', icon: Building2 },
      { to: '/monitoring', label: 'Live Occupancy', icon: Camera },
      { to: '/recommendations', label: 'Find Space', icon: Sparkles },
      { to: '/bookings', label: 'My Bookings', icon: CalendarDays },
      { to: '/face-recognition', label: 'Face Registration', icon: ScanFace },
      { to: '/analytics', label: 'Analytics', icon: BarChart3 },
    ]
  })()

  const roleBadgeColor = {
    ADMIN: 'bg-royal-100 text-royal-800 border-royal-200',
    HOD: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    STAFF: 'bg-sky-100 text-sky-800 border-sky-200',
  }[user?.role || 'STAFF']

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-royal-800 text-white">
      <div className="flex items-center justify-between px-6 py-5 border-b border-royal-700">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-white/15 flex items-center justify-center">
            <Building2 className="h-5 w-5 text-white" />
          </div>
          <div>
            <span className="font-bold text-lg tracking-tight block leading-none">
              SmartSlot AI
            </span>
            <span className="text-[11px] text-royal-200 uppercase tracking-wider">
              Space Intelligence
            </span>
          </div>
        </div>
        <button
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden text-royal-200 hover:text-white"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 px-4 py-6 space-y-1.5">
        {navItems.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-white text-royal-800 shadow-sm'
                    : 'text-royal-100 hover:bg-royal-700/70 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          )
        })}
      </nav>

      <div className="p-4 border-t border-royal-700">
        <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-royal-900/50 mb-3">
          <UserCircle className="h-8 w-8 text-royal-200 shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-white truncate">{user?.full_name}</p>
            <p className="text-xs text-royal-200 truncate">{user?.department}</p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-royal-700 hover:bg-royal-600 text-white transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0">
        <div className="fixed inset-y-0 left-0 w-64">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative w-64 max-w-xs h-full z-10">
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-8 py-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h1 className="text-xl font-bold text-slate-900">{title}</h1>
                {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${roleBadgeColor}`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {user?.role}
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  )
}

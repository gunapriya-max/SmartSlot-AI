import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export function getDashboardPath(role) {
  switch (role) {
    case 'ADMIN':
      return '/admin'
    case 'HOD':
      return '/hod'
    case 'STAFF':
      return '/staff'
    default:
      return '/login'
  }
}

export default function ProtectedRoute({ allowedRoles }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 rounded-full border-4 border-royal-200 border-t-royal-600 animate-spin" />
          <p className="text-sm font-medium text-slate-600">Loading SmartSlot AI...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getDashboardPath(user.role)} replace />
  }

  return <Outlet />
}

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import LoginPage from './pages/LoginPage'
import AdminDashboard from './pages/AdminDashboard'
import UserManagementPage from './pages/UserManagementPage'
import HodDashboard from './pages/HodDashboard'
import StaffDashboard from './pages/StaffDashboard'
import SpaceManagementPage from './pages/SpaceManagementPage'
import OccupancyMonitoringPage from './pages/OccupancyMonitoringPage'
import RecommendationPage from './pages/RecommendationPage'
import BookingsPage from './pages/BookingsPage'
import FaceRecognitionPage from './pages/FaceRecognitionPage'
import AnalyticsPage from './pages/AnalyticsPage'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          {/* Admin Routes */}
          <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/users" element={<UserManagementPage />} />
          </Route>

          {/* HOD Routes */}
          <Route element={<ProtectedRoute allowedRoles={['HOD']} />}>
            <Route path="/hod" element={<HodDashboard />} />
          </Route>

          {/* Staff Routes */}
          <Route element={<ProtectedRoute allowedRoles={['STAFF']} />}>
            <Route path="/staff" element={<StaffDashboard />} />
          </Route>

          {/* Shared Space Management & Monitoring Routes (Admin, HOD, Staff) */}
          <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'HOD', 'STAFF']} />}>
            <Route path="/spaces" element={<SpaceManagementPage />} />
            <Route path="/monitoring" element={<OccupancyMonitoringPage />} />
            <Route path="/recommendations" element={<RecommendationPage />} />
            <Route path="/bookings" element={<BookingsPage />} />
            <Route path="/face-recognition" element={<FaceRecognitionPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

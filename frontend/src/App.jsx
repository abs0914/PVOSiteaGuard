import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AdminLayout from './components/AdminLayout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import CameraGrid from './pages/CameraGrid';
import CameraView from './pages/CameraView';
import Sites from './pages/Sites';
import Cameras from './pages/Cameras';
import Users from './pages/Users';
import Events from './pages/Events';
import TechnicianDashboard from './pages/TechnicianDashboard';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<AdminLayout />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/grid" element={<CameraGrid />} />
              <Route path="/cameras/:id/view" element={<CameraView />} />
              <Route path="/events" element={<Events />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute roles={['admin']} />}>
            <Route element={<AdminLayout />}>
              <Route path="/sites" element={<Sites />} />
              <Route path="/cameras" element={<Cameras />} />
              <Route path="/users" element={<Users />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute roles={['admin', 'technician']} />}>
            <Route element={<AdminLayout />}>
              <Route path="/technician" element={<TechnicianDashboard />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

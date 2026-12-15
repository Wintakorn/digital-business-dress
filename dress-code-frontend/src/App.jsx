import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import QuickRecord from './pages/QuickRecord.jsx';
import ViolationHistory from './pages/ViolationHistory.jsx';
import StudentManagement from './pages/StudentManagement.jsx';

const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      {/* ต้องล็อกอินก่อนถึงเข้าได้ */}
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route index element={<QuickRecord />} />
          <Route path="history" element={<ViolationHistory />} />

          {/* เฉพาะ ADMIN / TEACHER */}
          <Route element={<ProtectedRoute roles={['ADMIN', 'TEACHER']} />}>
            <Route
              path="dashboard"
              element={<Suspense fallback={<p className="p-8 text-center text-slate-500">กำลังโหลดแดชบอร์ด...</p>}><Dashboard /></Suspense>}
            />
          </Route>

          <Route element={<ProtectedRoute roles={['TEACHER']} />}>
            <Route path="advisor" element={<ViolationHistory title="หน้าครูที่ปรึกษา" />} />
          </Route>

          <Route element={<ProtectedRoute roles={['ADMIN']} />}>
            <Route path="students" element={<StudentManagement />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

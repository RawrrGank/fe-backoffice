import { Link, Navigate, Route, Routes } from 'react-router-dom'
import Layout, { SuperAdminOnly } from './components/Layout'
import { useApp } from './context/AppContext'
import ApplicationDetailPage from './pages/ApplicationDetailPage'
import ApplicationsPage from './pages/ApplicationsPage'
import DashboardPage from './pages/DashboardPage'
import LoginPage from './pages/LoginPage'
import MerchantOutletsPage from './pages/MerchantOutletsPage'
import MerchantsPage from './pages/MerchantsPage'
import NasabahDetailPage from './pages/NasabahDetailPage'
import NasabahListPage from './pages/NasabahListPage'
import OutletDetailPage from './pages/OutletDetailPage'
import SettlementsPage from './pages/SettlementsPage'
import SimAccountDetailPage from './pages/SimAccountDetailPage'

function NotFoundPage() {
  return (
    <div className="center-page">
      <h1>Halaman tidak ditemukan</h1>
      <Link to="/dashboard">Kembali ke ringkasan</Link>
    </div>
  )
}

export default function App() {
  const { toast } = useApp()
  return (
    <>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<Layout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/applications" element={<ApplicationsPage />} />
          <Route path="/applications/:id" element={<ApplicationDetailPage />} />
          <Route path="/merchants" element={<MerchantsPage />} />
          <Route path="/merchants/:merchantId" element={<MerchantOutletsPage />} />
          <Route path="/merchants/:merchantId/outlets/:outletId" element={<OutletDetailPage />} />
          <Route path="/nasabah" element={<SuperAdminOnly><NasabahListPage /></SuperAdminOnly>} />
          <Route path="/nasabah/:userId" element={<SuperAdminOnly><NasabahDetailPage /></SuperAdminOnly>} />
          {/* M9: daftar rekening digantikan daftar nasabah; detail rekening tetap di /sim-accounts/:id. */}
          <Route path="/sim-accounts" element={<Navigate to="/nasabah" replace />} />
          <Route path="/sim-accounts/:id" element={<SuperAdminOnly><SimAccountDetailPage /></SuperAdminOnly>} />
          <Route path="/settlements" element={<SuperAdminOnly><SettlementsPage /></SuperAdminOnly>} />
        </Route>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      {toast && (
        <div className={`toast${toast.error ? ' error' : ''}`} role="status">
          {toast.text}
        </div>
      )}
    </>
  )
}

import { Navigate, Route, Routes } from 'react-router-dom'
import { useEffect } from 'react'
import { PublicLayout, RequireAuth } from './components/Layout'
import { DashboardLayout } from './components/DashboardLayout'
import { useAuth } from './context/AppContext'
import Landing from './pages/Landing'
import { ForgotPassword, Login, Register } from './pages/Auth'
import Explore from './pages/Explore'
import DonationDetails from './pages/DonationDetails'
import Impact from './pages/Impact'
import { About, Contact, HowItWorks, Privacy, Terms } from './pages/Info'
import {
  CreateDonation, DonationRequests, DonorImpact, DonorOverview,
  DonorPickups, MyDonations,
} from './pages/DonorDashboard'
import {
  MyRequests, RecipientHistory, RecipientOverview, RecipientPickups,
} from './pages/RecipientDashboard'
import {
  AdminDonations, AdminOverview, AdminPickups, AdminReports,
  AdminRequests, AdminUsers, AdminVerifications,
} from './pages/AdminDashboard'
import Profile from './pages/Profile'

function DashboardRedirect() {
  const { user, loading } = useAuth()
  if (loading) return null
  return <Navigate to={user ? `/${user.role}/overview` : '/login'} replace />
}

function NotFound() {
  return <div className="container section" style={{ minHeight: '50vh' }}><div className="empty-state"><h2>Page not found</h2><p>The page you're looking for doesn't exist.</p><a className="btn btn-primary" href="/">Return home</a></div></div>
}

export function App() {
  useEffect(() => { document.title = 'ShareSphere — Turning surplus into support' }, [])
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<Landing />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="forgot-password" element={<ForgotPassword />} />
        <Route path="explore" element={<Explore />} />
        <Route path="donations/:id" element={<DonationDetails />} />
        <Route path="impact" element={<Impact />} />
        <Route path="how-it-works" element={<HowItWorks />} />
        <Route path="about" element={<About />} />
        <Route path="contact" element={<Contact />} />
        <Route path="privacy" element={<Privacy />} />
        <Route path="terms" element={<Terms />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="dashboard" element={<RequireAuth><DashboardRedirect /></RequireAuth>} />
      <Route path="donor" element={<RequireAuth roles={['donor']}><DashboardLayout role="donor" /></RequireAuth>}>
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<DonorOverview />} />
        <Route path="donations" element={<MyDonations />} />
        <Route path="create" element={<CreateDonation />} />
        <Route path="requests" element={<DonationRequests />} />
        <Route path="pickups" element={<DonorPickups />} />
        <Route path="impact" element={<DonorImpact />} />
        <Route path="profile" element={<Profile />} />
      </Route>
      <Route path="recipient" element={<RequireAuth roles={['recipient']}><DashboardLayout role="recipient" /></RequireAuth>}>
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<RecipientOverview />} />
        <Route path="requests" element={<MyRequests />} />
        <Route path="pickups" element={<RecipientPickups />} />
        <Route path="history" element={<RecipientHistory />} />
        <Route path="profile" element={<Profile />} />
      </Route>
      <Route path="admin" element={<RequireAuth roles={['admin']}><DashboardLayout role="admin" /></RequireAuth>}>
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<AdminOverview />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="verifications" element={<AdminVerifications />} />
        <Route path="donations" element={<AdminDonations />} />
        <Route path="requests" element={<AdminRequests />} />
        <Route path="pickups" element={<AdminPickups />} />
        <Route path="reports" element={<AdminReports />} />
        <Route path="profile" element={<Profile />} />
      </Route>
    </Routes>
  )
}

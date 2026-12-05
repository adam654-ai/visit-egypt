import { lazy, Suspense } from 'react';
import { Route, Routes, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { RequireAuth, RequireRole } from './components/Guards';
import { Spinner } from './components/States';
import Home from './pages/Home';
import Explore from './pages/Explore';
import DestinationDetails from './pages/DestinationDetails';
import Login from './pages/Login';
import Register from './pages/Register';

// heavier / role-gated areas are code-split
const Profile = lazy(() => import('./pages/Profile'));
const BookingFlow = lazy(() => import('./pages/BookingFlow'));
const Checkout = lazy(() => import('./pages/Checkout'));
const BookingConfirmation = lazy(() => import('./pages/BookingConfirmation'));
const MyTickets = lazy(() => import('./pages/MyTickets'));
const TicketDetail = lazy(() => import('./pages/TicketDetail'));
const Validate = lazy(() => import('./pages/Validate'));
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminDestinations = lazy(() => import('./pages/admin/AdminDestinations'));
const AdminCategories = lazy(() => import('./pages/admin/AdminCategories'));
const AdminBookings = lazy(() => import('./pages/admin/AdminBookings'));
const AdminValidate = lazy(() => import('./pages/admin/AdminValidate'));
const AdminCustomers = lazy(() => import('./pages/admin/AdminCustomers'));
const AdminSettings = lazy(() => import('./pages/admin/AdminSettings'));

export default function App() {
  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="explore" element={<Explore />} />
          <Route path="destinations/:slug" element={<DestinationDetails />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route element={<RequireAuth />}>
            <Route path="profile" element={<Profile />} />
            <Route path="book/:slug" element={<BookingFlow />} />
            <Route path="checkout/:bookingId" element={<Checkout />} />
            <Route path="booking/:bookingId" element={<BookingConfirmation />} />
            <Route path="tickets" element={<MyTickets />} />
            <Route path="tickets/:ticketId" element={<TicketDetail />} />
          </Route>
          <Route element={<RequireRole role="staff" />}>
            <Route path="validate" element={<Validate />} />
          </Route>
          <Route element={<RequireRole role="admin" />}>
            <Route path="admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboard />} />
              <Route path="destinations" element={<AdminDestinations />} />
              <Route path="categories" element={<AdminCategories />} />
              <Route path="bookings" element={<AdminBookings />} />
              <Route path="validate" element={<AdminValidate />} />
              <Route path="customers" element={<AdminCustomers />} />
              <Route path="settings" element={<AdminSettings />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

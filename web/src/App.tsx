import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './auth/AuthContext';
import { ProtectedRoute } from './auth/ProtectedRoute';
import { I18nProvider } from './i18n/I18nContext';
import { useCimsWebSocket } from './ws/useCimsWebSocket';

import { HomePage } from './citizen/HomePage';
import { AlertsPage } from './citizen/AlertsPage';
import { AlertDetailPage } from './citizen/AlertDetailPage';
import { ReportIssuePage } from './citizen/ReportIssuePage';
import { ComplaintSuccessPage } from './citizen/ComplaintSuccessPage';
import { MyComplaintsPage } from './citizen/MyComplaintsPage';
import { LiveMapPage } from './citizen/LiveMapPage';
import { CityHealthPage } from './citizen/CityHealthPage';
import { ProfilePage } from './citizen/ProfilePage';
import { CitizenLoginPage } from './citizen/CitizenLoginPage';

import { OpsLoginPage } from './ops/OpsLoginPage';
import { OpsOverviewPage } from './ops/OpsOverviewPage';
import { OpsLiveCamerasPage } from './ops/OpsLiveCamerasPage';
import { OpsAiEventsPage } from './ops/OpsAiEventsPage';
import { OpsCitizenReportsPage } from './ops/OpsCitizenReportsPage';
import { OpsCameraHealthPage } from './ops/OpsCameraHealthPage';
import { OpsSettingsPage } from './ops/OpsSettingsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: 1,
    },
  },
});

function LiveRoutes() {
  useCimsWebSocket();

  return (
    <Routes>
      <Route path="/" element={<Navigate to="/app" replace />} />

      {/* Citizen Portal */}
      <Route path="/app" element={<HomePage />} />
      <Route path="/app/login" element={<CitizenLoginPage />} />
      <Route path="/app/alerts" element={<AlertsPage />} />
      <Route path="/app/alerts/:id" element={<AlertDetailPage />} />
      <Route path="/app/map" element={<LiveMapPage />} />
      <Route path="/app/health" element={<CityHealthPage />} />
      <Route path="/app/profile" element={<ProfilePage />} />
      <Route
        path="/app/report"
        element={
          <ProtectedRoute allowedRoles={['citizen', 'operator', 'admin']} redirectTo="/app/login">
            <ReportIssuePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/app/report/success/:id"
        element={
          <ProtectedRoute allowedRoles={['citizen', 'operator', 'admin']} redirectTo="/app/login">
            <ComplaintSuccessPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/app/complaints"
        element={
          <ProtectedRoute allowedRoles={['citizen', 'operator', 'admin']} redirectTo="/app/login">
            <MyComplaintsPage />
          </ProtectedRoute>
        }
      />

      {/* Command Center */}
      <Route path="/ops/login" element={<OpsLoginPage />} />
      <Route
        path="/ops"
        element={
          <ProtectedRoute allowedRoles={['operator', 'admin']} redirectTo="/ops/login">
            <OpsOverviewPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/ops/cameras"
        element={
          <ProtectedRoute allowedRoles={['operator', 'admin']} redirectTo="/ops/login">
            <OpsLiveCamerasPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/ops/events"
        element={
          <ProtectedRoute allowedRoles={['operator', 'admin']} redirectTo="/ops/login">
            <OpsAiEventsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/ops/reports"
        element={
          <ProtectedRoute allowedRoles={['operator', 'admin']} redirectTo="/ops/login">
            <OpsCitizenReportsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/ops/health"
        element={
          <ProtectedRoute allowedRoles={['operator', 'admin']} redirectTo="/ops/login">
            <OpsCameraHealthPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/ops/settings"
        element={
          <ProtectedRoute allowedRoles={['operator', 'admin']} redirectTo="/ops/login">
            <OpsSettingsPage />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/app" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <AuthProvider>
          <BrowserRouter>
            <LiveRoutes />
          </BrowserRouter>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}

export default App;

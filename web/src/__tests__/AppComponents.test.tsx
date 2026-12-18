import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { I18nProvider } from '../i18n/I18nContext';
import { AuthProvider } from '../auth/AuthContext';
import { ProtectedRoute } from '../auth/ProtectedRoute';
import { AlertsPage } from '../citizen/AlertsPage';
import { ProfilePage } from '../citizen/ProfilePage';
import { api, setStoredTokens } from '../api/client';
import { demoRequest } from '../api/demoStore';

function renderWithProviders(ui: React.ReactElement, initialRoute = '/app') {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <I18nProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={[initialRoute]}>{ui}</MemoryRouter>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>,
  );
}

describe('Wai CIMS Frontend Components', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated users from /ops to /ops/login', () => {
    renderWithProviders(
      <Routes>
        <Route path="/ops/login" element={<div>Staff Login Screen</div>} />
        <Route
          path="/ops"
          element={
            <ProtectedRoute allowedRoles={['operator', 'admin']} redirectTo="/ops/login">
              <div>Command Center Overview</div>
            </ProtectedRoute>
          }
        />
      </Routes>,
      '/ops',
    );
    expect(screen.getByText('Staff Login Screen')).toBeInTheDocument();
  });

  it('blocks citizens from accessing /ops routes', async () => {
    setStoredTokens({
      access_token: 'cit-tok',
      refresh_token: 'cit-ref',
      user: {
        id: 'usr-cit-1',
        name: 'Rahul Deshmukh',
        role: 'citizen',
        preferred_language: 'en',
        notifications_enabled: true,
        is_active: true,
      },
    });
    vi.spyOn(api, 'getMe').mockResolvedValue({
      id: 'usr-cit-1',
      name: 'Rahul Deshmukh',
      role: 'citizen',
      preferred_language: 'en',
      notifications_enabled: true,
      is_active: true,
    });

    renderWithProviders(
      <Routes>
        <Route path="/ops/login" element={<div>Staff Login Screen</div>} />
        <Route
          path="/ops"
          element={
            <ProtectedRoute allowedRoles={['operator', 'admin']} redirectTo="/ops/login">
              <div>Command Center Overview</div>
            </ProtectedRoute>
          }
        />
      </Routes>,
      '/ops',
    );
    expect(await screen.findByText('Staff Login Screen')).toBeInTheDocument();
  });

  it('filters public alerts by category on AlertsPage', async () => {
    vi.spyOn(api, 'getCityStatus').mockResolvedValue({
      cameras_online: 98,
      cameras_total: 100,
      status_label: 'Operating normally',
      active_alerts_count: 2,
      updates: [],
    });
    const alertsSpy = vi.spyOn(api, 'getPublicAlerts').mockResolvedValue([
      {
        id: 'EVT-9037',
        type: 'waterlogging',
        category: 'water',
        title: 'Blocked storm drain & waterlogging',
        description: 'Drainage crew dispatched',
        area: 'Krishna Ghat, Ward 4',
        camera_code: 'CAM-WAI-04',
        snapshot_url: '/media/snapshots/cam_04_ghat_waterlogging.png',
        bounding_box: { x: 22, y: 44, w: 48, h: 40, label: 'Blocked drain detected' },
        severity: 'critical',
        status: 'action_taken',
        verified_by_operator: true,
        timeline: [],
        map_x: 38,
        map_y: 52,
        lat: 17.95,
        lng: 73.89,
        created_at: new Date().toISOString(),
      },
    ]);

    renderWithProviders(
      <Routes>
        <Route path="/app/alerts" element={<AlertsPage />} />
      </Routes>,
      '/app/alerts',
    );

    expect(await screen.findByText('Blocked storm drain & waterlogging')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Water' }));
    await waitFor(() => expect(alertsSpy).toHaveBeenCalledWith('water'));
  });

  it('switches language between English and Marathi on ProfilePage', async () => {
    vi.spyOn(api, 'getCityStatus').mockResolvedValue({
      cameras_online: 98,
      cameras_total: 100,
      status_label: 'Operating normally',
      active_alerts_count: 2,
      updates: [],
    });

    renderWithProviders(
      <Routes>
        <Route path="/app/profile" element={<ProfilePage />} />
      </Routes>,
      '/app/profile',
    );

    expect(screen.getByText('Profile & settings')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /मराठी/i }));
    expect(await screen.findByText('प्रोफाइल व सेटिंग्ज')).toBeInTheDocument();
  });

  it('serves standalone demo mode data and enforces ops role checks', async () => {
    const status = await demoRequest<{ cameras_online: number; cameras_total: number }>('/public/city-status');
    expect(status.cameras_online).toBe(98);
    expect(status.cameras_total).toBe(100);

    await expect(demoRequest('/ops/events')).rejects.toThrow(/Authentication credentials/);
  });
});

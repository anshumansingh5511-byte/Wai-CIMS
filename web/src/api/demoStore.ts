import type {
  CityHealth,
  CityStatus,
  Complaint,
  OpsCamera,
  OpsEvent,
  OpsStats,
  PublicAlert,
  PublicMapZone,
  SystemSettings,
  TokenResponse,
  User,
} from './types';
import { ApiError, getStoredTokens, setStoredTokens } from './client';

const DEMO_STATE_KEY = 'wai_cims_demo_state_v1';

interface DemoState {
  users: (User & { password?: string })[];
  cameras: OpsCamera[];
  events: OpsEvent[];
  complaints: Complaint[];
  settings: SystemSettings;
}

const PRIORITY_CAMERAS: [string, string, string, string, number, number, number, number, string, string, number, string, number][] = [
  ['CAM-WAI-01', 'Main Bazaar Road', 'Central Market Crossing', 'Ward 1', 17.9518, 73.8916, 64, 34, 'online', 'ILL', 99.9, '/images/scenes/cam_01_bazaar.png', 1],
  ['CAM-WAI-04', 'Krishna Ghat', 'Maha Ganpati Steps', 'Ward 4', 17.9498, 73.8924, 38, 52, 'online', 'ILL', 99.7, '/images/scenes/cam_04_ghat_waterlogging.png', 2],
  ['CAM-WAI-08', 'Siddhanathwadi', 'East Junction', 'Ward 6', 17.9532, 73.8961, 76, 44, 'online', '5G', 99.1, '/images/scenes/cam_08_siddhanathwadi.png', 3],
  ['CAM-WAI-12', 'Wai Bus Stand', 'Dhom Road Entry', 'Ward 5', 17.9545, 73.8884, 32, 36, 'online', 'ILL', 99.4, '/images/scenes/cam_12_bus_stand.png', 4],
  ['CAM-WAI-15', 'Krishna Bridge', 'North Approach', 'Ward 3', 17.9506, 73.8935, 51, 46, 'online', 'ILL', 99.8, '/images/scenes/cam_15_krishna_bridge.png', 5],
  ['CAM-WAI-19', 'Brahmanshahi', 'Heritage Ward 3', 'Ward 3', 17.9489, 73.8908, 44, 62, 'online', '5G', 98.9, '/images/scenes/cam_19_brahmanshahi.png', 6],
  ['CAM-WAI-22', 'Hospital Chowk', 'Emergency Gate', 'Ward 2', 17.9554, 73.8922, 58, 24, 'online', 'ILL', 100.0, '/images/scenes/cam_22_hospital_chowk.png', 7],
  ['CAM-WAI-27', 'Ganpati Aali', 'School Lane', 'Ward 2', 17.9501, 73.8895, 48, 38, 'online', '5G', 99.3, '/images/scenes/cam_27_ganpati_aali.png', 8],
  ['CAM-WAI-31', 'Dhom Road East', 'Collection Point 2', 'Ward 7', 17.9562, 73.8838, 25, 32, 'online', '5G', 98.7, '/images/scenes/cam_31_dhom_waste.png', 9],
  ['CAM-WAI-09', 'Dhom Road Bus Stand', 'Bay 3 & Depot Gate', 'Ward 7', 17.9558, 73.8852, 22, 28, 'offline', '5G', 94.2, '/images/scenes/cam_12_bus_stand.png', 10],
  ['CAM-WAI-64', 'Songirwadi Bypass', 'West Entry Toll Point', 'Ward 9', 17.9464, 73.8819, 16, 68, 'offline', '5G', 96.8, '/images/scenes/cam_15_krishna_bridge.png', 64],
];

const WAI_ZONES = [
  ['Main Bazaar Rd', 'Market Ward', 'Ward 1', 17.9518, 73.8915, 62, 35, '/images/scenes/cam_01_bazaar.png'],
  ['Krishna Ghat', 'Riverfront Zone', 'Ward 4', 17.9495, 73.8926, 39, 53, '/images/scenes/cam_04_ghat_waterlogging.png'],
  ['Siddhanathwadi', 'East Corridor', 'Ward 6', 17.9535, 73.8965, 75, 46, '/images/scenes/cam_08_siddhanathwadi.png'],
  ['ST Bus Stand', 'Transit Hub', 'Ward 5', 17.9542, 73.8882, 34, 37, '/images/scenes/cam_12_bus_stand.png'],
  ['Krishna Bridge', 'River Crossing', 'Ward 3', 17.9508, 73.8938, 52, 48, '/images/scenes/cam_15_krishna_bridge.png'],
  ['Brahmanshahi', 'Heritage Precinct', 'Ward 3', 17.9486, 73.8906, 45, 63, '/images/scenes/cam_19_brahmanshahi.png'],
  ['Civil Hospital Chowk', 'Medical Zone', 'Ward 2', 17.9551, 73.8920, 59, 25, '/images/scenes/cam_22_hospital_chowk.png'],
  ['Ganpati Aali', 'Temple & School Ward', 'Ward 2', 17.9500, 73.8894, 49, 39, '/images/scenes/cam_27_ganpati_aali.png'],
  ['Dhom Road', 'Collection & West Rd', 'Ward 7', 17.9560, 73.8842, 24, 30, '/images/scenes/cam_31_dhom_waste.png'],
] as const;

function isoMinutesAgo(mins: number): string {
  return new Date(Date.now() - mins * 60_000).toISOString();
}

function buildInitialDemoState(): DemoState {
  const users: (User & { password?: string })[] = [
    {
      id: 'usr-citizen-1',
      name: 'Rahul Deshmukh',
      role: 'citizen',
      title: 'Citizen',
      phone: '+919823041209',
      preferred_language: 'en',
      notifications_enabled: true,
      is_active: true,
    },
    {
      id: 'usr-op-1',
      name: 'Suresh Kulkarni',
      role: 'operator',
      title: 'Senior Operator',
      email: 'suresh.kulkarni@wai.gov.in',
      password: 'operator123',
      preferred_language: 'en',
      notifications_enabled: true,
      is_active: true,
    },
    {
      id: 'usr-op-2',
      name: 'Prakash Shinde',
      role: 'operator',
      title: 'Field Engineer',
      email: 'prakash.shinde@wai.gov.in',
      password: 'operator123',
      preferred_language: 'en',
      notifications_enabled: true,
      is_active: true,
    },
    {
      id: 'usr-admin-1',
      name: 'Anjali Joshi',
      role: 'admin',
      title: 'Chief Municipal Officer',
      email: 'admin@wai.gov.in',
      password: 'admin123',
      preferred_language: 'en',
      notifications_enabled: true,
      is_active: true,
    },
  ];

  const priorityMap = new Map(PRIORITY_CAMERAS.map((c) => [c[0], c]));
  const cameras: OpsCamera[] = [];
  for (let i = 1; i <= 100; i++) {
    const id = `CAM-WAI-${String(i).padStart(2, '0')}`;
    const p = priorityMap.get(id);
    if (p) {
      cameras.push({
        id: p[0],
        name: p[1],
        area: p[2],
        ward: p[3],
        lat: p[4],
        lng: p[5],
        map_x: p[6],
        map_y: p[7],
        status: p[8],
        uplink_type: p[9],
        uptime_30d: p[10],
        last_snapshot_at: isoMinutesAgo(p[8] === 'offline' ? 95 : 2),
        stream_url: '',
        snapshot_preview_url: p[11],
        priority_zone: p[12],
      });
    } else {
      const z = WAI_ZONES[(i - 1) % WAI_ZONES.length];
      cameras.push({
        id,
        name: `${z[0]} Point ${i}`,
        area: `${z[1]} · Sector ${(i % 4) + 1}`,
        ward: z[2],
        lat: Number((z[3] + ((i % 7) - 3) * 0.0005).toFixed(5)),
        lng: Number((z[4] + (((i / 7) % 5) - 2) * 0.0005).toFixed(5)),
        map_x: Math.min(92, Math.max(8, z[5] + ((i % 7) - 3) * 2.2)),
        map_y: Math.min(90, Math.max(10, z[6] + (((Math.floor(i / 7)) % 5) - 2) * 2.4)),
        status: 'online',
        uplink_type: i % 3 === 0 ? 'ILL' : '5G',
        uptime_30d: Number((98.2 + (i % 18) * 0.1).toFixed(1)),
        last_snapshot_at: isoMinutesAgo((i % 4) + 1),
        stream_url: '',
        snapshot_preview_url: z[7],
        priority_zone: 100 + i,
      });
    }
  }

  const events: OpsEvent[] = [
    {
      id: 'EVT-9042',
      type: 'waterlogging',
      category: 'water',
      title: 'Blocked storm drain & waterlogging',
      title_mr: 'अवरुद्ध गटार व पाणी साचणे',
      description: 'Surface water accumulation along roadside storm drain near Krishna Ghat steps.',
      area: 'Krishna Ghat, Ward 4',
      camera_id: 'CAM-WAI-04',
      snapshot_url: '/images/scenes/cam_04_ghat_waterlogging.png',
      confidence: 0.94,
      bounding_box: { x: 22, y: 44, w: 48, h: 40, label: 'Blocked drain detected' },
      severity: 'critical',
      status: 'detected',
      published_to_citizens: false,
      timeline: [
        { step: 'captured', title: 'Photo captured', description: 'Scheduled public zone snapshot from CAM-WAI-04.', timestamp: isoMinutesAgo(12), icon: 'photo_camera', done: true },
        { step: 'detected', title: 'AI detected', description: 'Surface water accumulation flagged by Wai CIMS AI.', timestamp: isoMinutesAgo(11), icon: 'smart_toy', done: true },
      ],
      created_at: isoMinutesAgo(11),
      updated_at: isoMinutesAgo(11),
    },
    {
      id: 'EVT-9037',
      type: 'waterlogging',
      category: 'water',
      title: 'Blocked storm drain & waterlogging',
      title_mr: 'कृष्णा घाट पाणी साचणे व निचरा दुरुस्ती',
      description: 'Drainage maintenance crew dispatched to clear silt at Maha Ganpati Steps.',
      area: 'Krishna Ghat, Ward 4',
      camera_id: 'CAM-WAI-04',
      snapshot_url: '/images/scenes/cam_04_ghat_waterlogging.png',
      confidence: 0.95,
      bounding_box: { x: 22, y: 44, w: 48, h: 40, label: 'Blocked drain detected' },
      severity: 'critical',
      status: 'action_taken',
      verified_by_operator_id: 'usr-op-1',
      assigned_team: 'Drainage Maintenance Crew',
      published_to_citizens: true,
      timeline: [
        { step: 'captured', title: 'Photo captured', description: 'Scheduled public zone snapshot from Camera #04.', timestamp: isoMinutesAgo(15), icon: 'photo_camera', done: true },
        { step: 'detected', title: 'AI detected', description: 'Surface water accumulation flagged by city monitoring.', timestamp: isoMinutesAgo(14), icon: 'smart_toy', done: true },
        { step: 'reviewed', title: 'Operator reviewed', description: 'Confirmed by Wai Municipal Control Room (Shift A).', timestamp: isoMinutesAgo(10), icon: 'support_agent', done: true },
        { step: 'action', title: 'Action taken', description: 'Drainage maintenance crew dispatched to Krishna Ghat.', timestamp: isoMinutesAgo(5), icon: 'engineering', done: true },
      ],
      created_at: isoMinutesAgo(5),
      updated_at: isoMinutesAgo(5),
    },
    {
      id: 'EVT-9041',
      type: 'road_blockage',
      category: 'traffic',
      title: 'Market hour traffic congestion',
      title_mr: 'बाजारपेठ रस्ता वाहतूक कोंडी',
      description: 'Slow moving auto-rickshaw and pedestrian cluster near Central Market Crossing.',
      area: 'Main Bazaar Road',
      camera_id: 'CAM-WAI-01',
      snapshot_url: '/images/scenes/cam_01_bazaar.png',
      confidence: 0.91,
      bounding_box: { x: 28, y: 38, w: 44, h: 45, label: 'Congestion cluster' },
      severity: 'warning',
      status: 'under_review',
      verified_by_operator_id: 'usr-op-1',
      published_to_citizens: true,
      timeline: [
        { step: 'captured', title: 'Photo captured', description: 'Scheduled snapshot from CAM-WAI-01.', timestamp: isoMinutesAgo(34), icon: 'photo_camera', done: true },
        { step: 'detected', title: 'AI detected', description: 'Traffic cluster flagged on Main Bazaar Road.', timestamp: isoMinutesAgo(33), icon: 'smart_toy', done: true },
        { step: 'reviewed', title: 'Operator reviewed', description: 'Traffic advisory published for morning market hours.', timestamp: isoMinutesAgo(30), icon: 'support_agent', done: true },
      ],
      created_at: isoMinutesAgo(33),
      updated_at: isoMinutesAgo(30),
    },
    {
      id: 'EVT-9040',
      type: 'garbage_overflow',
      category: 'waste',
      title: 'Waste bin overflow at collection point',
      title_mr: 'कचरा कुंडी ओव्हरफ्लो',
      description: 'Municipal waste container overflowing onto footpath near Dhom Road Bus Stand.',
      area: 'Dhom Road, Near Bus Stand',
      camera_id: 'CAM-WAI-31',
      snapshot_url: '/images/scenes/cam_31_dhom_waste.png',
      confidence: 0.88,
      bounding_box: { x: 36, y: 36, w: 30, h: 48, label: 'Overflowing bin' },
      severity: 'warning',
      status: 'detected',
      published_to_citizens: true,
      timeline: [
        { step: 'captured', title: 'Photo captured', description: 'Scheduled snapshot from CAM-WAI-31.', timestamp: isoMinutesAgo(52), icon: 'photo_camera', done: true },
        { step: 'detected', title: 'AI detected', description: 'Waste overflow flagged near collection point 2.', timestamp: isoMinutesAgo(51), icon: 'smart_toy', done: true },
      ],
      created_at: isoMinutesAgo(51),
      updated_at: isoMinutesAgo(51),
    },
    {
      id: 'EVT-9039',
      type: 'illegal_parking',
      category: 'traffic',
      title: 'No-parking zone obstruction near bus bay',
      title_mr: 'नो-पार्किंग क्षेत्रात वाहन अडथळा',
      description: 'Three-wheelers obstructing exit lane outside Wai ST Bus Stand.',
      area: 'Wai ST Bus Stand, Ward 5',
      camera_id: 'CAM-WAI-12',
      snapshot_url: '/images/scenes/cam_12_bus_stand.png',
      confidence: 0.86,
      bounding_box: { x: 18, y: 50, w: 36, h: 32, label: 'Illegal parking' },
      severity: 'warning',
      status: 'detected',
      published_to_citizens: false,
      timeline: [
        { step: 'captured', title: 'Photo captured', description: 'Scheduled snapshot from CAM-WAI-12.', timestamp: isoMinutesAgo(75), icon: 'photo_camera', done: true },
        { step: 'detected', title: 'AI detected', description: 'Obstruction detected at bus stand exit.', timestamp: isoMinutesAgo(74), icon: 'smart_toy', done: true },
      ],
      created_at: isoMinutesAgo(74),
      updated_at: isoMinutesAgo(74),
    },
    {
      id: 'EVT-9038',
      type: 'fire_smoke',
      category: 'safety',
      title: 'Dry waste smoke plume near bypass',
      title_mr: 'कचरा धुराचा इशारा',
      description: 'Smoke detected near open plot adjacent to Hospital Chowk emergency lane.',
      area: 'Hospital Chowk, Ward 2',
      camera_id: 'CAM-WAI-22',
      snapshot_url: '/images/scenes/cam_22_hospital_chowk.png',
      confidence: 0.89,
      bounding_box: { x: 45, y: 24, w: 28, h: 34, label: 'Smoke detected' },
      severity: 'critical',
      status: 'under_review',
      published_to_citizens: false,
      timeline: [
        { step: 'captured', title: 'Photo captured', description: 'Scheduled snapshot from CAM-WAI-22.', timestamp: isoMinutesAgo(100), icon: 'photo_camera', done: true },
        { step: 'detected', title: 'AI detected', description: 'Smoke plume flagged near Hospital Chowk.', timestamp: isoMinutesAgo(99), icon: 'smart_toy', done: true },
      ],
      created_at: isoMinutesAgo(99),
      updated_at: isoMinutesAgo(99),
    },
    {
      id: 'EVT-9036',
      type: 'pothole',
      category: 'infrastructure',
      title: 'Street light pole alignment fixed',
      title_mr: 'पथदिवा खांब सरळ केला',
      description: 'Municipal electrical team aligned street light pole and closed safety advisory.',
      area: 'Ganpati Aali',
      camera_id: 'CAM-WAI-27',
      snapshot_url: '/images/scenes/cam_27_ganpati_aali.png',
      confidence: 0.96,
      bounding_box: { x: 26, y: 40, w: 38, h: 36, label: 'Pole tilt > 12 deg' },
      severity: 'info',
      status: 'resolved',
      verified_by_operator_id: 'usr-op-1',
      assigned_team: 'Electrical Team',
      published_to_citizens: true,
      timeline: [
        { step: 'captured', title: 'Photo captured', description: 'Scheduled snapshot from CAM-WAI-27.', timestamp: isoMinutesAgo(1440), icon: 'photo_camera', done: true },
        { step: 'detected', title: 'AI detected', description: 'Pole tilt flagged by city monitoring.', timestamp: isoMinutesAgo(1438), icon: 'smart_toy', done: true },
        { step: 'reviewed', title: 'Operator reviewed', description: 'Electrical team dispatched and resolved.', timestamp: isoMinutesAgo(1400), icon: 'engineering', done: true },
      ],
      created_at: isoMinutesAgo(1400),
      updated_at: isoMinutesAgo(1400),
    },
  ];

  const complaints: Complaint[] = [
    {
      id: 'WAI-2026-1084',
      citizen_id: 'usr-citizen-1',
      citizen_name: 'Rahul Deshmukh',
      citizen_phone: '+919823041209',
      category: 'Water',
      title: 'Leaking water pipeline near temple',
      description: 'Roadside water pipe leaking since morning near Datta Mandir corner on Main Bazaar Road.',
      location_text: 'Main Bazaar Road, Near Datta Mandir, Wai 412803',
      lat: 17.9518,
      lng: 73.8916,
      status: 'action_taken',
      assignee_id: 'usr-op-1',
      assigned_desk: 'Ward 2 Water Desk',
      timeline: [
        { title: 'Complaint registered', note: '', timestamp: isoMinutesAgo(120), done: true },
        { title: 'Assigned to Ward 2 Water Desk', note: 'Municipal update: Repair van dispatched with valve seal kit.', timestamp: isoMinutesAgo(105), done: true },
      ],
      responses: [
        {
          author_id: 'usr-op-1',
          author_name: 'Suresh Kulkarni',
          message: 'Repair van dispatched with valve seal kit. Expected completion by 11:30 AM.',
          timestamp: isoMinutesAgo(105),
        },
      ],
      created_at: isoMinutesAgo(120),
      updated_at: isoMinutesAgo(105),
    },
    {
      id: 'WAI-2026-1041',
      citizen_id: 'usr-citizen-1',
      citizen_name: 'Rahul Deshmukh',
      citizen_phone: '+919823041209',
      category: 'Waste',
      title: 'Irregular garbage pickup at lane 3',
      description: 'Door-to-door garbage collection van skipped Brahmanshahi Lane 3 for two mornings.',
      location_text: 'Brahmanshahi, Lane 3, Wai',
      lat: 17.9489,
      lng: 73.8908,
      status: 'under_review',
      assignee_id: 'usr-op-2',
      assigned_desk: 'Sanitation Supervisor',
      timeline: [
        { title: 'Complaint registered', note: '', timestamp: isoMinutesAgo(1440), done: true },
        { title: 'Reviewed by Sanitation Supervisor', note: 'Municipal update: Morning collection van route updated for 7:30 AM.', timestamp: isoMinutesAgo(840), done: true },
      ],
      responses: [
        {
          author_id: 'usr-op-2',
          author_name: 'Prakash Shinde',
          message: 'Morning collection van route updated for 7:30 AM.',
          timestamp: isoMinutesAgo(840),
        },
      ],
      created_at: isoMinutesAgo(1440),
      updated_at: isoMinutesAgo(840),
    },
    {
      id: 'WAI-2026-0972',
      citizen_id: 'usr-citizen-1',
      citizen_name: 'Rahul Deshmukh',
      citizen_phone: '+919823041209',
      category: 'Infrastructure',
      title: 'Street light flickering near school',
      description: 'LED fixture flickering at Ganpati Aali school crossing every evening.',
      location_text: 'Ganpati Aali, Near Municipal School',
      lat: 17.9501,
      lng: 73.8895,
      status: 'resolved',
      assignee_id: 'usr-op-2',
      assigned_desk: 'Electrical Team',
      timeline: [
        { title: 'Complaint registered', note: '', timestamp: isoMinutesAgo(7200), done: true },
        { title: 'LED fixture replaced', note: 'Municipal update: Electrical team tested pole #18 and closed ticket.', timestamp: isoMinutesAgo(6000), done: true },
      ],
      responses: [
        {
          author_id: 'usr-op-2',
          author_name: 'Prakash Shinde',
          message: 'Electrical team tested pole #18 and closed ticket.',
          timestamp: isoMinutesAgo(6000),
        },
      ],
      created_at: isoMinutesAgo(7200),
      updated_at: isoMinutesAgo(6000),
    },
  ];

  return {
    users,
    cameras,
    events,
    complaints,
    settings: {
      snapshot_interval_seconds: 120,
      retention_days: 30,
      ai_server_url: 'http://ai-server:8001',
      camera_protocol: 'HLS',
      vpn_mode: 'site-to-site-ipsec',
      updated_at: new Date().toISOString(),
    },
  };
}

function loadState(): DemoState {
  try {
    const raw = localStorage.getItem(DEMO_STATE_KEY);
    if (raw) return JSON.parse(raw) as DemoState;
  } catch {
    // ignore storage errors
  }
  const initial = buildInitialDemoState();
  saveState(initial);
  return initial;
}

function saveState(state: DemoState): void {
  try {
    localStorage.setItem(DEMO_STATE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

function sanitizeUser(u: User & { password?: string }): User {
  const { password: _pwd, ...rest } = u;
  return rest;
}

function makeDemoToken(user: User): TokenResponse {
  return {
    access_token: `demo-access:${user.id}:${user.role}`,
    refresh_token: `demo-refresh:${user.id}:${user.role}`,
    token_type: 'bearer',
    user,
  };
}

function currentDemoUser(state: DemoState): User {
  const stored = getStoredTokens();
  if (!stored?.access_token) {
    throw new ApiError(401, 'Authentication credentials were not provided');
  }
  const match = state.users.find((u) => u.id === stored.user.id);
  if (!match) {
    throw new ApiError(401, 'User account not found');
  }
  return sanitizeUser(match);
}

function requireStaff(state: DemoState): User {
  const user = currentDemoUser(state);
  if (user.role !== 'operator' && user.role !== 'admin') {
    throw new ApiError(403, 'Insufficient permissions for this resource');
  }
  return user;
}

function toPublicAlert(evt: OpsEvent, cam?: OpsCamera): PublicAlert {
  return {
    id: evt.id,
    type: evt.type,
    category: evt.category,
    title: evt.title,
    title_mr: evt.title_mr,
    description: evt.description,
    area: evt.area,
    camera_code: evt.camera_id,
    snapshot_url: evt.snapshot_url,
    bounding_box: evt.bounding_box,
    severity: evt.severity,
    status: evt.status,
    verified_by_operator: Boolean(evt.verified_by_operator_id),
    assigned_team: evt.assigned_team,
    timeline: evt.timeline,
    map_x: cam?.map_x ?? 50,
    map_y: cam?.map_y ?? 50,
    lat: cam?.lat ?? 17.9514,
    lng: cam?.lng ?? 73.8902,
    created_at: evt.created_at,
  };
}

function parseJsonBody(body: BodyInit | null | undefined): Record<string, unknown> {
  if (typeof body === 'string') {
    return JSON.parse(body) as Record<string, unknown>;
  }
  return {};
}

export async function demoRequest<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {},
): Promise<T> {
  const state = loadState();
  const method = (options.method || 'GET').toUpperCase();
  const [pathname, queryStr = ''] = path.split('?');
  const params = new URLSearchParams(queryStr);

  // Auth endpoints
  if (pathname === '/auth/otp/request' && method === 'POST') {
    const body = parseJsonBody(options.body);
    return {
      message: `OTP sent to ${String(body.phone || '')}`,
      expires_in_seconds: 300,
      dev_otp_hint: '123456',
    } as T;
  }

  if (pathname === '/auth/otp/verify' && method === 'POST') {
    const body = parseJsonBody(options.body);
    if (String(body.otp || '').trim() !== '123456') {
      throw new ApiError(401, 'Invalid or expired OTP');
    }
    const phone = String(body.phone || '+919823041209').trim();
    let found = state.users.find((u) => u.phone === phone);
    if (!found) {
      found = {
        id: `usr-cit-${Date.now()}`,
        name: String(body.name || '').trim() || `Citizen ${phone.slice(-4)}`,
        role: 'citizen',
        title: 'Citizen',
        phone,
        preferred_language: 'en',
        notifications_enabled: true,
        is_active: true,
      };
      state.users.push(found);
      saveState(state);
    }
    return makeDemoToken(sanitizeUser(found)) as T;
  }

  if (pathname === '/auth/login' && method === 'POST') {
    const body = parseJsonBody(options.body);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const found = state.users.find((u) => u.email === email && u.password === password);
    if (!found || (found.role !== 'operator' && found.role !== 'admin')) {
      throw new ApiError(401, 'Invalid email or password');
    }
    return makeDemoToken(sanitizeUser(found)) as T;
  }

  if (pathname === '/auth/me' && method === 'GET') {
    return currentDemoUser(state) as T;
  }

  if (pathname === '/auth/me' && method === 'PATCH') {
    const user = currentDemoUser(state);
    const body = parseJsonBody(options.body);
    const target = state.users.find((u) => u.id === user.id)!;
    if (typeof body.name === 'string') target.name = body.name;
    if (body.preferred_language === 'en' || body.preferred_language === 'mr') {
      target.preferred_language = body.preferred_language;
    }
    if (typeof body.notifications_enabled === 'boolean') {
      target.notifications_enabled = body.notifications_enabled;
    }
    saveState(state);
    const stored = getStoredTokens();
    if (stored) {
      setStoredTokens({ ...stored, user: sanitizeUser(target) });
    }
    return sanitizeUser(target) as T;
  }

  // Public Citizen Endpoints
  if (pathname === '/public/city-status') {
    const online = state.cameras.filter((c) => c.status === 'online').length;
    const published = state.events.filter((e) => e.published_to_citizens && e.status !== 'dismissed');
    const result: CityStatus = {
      cameras_online: online,
      cameras_total: state.cameras.length,
      status_label: 'Operating normally',
      active_alerts_count: published.length,
      updates: [
        {
          id: 'ntf-home-1',
          title: 'Morning water supply on schedule',
          title_mr: 'सकाळचा पाणीपुरवठा वेळेवर सुरू',
          message: 'Dhom pipeline pressure is normal across Ganpati Aali, Brahmanshahi, and Siddhanathwadi wards.',
          message_mr: 'गणपती आळी, ब्राह्मणशाही आणि सिद्धनाथवाडी प्रभागांत धोम पाइपलाइनचा दाब सामान्य आहे.',
          department: 'Water Dept',
          icon: 'water_drop',
          created_at: isoMinutesAgo(45),
        },
        {
          id: 'ntf-home-2',
          title: 'Main Bazaar Road market hours advisory',
          title_mr: 'मुख्य बाजार रस्ता बाजारपेठ सूचना',
          message: 'Heavy vegetable market footfall expected between 10:00 AM and 1:00 PM. Four-wheelers advised to use Songirwadi bypass.',
          message_mr: 'सकाळी १०:०० ते दुपारी १:०० दरम्यान भाजी मंडईत गर्दी अपेक्षित आहे. चारचाकी वाहनांनी सोनगीरवाडी बायपास वापरावा.',
          department: 'Traffic & Safety',
          icon: 'traffic',
          created_at: isoMinutesAgo(90),
        },
        {
          id: 'ntf-home-3',
          title: 'Krishna Ghat cleanliness drive completed',
          title_mr: 'कृष्णा घाट स्वच्छता मोहीम पूर्ण',
          message: 'Sanitation team cleared silt and installed two extra waste bins near Maha Ganpati Ghat steps.',
          message_mr: 'स्वच्छता पथकाने महागणपती घाटाच्या पायऱ्यांजवळ गाळ काढून दोन अतिरिक्त कचरा कुंड्या बसवल्या.',
          department: 'Sanitation',
          icon: 'cleaning_services',
          created_at: isoMinutesAgo(1440),
        },
      ],
    };
    return result as T;
  }

  if (pathname === '/public/alerts') {
    const cat = params.get('category');
    const list = state.events
      .filter((e) => e.published_to_citizens && e.status !== 'dismissed' && (!cat || cat === 'all' || e.category === cat))
      .map((e) => toPublicAlert(e, state.cameras.find((c) => c.id === e.camera_id)));
    return list as T;
  }

  if (pathname.startsWith('/public/alerts/')) {
    const id = pathname.replace('/public/alerts/', '');
    const evt = state.events.find((e) => e.id === id && e.published_to_citizens && e.status !== 'dismissed');
    if (!evt) throw new ApiError(404, 'Public alert not found');
    return toPublicAlert(evt, state.cameras.find((c) => c.id === evt.camera_id)) as T;
  }

  if (pathname === '/public/map') {
    const zones: PublicMapZone[] = state.cameras.map((cam) => {
      const evt = state.events.find(
        (e) => e.camera_id === cam.id && e.published_to_citizens && e.status !== 'dismissed',
      );
      return {
        id: cam.id,
        name: cam.name,
        area: cam.area,
        ward: cam.ward,
        status: cam.status,
        lat: cam.lat,
        lng: cam.lng,
        map_x: cam.map_x,
        map_y: cam.map_y,
        last_snapshot_at: cam.last_snapshot_at,
        recent_event_id: evt?.id ?? null,
        recent_event_summary: evt ? `${evt.title} · ${evt.status.replace('_', ' ')}` : null,
        has_active_alert: Boolean(evt && evt.status !== 'resolved'),
      };
    });
    return zones as T;
  }

  if (pathname === '/public/health') {
    const online = state.cameras.filter((c) => c.status === 'online').length;
    const health: CityHealth = {
      cameras_online: online,
      cameras_total: state.cameras.length,
      cameras_maintenance: state.cameras.length - online,
      detected_today: 24,
      events_resolved: 18,
      resolution_rate_percent: 75,
      avg_response_minutes: 38,
      categories: [
        { category: 'traffic', label: 'Traffic & Roads', count: 8, percent: 100 },
        { category: 'water', label: 'Water & Drainage', count: 6, percent: 75 },
        { category: 'waste', label: 'Waste Management', count: 5, percent: 62 },
        { category: 'infrastructure', label: 'Street Lights & Infra', count: 5, percent: 62 },
      ],
      seven_day_trend: [
        { day: 'Sat', detected: 16, resolved: 14 },
        { day: 'Sun', detected: 12, resolved: 11 },
        { day: 'Mon', detected: 21, resolved: 19 },
        { day: 'Tue', detected: 18, resolved: 17 },
        { day: 'Wed', detected: 22, resolved: 20 },
        { day: 'Thu', detected: 19, resolved: 18 },
        { day: 'Fri', detected: 24, resolved: 18 },
      ],
    };
    return health as T;
  }

  // Complaints
  if (pathname === '/complaints' && method === 'POST') {
    const user = currentDemoUser(state);
    const fd = options.body instanceof FormData ? options.body : null;
    const category = String(fd?.get('category') || 'Water');
    const locationText = String(fd?.get('location_text') || 'Main Bazaar Road, Wai');
    const description = String(fd?.get('description') || '');
    const id = `WAI-2026-${Math.floor(1100 + Math.random() * 8800)}`;
    const now = new Date().toISOString();
    const deskMap: Record<string, string> = {
      Water: 'Ward 2 Water Desk',
      Waste: 'Sanitation Supervisor',
      Traffic: 'Traffic Control',
      Safety: 'Public Safety Desk',
      Infrastructure: 'Electrical & Roads Team',
    };
    const desk = deskMap[category] || 'Municipal Support Desk';
    const created: Complaint = {
      id,
      citizen_id: user.id,
      citizen_name: user.name,
      citizen_phone: user.phone,
      category,
      title: description.slice(0, 65) || `${category} issue`,
      description,
      location_text: locationText,
      status: 'submitted',
      assigned_desk: desk,
      timeline: [{ title: 'Complaint registered', note: `Routed to ${desk}.`, timestamp: now, done: true }],
      responses: [],
      created_at: now,
      updated_at: now,
    };
    state.complaints.unshift(created);
    saveState(state);
    return created as T;
  }

  if (pathname === '/complaints/mine') {
    const user = currentDemoUser(state);
    return state.complaints.filter((c) => c.citizen_id === user.id) as T;
  }

  if (pathname.startsWith('/complaints/')) {
    const user = currentDemoUser(state);
    const id = pathname.replace('/complaints/', '');
    const cmp = state.complaints.find((c) => c.id === id);
    if (!cmp) throw new ApiError(404, 'Complaint not found');
    if (user.role === 'citizen' && cmp.citizen_id !== user.id) {
      throw new ApiError(403, 'Not authorized');
    }
    return cmp as T;
  }

  // Ops Endpoints
  if (pathname === '/ops/stats') {
    requireStaff(state);
    const online = state.cameras.filter((c) => c.status === 'online').length;
    const pending = state.events.filter((e) => e.status === 'detected' || e.status === 'under_review');
    const stats: OpsStats = {
      cameras_online: online,
      cameras_total: state.cameras.length,
      offline_summary: `${state.cameras.length - online} offline (Dhom Rd, Songirwadi)`,
      abnormalities_today: 24,
      resolved_today: 18,
      avg_confidence_percent: 92,
      pending_review_count: pending.length,
      pending_critical_count: pending.filter((e) => e.severity === 'critical').length,
      pending_warning_count: pending.filter((e) => e.severity !== 'critical').length,
      open_complaints_count: state.complaints.filter((c) => c.status !== 'resolved').length + 10,
      avg_response_minutes: 38,
      hourly_events: [
        { label: '06:00', detected: 2, confirmed: 1 },
        { label: '07:00', detected: 4, confirmed: 3 },
        { label: '08:00', detected: 7, confirmed: 5 },
        { label: '09:00', detected: 9, confirmed: 7 },
        { label: '10:00', detected: 8, confirmed: 6 },
        { label: '11:00', detected: 5, confirmed: 4 },
        { label: '12:00', detected: 6, confirmed: 5 },
        { label: 'Now', detected: 4, confirmed: 3 },
      ],
      recent_events: state.events.slice(0, 5),
    };
    return stats as T;
  }

  if (pathname === '/ops/events') {
    requireStaff(state);
    const q = (params.get('q') || '').toLowerCase();
    return state.events.filter(
      (e) =>
        !q ||
        e.id.toLowerCase().includes(q) ||
        e.title.toLowerCase().includes(q) ||
        e.area.toLowerCase().includes(q) ||
        e.camera_id.toLowerCase().includes(q),
    ) as T;
  }

  if (pathname.startsWith('/ops/events/') && method === 'POST') {
    const staff = requireStaff(state);
    const parts = pathname.split('/');
    const id = parts[3];
    const action = parts[4];
    const evt = state.events.find((e) => e.id === id);
    if (!evt) throw new ApiError(404, 'Event not found');
    const now = new Date().toISOString();
    if (action === 'confirm') {
      evt.status = 'confirmed';
      evt.verified_by_operator_id = staff.id;
    } else if (action === 'dismiss') {
      evt.status = 'dismissed';
      evt.published_to_citizens = false;
      evt.verified_by_operator_id = staff.id;
    } else if (action === 'assign') {
      const body = parseJsonBody(options.body);
      evt.assigned_team = String(body.assigned_team || 'Field Team');
      evt.status = 'action_taken';
      evt.verified_by_operator_id = staff.id;
    } else if (action === 'publish') {
      evt.published_to_citizens = true;
      evt.verified_by_operator_id = staff.id;
      if (evt.status === 'detected' || evt.status === 'under_review') {
        evt.status = 'confirmed';
      }
    }
    evt.updated_at = now;
    saveState(state);
    return evt as T;
  }

  if (pathname === '/ops/cameras' && method === 'GET') {
    requireStaff(state);
    const st = params.get('status');
    const q = (params.get('q') || '').toLowerCase();
    return state.cameras.filter(
      (c) =>
        (!st || c.status === st) &&
        (!q || c.id.toLowerCase().includes(q) || c.name.toLowerCase().includes(q) || c.area.toLowerCase().includes(q)),
    ) as T;
  }

  if (pathname === '/ops/cameras' && method === 'POST') {
    const staff = requireStaff(state);
    if (staff.role !== 'admin') throw new ApiError(403, 'Admin required');
    const body = parseJsonBody(options.body);
    const cam: OpsCamera = {
      id: String(body.id || `CAM-WAI-${state.cameras.length + 1}`),
      name: String(body.name || 'New Camera'),
      area: String(body.area || 'Wai Zone'),
      ward: String(body.ward || 'Ward 1'),
      lat: 17.9514,
      lng: 73.8902,
      map_x: 50,
      map_y: 50,
      status: 'online',
      uplink_type: String(body.uplink_type || '5G'),
      uptime_30d: 100,
      last_snapshot_at: new Date().toISOString(),
      stream_url: '',
      snapshot_preview_url: '/images/scenes/cam_01_bazaar.png',
      priority_zone: state.cameras.length + 1,
    };
    state.cameras.push(cam);
    saveState(state);
    return cam as T;
  }

  if (pathname === '/ops/complaints') {
    requireStaff(state);
    const q = (params.get('q') || '').toLowerCase();
    return state.complaints.filter(
      (c) => !q || c.id.toLowerCase().includes(q) || c.title.toLowerCase().includes(q) || c.location_text.toLowerCase().includes(q),
    ) as T;
  }

  if (pathname.startsWith('/ops/complaints/') && pathname.endsWith('/respond') && method === 'POST') {
    const staff = requireStaff(state);
    const id = pathname.split('/')[3];
    const cmp = state.complaints.find((c) => c.id === id);
    if (!cmp) throw new ApiError(404, 'Complaint not found');
    const body = parseJsonBody(options.body);
    const now = new Date().toISOString();
    if (typeof body.status === 'string') cmp.status = body.status;
    if (typeof body.assigned_desk === 'string') cmp.assigned_desk = body.assigned_desk;
    cmp.responses.push({
      author_id: staff.id,
      author_name: staff.name,
      message: String(body.message || ''),
      timestamp: now,
    });
    cmp.timeline.push({
      title: `Update from ${cmp.assigned_desk || staff.name}`,
      note: `Municipal update: ${String(body.message || '')}`,
      timestamp: now,
      done: true,
    });
    cmp.updated_at = now;
    saveState(state);
    return cmp as T;
  }

  if (pathname === '/ops/settings' && method === 'GET') {
    requireStaff(state);
    return state.settings as T;
  }

  if (pathname === '/ops/settings' && method === 'PUT') {
    const staff = requireStaff(state);
    if (staff.role !== 'admin') throw new ApiError(403, 'Admin required');
    const body = parseJsonBody(options.body);
    state.settings = {
      ...state.settings,
      snapshot_interval_seconds: Number(body.snapshot_interval_seconds || state.settings.snapshot_interval_seconds),
      retention_days: Number(body.retention_days || state.settings.retention_days),
      updated_at: new Date().toISOString(),
    };
    saveState(state);
    return state.settings as T;
  }

  if (pathname === '/ops/users' && method === 'GET') {
    requireStaff(state);
    return state.users.filter((u) => u.role !== 'citizen').map(sanitizeUser) as T;
  }

  if (pathname === '/ops/users' && method === 'POST') {
    const staff = requireStaff(state);
    if (staff.role !== 'admin') throw new ApiError(403, 'Admin required');
    const body = parseJsonBody(options.body);
    const created: User & { password?: string } = {
      id: `usr-staff-${Date.now()}`,
      name: String(body.name || ''),
      email: String(body.email || '').toLowerCase(),
      password: String(body.password || 'operator123'),
      role: body.role === 'admin' ? 'admin' : 'operator',
      title: String(body.title || (body.role === 'admin' ? 'Administrator' : 'Control Room Operator')),
      preferred_language: 'en',
      notifications_enabled: true,
      is_active: true,
    };
    state.users.push(created);
    saveState(state);
    return sanitizeUser(created) as T;
  }

  throw new ApiError(404, `Demo endpoint not implemented: ${method} ${pathname}`);
}

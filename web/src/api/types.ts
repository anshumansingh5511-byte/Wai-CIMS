export type UserRole = 'citizen' | 'operator' | 'admin';

export interface User {
  id: string;
  name: string;
  role: UserRole;
  title?: string | null;
  phone?: string | null;
  email?: string | null;
  preferred_language: 'en' | 'mr';
  notifications_enabled: boolean;
  is_active: boolean;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: User;
}

export interface MunicipalUpdate {
  id: string;
  title: string;
  title_mr?: string | null;
  message: string;
  message_mr?: string | null;
  department?: string | null;
  icon?: string | null;
  created_at: string;
}

export interface CityStatus {
  cameras_online: number;
  cameras_total: number;
  status_label: string;
  active_alerts_count: number;
  updates: MunicipalUpdate[];
}

export interface TimelineItem {
  step?: string;
  title: string;
  description?: string;
  note?: string;
  timestamp: string;
  icon?: string;
  done?: boolean;
}

export interface BoundingBox {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
}

export interface PublicAlert {
  id: string;
  type: string;
  category: string;
  title: string;
  title_mr?: string | null;
  description: string;
  area: string;
  camera_code: string;
  snapshot_url: string;
  bounding_box: BoundingBox;
  severity: 'critical' | 'warning' | 'info' | string;
  status: string;
  verified_by_operator: boolean;
  assigned_team?: string | null;
  timeline: TimelineItem[];
  map_x: number;
  map_y: number;
  lat: number;
  lng: number;
  created_at: string;
}

export interface PublicMapZone {
  id: string;
  name: string;
  area: string;
  ward: string;
  status: 'online' | 'offline' | 'maintenance' | string;
  lat: number;
  lng: number;
  map_x: number;
  map_y: number;
  last_snapshot_at?: string | null;
  recent_event_id?: string | null;
  recent_event_summary?: string | null;
  has_active_alert: boolean;
}

export interface CityHealth {
  cameras_online: number;
  cameras_total: number;
  cameras_maintenance: number;
  detected_today: number;
  events_resolved: number;
  resolution_rate_percent: number;
  avg_response_minutes: number;
  categories: { category: string; label: string; count: number; percent: number }[];
  seven_day_trend: { day: string; detected: number; resolved: number }[];
}

export interface ComplaintResponseItem {
  author_id: string;
  author_name: string;
  message: string;
  timestamp: string;
}

export interface Complaint {
  id: string;
  citizen_id: string;
  citizen_name?: string | null;
  citizen_phone?: string | null;
  category: string;
  title: string;
  description: string;
  location_text: string;
  photo_url?: string | null;
  lat?: number | null;
  lng?: number | null;
  status: 'submitted' | 'under_review' | 'action_taken' | 'resolved' | string;
  assignee_id?: string | null;
  assigned_desk?: string | null;
  timeline: TimelineItem[];
  responses: ComplaintResponseItem[];
  created_at: string;
  updated_at: string;
}

export interface OpsEvent {
  id: string;
  type: string;
  category: string;
  title: string;
  title_mr?: string | null;
  description: string;
  area: string;
  camera_id: string;
  snapshot_url: string;
  confidence: number;
  bounding_box: BoundingBox;
  severity: 'critical' | 'warning' | 'info' | string;
  status: 'detected' | 'under_review' | 'confirmed' | 'dismissed' | 'action_taken' | 'resolved' | string;
  verified_by_operator_id?: string | null;
  assigned_team?: string | null;
  published_to_citizens: boolean;
  timeline: TimelineItem[];
  created_at: string;
  updated_at: string;
}

export interface OpsCamera {
  id: string;
  name: string;
  area: string;
  ward: string;
  lat: number;
  lng: number;
  map_x: number;
  map_y: number;
  status: 'online' | 'offline' | 'maintenance' | string;
  uplink_type: '5G' | 'ILL' | string;
  uptime_30d: number;
  last_snapshot_at?: string | null;
  stream_url: string;
  snapshot_preview_url: string;
  priority_zone: number;
}

export interface OpsStats {
  cameras_online: number;
  cameras_total: number;
  offline_summary: string;
  abnormalities_today: number;
  resolved_today: number;
  avg_confidence_percent: number;
  pending_review_count: number;
  pending_critical_count: number;
  pending_warning_count: number;
  open_complaints_count: number;
  avg_response_minutes: number;
  hourly_events: { label: string; detected: number; confirmed: number }[];
  recent_events: OpsEvent[];
}

export interface SystemSettings {
  snapshot_interval_seconds: number;
  retention_days: number;
  ai_server_url: string;
  camera_protocol: string;
  vpn_mode: string;
  updated_at: string;
}

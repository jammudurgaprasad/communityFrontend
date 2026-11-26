import { Role } from '../models/role.model';

export const APP_NAME = 'Gatherly';
export const API_BASE_URL = '/api';

export const SESSION_KEYS = {
  token: 'gatherly-token',
  role: 'gatherly-role',
  userId: 'gatherly-user-id',
  email: 'gatherly-email',
  name: 'gatherly-name',
  profilePic: 'gatherly-profile-pic'
} as const;

const ROLE_MAP: Record<string, Role> = {
  ADMIN: 'admin',
  CITIZEN: 'citizen',
  USER: 'citizen',
  USER_ORGANIZER: 'user-organizer',
  ORGANIZATION: 'organization'
};

export function toFrontendRole(role?: string | null): Role {
  if (!role) return 'citizen';
  return ROLE_MAP[role.toUpperCase().replace(/-/g, '_')] ?? 'citizen';
}

export function dashboardRoute(role?: Role | string | null): string {
  const normalized = role && (role.includes('-') || role === role.toLowerCase())
    ? role as Role
    : toFrontendRole(role);
  switch (normalized) {
    case 'admin': return '/admin/dashboard';
    case 'organization': return '/organization/dashboard';
    case 'user-organizer': return '/user-organizer/dashboard';
    default: return '/citizen/dashboard';
  }
}

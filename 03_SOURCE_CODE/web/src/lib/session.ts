/**
 * Page-session token/role accessors. The token lives in sessionStorage for the
 * lifetime of the tab (set by the login page); the refresh token stays in an
 * httpOnly cookie. Never persist the access token to localStorage.
 */
export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.sessionStorage.getItem('edumid.token');
}

export function getRole(): string | null {
  if (typeof window === 'undefined') return null;
  return window.sessionStorage.getItem('edumid.role');
}

export const ROLE_LABEL: Record<string, string> = {
  super_admin: 'Super Admin',
  main_vendor: 'Main Vendor',
  vendor_admin: 'Vendor Admin',
  production_manager: 'Production Manager',
  school_admin: 'Principal',
  teacher: 'Teacher',
  student: 'Student',
  parent: 'Parent',
  staff: 'School Staff',
  driver: 'Driver',
  pending_applicant: 'Pending Approval',
};

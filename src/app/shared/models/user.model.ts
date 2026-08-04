/**
 * Áreas de permiso del backend jyv (`ALL_PERMISSION_AREAS`). El consultorio solo
 * usa las tres últimas más `dashboard`, pero el token trae todas.
 */
export type PermissionArea =
  | 'dashboard'
  | 'users'
  | 'sales'
  | 'categories'
  | 'products'
  | 'suppliers'
  | 'inventory'
  | 'invoices'
  | 'uploads'
  | 'doctor'
  | 'patients'
  | 'medicalRecords'
  | 'appointments';

export type PermissionLevel = 'read' | 'write';

export interface RolePermission {
  area: PermissionArea;
  level: PermissionLevel;
}

export interface RoleSummary {
  id: string;
  name: string;
  slug: string;
}

/** Lo que devuelve `GET /v1/auth/me`. */
export interface AuthProfile {
  uid: string;
  email: string;
  displayName: string;
  roleId: string;
  role: RoleSummary;
  permissions: RolePermission[];
}

export interface DoctorOption {
  id: string;
  displayName: string;
}

/** `write` implica `read`; el slug `admin` pasa por encima de todo, igual que en el backend. */
export const hasPermission = (
  profile: AuthProfile | null,
  area: PermissionArea,
  level: PermissionLevel = 'write',
): boolean => {
  if (!profile) {
    return false;
  }
  if (profile.role.slug === 'admin') {
    return true;
  }
  const permission = profile.permissions.find((item) => item.area === area);
  if (!permission) {
    return false;
  }
  return level === 'read' ? true : permission.level === 'write';
};

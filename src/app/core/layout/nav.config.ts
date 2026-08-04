import { PermissionArea, PermissionLevel } from '../../shared/models';

export interface NavItem {
  label: string;
  icon: string;
  route: string;
  area: PermissionArea;
  level?: PermissionLevel;
}

/**
 * Menú del shell. Cada entrada declara el área que la habilita; el shell filtra
 * con el mismo `hasPermission` que usa el backend, así que recepción no ve
 * "Expediente" y el doctor sí.
 */
export const NAV_ITEMS: NavItem[] = [
  { label: 'Inicio', icon: 'pi pi-home', route: '/inicio', area: 'appointments', level: 'read' },
  { label: 'Agenda', icon: 'pi pi-calendar', route: '/agenda', area: 'appointments', level: 'read' },
  { label: 'Pacientes', icon: 'pi pi-users', route: '/pacientes', area: 'patients', level: 'read' },
  {
    label: 'Expediente',
    icon: 'pi pi-folder-open',
    route: '/expediente',
    area: 'medicalRecords',
    level: 'read',
  },
];

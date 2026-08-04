export type PatientSex = 'male' | 'female' | 'other';

export type BloodType = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';

export interface PatientEmergencyContact {
  name: string;
  phone: string;
  relationship?: string;
}

/** Paciente tal como lo devuelve la API, con fechas ya normalizadas a `Date`. */
export interface Patient {
  id: string;
  folio: string;
  firstName: string;
  lastName: string;
  fullName: string;
  birthDate: Date;
  /** La calcula el backend; no se edita en el front. */
  age: number;
  sex: PatientSex;
  phone?: string;
  email?: string;
  curp?: string;
  bloodType?: BloodType;
  allergies: string[];
  chronicConditions: string[];
  customerId?: string;
  address?: string;
  emergencyContact?: PatientEmergencyContact;
  notes?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface PatientOverview {
  patient: Patient;
  recordCount: number;
  upcomingAppointments: number;
  lastVisitAt: Date | null;
}

/** Payload de alta/edición. `birthDate` viaja como `YYYY-MM-DD`. */
export interface PatientPayload {
  firstName: string;
  lastName: string;
  birthDate: string;
  sex: PatientSex;
  phone?: string | null;
  email?: string | null;
  curp?: string | null;
  bloodType?: BloodType | null;
  allergies?: string[];
  chronicConditions?: string[];
  customerId?: string | null;
  address?: string | null;
  emergencyContact?: PatientEmergencyContact | null;
  notes?: string | null;
  isActive?: boolean;
}

export const SEX_LABELS: Record<PatientSex, string> = {
  male: 'Masculino',
  female: 'Femenino',
  other: 'Otro',
};

export const SEX_OPTIONS = (Object.keys(SEX_LABELS) as PatientSex[]).map((value) => ({
  value,
  label: SEX_LABELS[value],
}));

export const BLOOD_TYPES: BloodType[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

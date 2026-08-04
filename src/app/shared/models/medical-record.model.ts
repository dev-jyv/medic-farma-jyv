export type MedicalRecordType =
  | 'consultation'
  | 'followUp'
  | 'labResult'
  | 'imaging'
  | 'prescription'
  | 'note';

export interface Vitals {
  heightCm?: number;
  weightKg?: number;
  temperatureC?: number;
  systolic?: number;
  diastolic?: number;
  heartRate?: number;
  respiratoryRate?: number;
  oxygenSaturation?: number;
  /** Calculado por el backend a partir de peso y talla. */
  bmi?: number;
}

export interface MedicalRecordAttachment {
  id: string;
  storagePath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string;
  uploadedAt: Date;
}

export interface MedicalRecord {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  appointmentId?: string;
  type: MedicalRecordType;
  visitedAt: Date;
  chiefComplaint?: string;
  vitals?: Vitals;
  diagnosis?: string;
  treatment?: string;
  notes?: string;
  attachments: MedicalRecordAttachment[];
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MedicalRecordPayload {
  patientId: string;
  type: MedicalRecordType;
  visitedAt?: string | null;
  appointmentId?: string | null;
  chiefComplaint?: string | null;
  vitals?: Vitals | null;
  diagnosis?: string | null;
  treatment?: string | null;
  notes?: string | null;
}

export interface AttachmentDownload {
  fileName: string;
  mimeType: string;
  fileUrl: string;
}

export const RECORD_TYPE_LABELS: Record<MedicalRecordType, string> = {
  consultation: 'Consulta',
  followUp: 'Seguimiento',
  labResult: 'Laboratorio',
  imaging: 'Imagenología',
  prescription: 'Receta',
  note: 'Nota',
};

export const RECORD_TYPE_OPTIONS = (
  Object.keys(RECORD_TYPE_LABELS) as MedicalRecordType[]
).map((value) => ({ value, label: RECORD_TYPE_LABELS[value] }));

/** Tipos de archivo que acepta el backend (`ALLOWED_UPLOAD_MIME_TYPES`). */
export const ACCEPTED_ATTACHMENT_TYPES = 'application/pdf,image/jpeg,image/png,image/webp';

/** Tope del interceptor de subida del backend. */
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

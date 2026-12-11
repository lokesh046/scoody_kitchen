import apiClient from './client';

// Mirrors frontend/src/api/doctor.ts and the doctor-facing parts of
// frontend/src/api/consultations.ts exactly — same backend, same
// endpoints, already fully built and used by web's DoctorDashboard.tsx.
// No backend changes needed for a mobile doctor panel.

export type DayOfWeek = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';

export interface DoctorResponse {
  id: number;
  user_id: number;
  clinic_id: number | null;
  specialization: string;
  qualification: string;
  experience_years: number;
  consultation_fee: string;
  license_number: string;
  bio: string | null;
  profile_image_url: string | null;
  is_available: boolean;
  is_verified: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DoctorUpdateSelf {
  qualification?: string;
  experience_years?: number;
  consultation_fee?: string;
  bio?: string | null;
  profile_image_url?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  is_available?: boolean;
}

export interface DoctorAvailabilityResponse {
  id: number;
  doctor_id: number;
  day_of_week: DayOfWeek;
  start_time: string;
  end_time: string;
  is_available: boolean;
  created_at: string;
  updated_at: string;
}

export interface DoctorAvailabilityCreate {
  day_of_week: DayOfWeek;
  start_time: string;
  end_time: string;
  is_available?: boolean;
}

export interface DoctorAvailabilityUpdate {
  day_of_week?: DayOfWeek;
  start_time?: string;
  end_time?: string;
  is_available?: boolean;
}

export interface UserResponse {
  id: number;
  email: string;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
}

export interface PetMinimalResponse {
  id: number;
  name: string;
  species: string;
  breed: string | null;
}

export interface ConsultationResponse {
  id: number;
  customer_id: number;
  pet_id: number;
  doctor_id: number;
  scheduled_at: string;
  duration_minutes: number;
  status: 'PENDING' | 'APPROVED' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
  reason: string;
  customer_notes: string | null;
  doctor_notes: string | null;
  meeting_room_id: string | null;
  started_at?: string | null;
  ended_at?: string | null;
  can_join?: boolean;
  time_until_start_seconds?: number | null;
  time_remaining_seconds?: number | null;
  is_expired?: boolean;
  created_at: string;
  updated_at: string;
  pet?: PetMinimalResponse | null;
  customer?: UserResponse | null;
}

export interface HealthRecord {
  id: number;
  pet_id: number;
  doctor_id: number | null;
  consultation_id?: number | null;
  record_type: 'vaccination' | 'checkup' | 'surgery' | 'lab_result' | 'prescription' | 'other' | 'general' | 'symptom' | 'diagnosis';
  title?: string;
  symptoms?: string | null;
  clinical_findings?: string | null;
  diagnosis?: string | null;
  treatment?: string | null;
  medications?: string | null;
  description?: string;
  notes?: string | null;
  follow_up_date?: string | null;
  created_at: string;
}

export interface PetHealthHistoryResponse {
  pet_id: number;
  records: HealthRecord[];
}

export interface CreateHealthRecordPayload {
  record_type: string;
  description: string;
  notes?: string;
  follow_up_date?: string;
}

export const getDoctorProfile = async (): Promise<DoctorResponse> => {
  const response = await apiClient.get<DoctorResponse>('/doctor/me');
  return response.data;
};

export const updateDoctorProfile = async (data: DoctorUpdateSelf): Promise<DoctorResponse> => {
  const response = await apiClient.patch<DoctorResponse>('/doctor/me', data);
  return response.data;
};

export const getDoctorAvailabilities = async (): Promise<DoctorAvailabilityResponse[]> => {
  const response = await apiClient.get<DoctorAvailabilityResponse[]>('/doctor/me/availability');
  return response.data;
};

export const createDoctorAvailability = async (
  data: DoctorAvailabilityCreate
): Promise<DoctorAvailabilityResponse> => {
  const response = await apiClient.post<DoctorAvailabilityResponse>('/doctor/me/availability', data);
  return response.data;
};

export const updateDoctorAvailabilitySlot = async (
  id: number,
  data: DoctorAvailabilityUpdate
): Promise<DoctorAvailabilityResponse> => {
  const response = await apiClient.patch<DoctorAvailabilityResponse>(`/doctor/me/availability/${id}`, data);
  return response.data;
};

export const deleteDoctorAvailability = async (id: number): Promise<{ message: string }> => {
  const response = await apiClient.delete<{ message: string }>(`/doctor/me/availability/${id}`);
  return response.data;
};

export const getDoctorConsultations = async (): Promise<ConsultationResponse[]> => {
  const response = await apiClient.get<{ items: ConsultationResponse[] }>('/doctor/consultations');
  return response.data.items;
};

export interface DoctorConsultationJoinResponse {
  meeting_room_id: string;
  room_name: string;
  agora_app_id: string;
  agora_token: string;
  channel_name: string;
  uid: number;
  is_moderator: boolean;
  role: string;
  expires_at?: string | null;
}

export const joinDoctorConsultation = async (id: number): Promise<DoctorConsultationJoinResponse> => {
  const response = await apiClient.post<DoctorConsultationJoinResponse>(`/doctor/consultations/${id}/join`);
  return response.data;
};

export const getDoctorConsultationById = async (id: number): Promise<ConsultationResponse> => {
  const response = await apiClient.get<ConsultationResponse>(`/doctor/consultations/${id}`);
  return response.data;
};

export const updateConsultationStatus = async (id: number, status: string): Promise<ConsultationResponse> => {
  const response = await apiClient.patch<ConsultationResponse>(`/doctor/consultations/${id}/status`, { status });
  return response.data;
};

export const getPetHealthRecords = async (petId: number): Promise<PetHealthHistoryResponse> => {
  const response = await apiClient.get<PetHealthHistoryResponse>(`/doctor/pets/${petId}/health-records`);
  return response.data;
};

export const createHealthRecord = async (
  petId: number,
  data: CreateHealthRecordPayload
): Promise<HealthRecord> => {
  const response = await apiClient.post<HealthRecord>(`/doctor/pets/${petId}/health-records`, data);
  return response.data;
};

export type DoctorEarningStatus = 'pending' | 'paid' | 'no_show';

export interface DoctorEarningResponse {
  id: number;
  consultation_id: number;
  doctor_id: number;
  amount: string;
  status: DoctorEarningStatus;
  paid_at: string | null;
  paid_by_admin_id: number | null;
  created_at: string;
  consultation_scheduled_at: string | null;
  pet_name: string | null;
  customer_name: string | null;
  attendance_note: string | null;
}

export interface PaginatedDoctorEarnings {
  items: DoctorEarningResponse[];
  page: number;
  limit: number;
  total_items: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}

export interface MyEarningsSummary {
  pending_count: number;
  pending_amount: string;
  paid_count: number;
  paid_amount: string;
  total_amount: string;
}

export const getMyEarningsSummary = async (): Promise<MyEarningsSummary> => {
  const response = await apiClient.get<MyEarningsSummary>('/doctor/me/earnings/summary');
  return response.data;
};

export const getMyEarnings = async (
  page = 1,
  limit = 20,
  statusFilter?: DoctorEarningStatus
): Promise<PaginatedDoctorEarnings> => {
  const response = await apiClient.get<PaginatedDoctorEarnings>('/doctor/me/earnings', {
    params: { page, limit, status_filter: statusFilter },
  });
  return response.data;
};

export interface DoctorApplicationResponse {
  id: number;
  status: string;
  license_number: string;
  aadhaar_card_url: string | null;
  pan_card_url: string | null;
  medical_certificate_url: string | null;
  created_at: string;
  updated_at: string;
}

export const getMyApplicationStatus = async (): Promise<DoctorApplicationResponse | null> => {
  const response = await apiClient.get<DoctorApplicationResponse | null>('/doctor-applications/status');
  return response.data;
};

export interface ConsultationDocumentResponse {
  id: number;
  consultation_id: number;
  uploaded_by_user_id: number;
  uploader_role: 'customer' | 'doctor' | 'admin';
  file_url: string;
  file_type: 'pdf' | 'image';
  original_filename: string;
  created_at: string;
}

export interface PickedDocument {
  uri: string;
  name: string;
  type: string;
}

// Uploads take longer than the app's default short timeout, same reasoning as photo uploads elsewhere.
const DOCUMENT_UPLOAD = { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60000 };
const asDocumentFile = (doc: PickedDocument) => ({ uri: doc.uri, name: doc.name, type: doc.type }) as unknown as Blob;

export const uploadDoctorConsultationDocument = async (
  consultationId: number,
  doc: PickedDocument
): Promise<ConsultationDocumentResponse> => {
  const form = new FormData();
  form.append('file', asDocumentFile(doc));
  const response = await apiClient.post(
    `/doctor/consultations/${consultationId}/documents`,
    form,
    DOCUMENT_UPLOAD
  );
  return response.data;
};

export const fetchDoctorConsultationDocuments = async (
  consultationId: number
): Promise<ConsultationDocumentResponse[]> => {
  const response = await apiClient.get(`/doctor/consultations/${consultationId}/documents`);
  return response.data;
};

export interface ConsultationChatMessageResponse {
  id: number;
  consultation_id: number;
  sender_user_id: number;
  sender_role: 'customer' | 'doctor' | 'admin';
  message: string;
  created_at: string;
}

export const sendDoctorConsultationChatMessage = async (
  consultationId: number,
  message: string
): Promise<ConsultationChatMessageResponse> => {
  const response = await apiClient.post(`/doctor/consultations/${consultationId}/chat`, { message });
  return response.data;
};

export const fetchDoctorConsultationChatMessages = async (
  consultationId: number
): Promise<ConsultationChatMessageResponse[]> => {
  const response = await apiClient.get(`/doctor/consultations/${consultationId}/chat`);
  return response.data;
};

export interface PetDocumentResponse {
  id: number;
  pet_id: number;
  uploaded_by_user_id: number;
  file_url: string;
  file_type: 'pdf' | 'image';
  original_filename: string;
  created_at: string;
}

export const fetchDoctorPetDocuments = async (petId: number): Promise<PetDocumentResponse[]> => {
  const response = await apiClient.get(`/doctor/pets/${petId}/documents`);
  return response.data;
};

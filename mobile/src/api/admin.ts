import apiClient from './client';
import { DayOfWeek, DoctorAvailabilityResponse, ConsultationResponse } from './doctor';
import { DoctorEarningResponse, DoctorEarningStatus, PaginatedDoctorEarnings } from './doctor';

// Mirrors the doctor-related slice of frontend/src/api/admin.ts — same backend,
// same endpoints, already used by web's AdminDoctorsPage.tsx. This is the first
// admin-facing surface in the mobile app; scoped to "Doctors" only for now
// (list, bookings, timing, earnings) — not the full admin console.

export interface AdminDoctorResponse {
  id: number;
  user_id: number;
  first_name?: string;
  last_name?: string;
  specialization: string;
  qualification?: string;
  experience_years?: number | null;
  consultation_fee?: string;
  license_number: string;
  bio?: string | null;
  profile_image_url?: string | null;
  is_available?: boolean;
  clinic_id: number;
  is_verified: boolean;
  is_active: boolean;
}

export interface PaginatedAdminDoctors {
  items: AdminDoctorResponse[];
  page: number;
  limit: number;
  total_items: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}

export interface PaginatedAdminConsultations {
  items: ConsultationResponse[];
  page: number;
  limit: number;
  total_items: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}

export const fetchAdminDoctors = async (page = 1, limit = 100): Promise<PaginatedAdminDoctors> => {
  const response = await apiClient.get<PaginatedAdminDoctors>('/admin/doctors', {
    params: { page, limit },
  });
  return response.data;
};

export const getAdminDoctor = async (doctorId: number): Promise<AdminDoctorResponse> => {
  const response = await apiClient.get<AdminDoctorResponse>(`/admin/doctors/${doctorId}`);
  return response.data;
};

export const fetchAdminConsultationsForDoctor = async (
  doctorId: number,
  page = 1,
  limit = 20
): Promise<PaginatedAdminConsultations> => {
  const response = await apiClient.get<PaginatedAdminConsultations>('/admin/consultations', {
    params: { page, limit, doctor_id: doctorId },
  });
  return response.data;
};

export const getAdminDoctorAvailability = async (doctorId: number): Promise<DoctorAvailabilityResponse[]> => {
  const response = await apiClient.get<DoctorAvailabilityResponse[]>(`/admin/doctors/${doctorId}/availability`);
  return response.data;
};

export const fetchAdminDoctorEarnings = async (
  doctorId: number,
  page = 1,
  limit = 50,
  statusFilter?: DoctorEarningStatus
): Promise<PaginatedDoctorEarnings> => {
  const response = await apiClient.get<PaginatedDoctorEarnings>('/admin/doctor-earnings', {
    params: { page, limit, doctor_id: doctorId, status_filter: statusFilter },
  });
  return response.data;
};

export const markAdminDoctorEarningsPaid = async (earningIds: number[]): Promise<DoctorEarningResponse[]> => {
  const response = await apiClient.post<DoctorEarningResponse[]>('/admin/doctor-earnings/mark-paid', {
    earning_ids: earningIds,
  });
  return response.data;
};

export type { DayOfWeek };

import { apiClient } from './client';

export interface PetCreate {
  name: string;
  species: string;
  breed?: string | null;
  gender?: string | null;
  date_of_birth?: string | null; // ISO Date YYYY-MM-DD
  weight?: number | null;
  profile_image_url?: string | null;
  microchip_number?: string | null; // digits only, 9-30; null clears it
  category?: string | null; // dogs only: Working, Hound, Sporting, Companion
}

export interface PetResponse {
  id: number;
  user_id: number;
  name: string;
  species: string;
  breed: string | null;
  gender: string | null;
  date_of_birth: string | null;
  weight: number | null;
  profile_image_url: string | null;
  microchip_number: string | null;
  category?: string | null;
  created_at: string;
}

export const fetchMyPets = async (): Promise<PetResponse[]> => {
  const response = await apiClient.get<PetResponse[]>('/pets');
  return response.data;
};

export const createPet = async (petData: PetCreate): Promise<PetResponse> => {
  const response = await apiClient.post<PetResponse>('/pets', petData);
  return response.data;
};

export const deletePet = async (petId: number): Promise<void> => {
  await apiClient.delete(`/pets/${petId}`);
};

export interface HealthRecordResponse {
  id: number;
  pet_id: number;
  doctor_id: number | null;
  consultation_id: number | null;
  record_type: 'general' | 'symptom' | 'diagnosis';
  title: string;
  symptoms: string | null;
  clinical_findings: string | null;
  diagnosis: string | null;
  treatment: string | null;
  medications: string | null;
  follow_up_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  doctor?: {
    id: number;
    specialization: string;
  } | null;
}

export interface PetHealthHistoryResponse {
  pet_id: number;
  records: HealthRecordResponse[];
}

export const fetchPetById = async (petId: number): Promise<PetResponse> => {
  const response = await apiClient.get<PetResponse>(`/pets/${petId}`);
  return response.data;
};

export const updatePet = async (petId: number, petData: Partial<PetCreate>): Promise<PetResponse> => {
  const response = await apiClient.patch<PetResponse>(`/pets/${petId}`, petData);
  return response.data;
};

export const fetchPetHealthRecords = async (petId: number, recordType?: string): Promise<PetHealthHistoryResponse> => {
  const response = await apiClient.get<PetHealthHistoryResponse>(`/pets/${petId}/health-records`, {
    params: { record_type: recordType || undefined }
  });
  return response.data;
};

export const fetchPetHealthRecordDetail = async (petId: number, recordId: number): Promise<HealthRecordResponse> => {
  const response = await apiClient.get<HealthRecordResponse>(`/pets/${petId}/health-records/${recordId}`);
  return response.data;
};

export interface HealthRecordCreate {
  pet_id: number;
  consultation_id?: number | null;
  record_type?: string;
  title: string;
  symptoms?: string | null;
  clinical_findings?: string | null;
  diagnosis?: string | null;
  treatment?: string | null;
  medications?: string | null;
  follow_up_date?: string | null;
  notes?: string | null;
}

export const createHealthRecord = async (petId: number, data: HealthRecordCreate): Promise<HealthRecordResponse> => {
  const response = await apiClient.post<HealthRecordResponse>(`/doctor/pets/${petId}/health-records`, data);
  return response.data;
};

export const updateHealthRecord = async (recordId: number, data: Partial<HealthRecordCreate>): Promise<HealthRecordResponse> => {
  const response = await apiClient.patch<HealthRecordResponse>(`/doctor/health-records/${recordId}`, data);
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

export const fetchPetDocuments = async (petId: number): Promise<PetDocumentResponse[]> => {
  const response = await apiClient.get<PetDocumentResponse[]>(`/pets/${petId}/documents`);
  return response.data;
};

export const uploadPetDocument = async (petId: number, file: File): Promise<PetDocumentResponse> => {
  const form = new FormData();
  form.append('file', file);
  const response = await apiClient.post<PetDocumentResponse>(`/pets/${petId}/documents`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

export const deletePetDocument = async (petId: number, documentId: number): Promise<void> => {
  await apiClient.delete(`/pets/${petId}/documents/${documentId}`);
};

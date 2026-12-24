import { apiClient } from './client';

export interface InsurancePetInput {
  name: string;
  pet_type: string; // Dog | Cat
  breed_details: string;
  breed_category: string; // Small | Medium | Large
  dob: string;
  age: string;
  gender: string; // Male | Female
  body_colour: string;
  pet_value: number;
  has_rfid: boolean;
  rfid_number?: string | null;
  commercial_use: boolean;
  unique_identification_mark?: string | null;
  front_image_with_owner_url: string;
  back_image_url: string;
  left_image_url: string;
  right_image_url: string;
}

export interface InsuranceApplicationCreate {
  email: string;
  pets: InsurancePetInput[];
}

export interface InsuranceApplicationResponse {
  id: number;
  user_id: number;
  email: string;
  pet_count: number;
  pets_data: string;
  status: string;
  created_at: string;
  updated_at: string;
}

/**
 * Upload a pet photo (front-with-owner, back, left, right) to get its secure URL.
 */
export const uploadInsuranceDocument = async (file: File): Promise<string> => {
  const formData = new FormData();
  formData.append('file', file);

  const response = await apiClient.post<{ url: string }>('/insurance-applications/upload-document', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data.url;
};

/**
 * Submit a pet insurance application covering one or more pets.
 */
export const submitInsuranceApplication = async (
  data: InsuranceApplicationCreate
): Promise<InsuranceApplicationResponse> => {
  const response = await apiClient.post<InsuranceApplicationResponse>('/insurance-applications', data);
  return response.data;
};

/**
 * Fetch the logged-in user's own insurance applications, newest first.
 */
export const fetchMyInsuranceApplications = async (): Promise<InsuranceApplicationResponse[]> => {
  const response = await apiClient.get<InsuranceApplicationResponse[]>('/insurance-applications/mine');
  return response.data;
};

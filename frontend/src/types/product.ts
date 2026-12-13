export interface CategoryResponse {
  id: number;
  name: string;
  description?: string;
}

export interface ProductImageResponse {
  id: number;
  product_id: number;
  image_url: string;
  display_order: number;
}

export interface ProductResponse {
  id: number;
  category_id: number;
  name: string;
  description: string | null;
  sku: string;
  price: string; // Decimal is returned as string from FastAPI
  image_url: string | null;
  is_active: boolean;
  in_slider: boolean;
  created_at: string;
  updated_at: string;
  category?: CategoryResponse;
  available_stock?: number;
  is_in_stock?: boolean;
  inventory_id?: number;
  reserved_stock?: number;
  low_stock_threshold?: number;
  images?: ProductImageResponse[];
  weight_options?: { weight: string; price: number | string; compare_at_price?: number | string; stock?: number; reserved?: number }[];
  ingredients?: { name: string; percentage: number }[];
  visible_info_sections?: string[] | null;
  custom_info_sections?: { title: string; content: string }[];
  average_rating?: number;
  review_count?: number;
}

export interface Ingredient {
  name: string;
  percentage: number;
}

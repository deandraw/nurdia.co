export type LocationId = "bandung_kota" | "majalaya";

export type LocationFilter = "all" | LocationId;

export interface LocationInfo {
  id: LocationId;
  name: string;
  shortName: string;
  address: string;
}

export const LOCATIONS: Record<LocationId, LocationInfo> = {
  bandung_kota: {
    id: "bandung_kota",
    name: "Bandung Kota",
    shortName: "Bandung",
    address: "Jl. Buah Batu No. 114, Bandung",
  },
  majalaya: {
    id: "majalaya",
    name: "Majalaya",
    shortName: "Majalaya",
    address: "Jl. Laswi No. 42, Majalaya, Kab. Bandung",
  },
};

export type AccountId = "nabila" | "dindin_fam";

export interface AccountProfile {
  id: AccountId;
  name: string;
  roleLabel: string;
  description: string;
  operationalLocation?: LocationId;
}

export type ProductCategory =
  | "Kosmetik"
  | "Skincare"
  | "Parfum"
  | "Fashion"
  | "Aksesoris"
  | "Lainnya";

export const DEFAULT_CATEGORIES: ProductCategory[] = [
  "Kosmetik",
  "Skincare",
  "Parfum",
  "Fashion",
  "Aksesoris",
  "Lainnya",
];

export type ProductStatus = "aktif" | "nonaktif";

export interface StockLevel {
  physical: number;
  reserved: number;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  variant: string;
  category: ProductCategory;
  costPrice: number;
  sellingPrice: number;
  lowStockThreshold: number;
  status: ProductStatus;
  description: string;
  imageUrl: string | null;
  thumbnailColor: string;
  stock: Record<LocationId, StockLevel>;
  updatedAt: string;
}

export type OrderSource =
  | "WhatsApp"
  | "Instagram"
  | "Facebook"
  | "Langsung"
  | "Lainnya";

export const ORDER_SOURCES: OrderSource[] = [
  "WhatsApp",
  "Instagram",
  "Facebook",
  "Langsung",
  "Lainnya",
];

export type OrderStatus =
  | "pending"
  | "processing"
  | "ready_for_pickup"
  | "completed"
  | "cancelled";

export interface OrderItem {
  productId: string;
  productName: string;
  variant: string;
  sku: string;
  imageUrl: string | null;
  quantity: number;
  unitPrice: number;
}

export interface Order {
  id: string;
  orderCode: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  source: OrderSource;
  pickupLocation: LocationId;
  status: OrderStatus;
  items: OrderItem[];
  totalAmount: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
  notes?: string;
  createdAt: string;
}

export type TransferStatus = "pending" | "in_transit" | "received";

export interface TransferItem {
  productId: string;
  productName: string;
  variant: string;
  sku: string;
  imageUrl: string | null;
  quantity: number;
}

export interface StockTransfer {
  id: string;
  transferCode: string;
  sourceLocation: LocationId;
  destinationLocation: LocationId;
  status: TransferStatus;
  items: TransferItem[];
  notes?: string;
  createdBy: string;
  createdAt: string;
  receivedAt?: string;
}

export type MovementType =
  | "stock_in"
  | "stock_out"
  | "adjustment"
  | "order_reserved"
  | "reservation_cancelled"
  | "order_picked_up"
  | "transfer_out"
  | "transfer_in";

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  variant: string;
  sku: string;
  imageUrl: string | null;
  location: LocationId;
  movementType: MovementType;
  quantityDelta: number;
  user: string;
  date: string;
  notes: string;
}

export interface BusinessSettings {
  appName: string;
  tagline: string;
  ownerName: string;
  whatsappAdmin: string;
  defaultLowStockThreshold: number;
}

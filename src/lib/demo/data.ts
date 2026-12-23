/**
 * SYNTHETIC DEMO DATA (STRICTLY ISOLATED & READ-ONLY)
 * ---------------------------------------------------------------------------
 * Contains ONLY fictional demonstration records for portfolio visitors.
 * - No real customer names, phone numbers, addresses, or credentials.
 * - No purchase_price / costPrice fields.
 * - Never imported by production Supabase workflows or RPCs.
 * - All stock reservations, order totals, transfers, and report summaries are
 *   mathematically consistent with each other.
 */

import type {
  LocationId,
  MovementType,
  OrderSource,
  OrderStatus,
  ProductCategory,
  TransferStatus,
} from "@/lib/types";

export interface DemoCustomer {
  id: string;
  name: string;
  preferredLocation: LocationId;
  notes: string;
}

export interface DemoProduct {
  id: string;
  sku: string;
  name: string;
  variant: string;
  category: ProductCategory;
  sellingPrice: number;
  lowStockThreshold: number;
  description: string;
  imageUrl: string;
  stock: Record<LocationId, { physical: number; reserved: number }>;
}

export interface DemoOrderItem {
  productId: string;
  productName: string;
  variant: string;
  sku: string;
  imageUrl: string;
  quantity: number;
  unitPrice: number;
}

export interface DemoOrder {
  id: string;
  orderCode: string;
  customerId: string;
  customerAlias: string;
  source: OrderSource;
  pickupLocation: LocationId;
  status: OrderStatus;
  items: DemoOrderItem[];
  totalAmount: number;
  createdAt: string;
}

export interface DemoTransferItem {
  productId: string;
  productName: string;
  variant: string;
  sku: string;
  quantity: number;
}

export interface DemoTransfer {
  id: string;
  transferCode: string;
  sourceLocation: LocationId;
  destinationLocation: LocationId;
  status: TransferStatus;
  items: DemoTransferItem[];
  createdAt: string;
  notes: string;
}

export interface DemoMovement {
  id: string;
  productName: string;
  variant: string;
  sku: string;
  imageUrl: string;
  location: LocationId;
  movementType: MovementType;
  quantityDelta: number;
  actorLabel: string;
  date: string;
  notes: string;
}

export const DEMO_CUSTOMERS: DemoCustomer[] = [
  {
    id: "demo-cust-1",
    name: "Rina Sari (Simulasi)",
    preferredLocation: "majalaya",
    notes: "Pelanggan fiktif untuk demonstrasi.",
  },
  {
    id: "demo-cust-2",
    name: "Nadia Putri (Simulasi)",
    preferredLocation: "bandung_kota",
    notes: "Pelanggan fiktif untuk demonstrasi.",
  },
  {
    id: "demo-cust-3",
    name: "Dewi Lestari (Simulasi)",
    preferredLocation: "majalaya",
    notes: "Pelanggan fiktif untuk demonstrasi.",
  },
  {
    id: "demo-cust-4",
    name: "Ayu Kartika (Simulasi)",
    preferredLocation: "bandung_kota",
    notes: "Pelanggan fiktif untuk demonstrasi.",
  },
  {
    id: "demo-cust-5",
    name: "Sinta Permata (Simulasi)",
    preferredLocation: "bandung_kota",
    notes: "Pelanggan fiktif untuk demonstrasi.",
  },
];

// Reserved quantities match active orders (pending, processing, ready_for_pickup) per location:
// - demo-prod-1 majalaya: 2 (DEMO-ORD-101)
// - demo-prod-2 bandung_kota: 2 (DEMO-ORD-105)
// - demo-prod-3 bandung_kota: 1 (DEMO-ORD-102)
// - demo-prod-4 majalaya: 3 (DEMO-ORD-103)
export const DEMO_PRODUCTS: DemoProduct[] = [
  {
    id: "demo-prod-1",
    sku: "DM-SKN-01",
    name: "Botanical Barrier Serum",
    variant: "30ml",
    category: "Skincare",
    sellingPrice: 129000,
    lowStockThreshold: 6,
    description: "Produk contoh kategori skincare untuk simulasi tampilan katalog.",
    imageUrl: "/products/serum.svg",
    stock: {
      bandung_kota: { physical: 20, reserved: 0 },
      majalaya: { physical: 12, reserved: 2 },
    },
  },
  {
    id: "demo-prod-2",
    sku: "DM-COS-02",
    name: "Soft Velvet Lip Tint",
    variant: "Terracotta",
    category: "Kosmetik",
    sellingPrice: 75000,
    lowStockThreshold: 8,
    description: "Produk contoh kategori kosmetik untuk simulasi stok multi-lokasi.",
    imageUrl: "/products/lipcream.svg",
    stock: {
      bandung_kota: { physical: 15, reserved: 2 },
      majalaya: { physical: 5, reserved: 0 },
    },
  },
  {
    id: "demo-prod-3",
    sku: "DM-PRF-03",
    name: "Morning Linen Mist",
    variant: "50ml",
    category: "Parfum",
    sellingPrice: 175000,
    lowStockThreshold: 5,
    description: "Produk contoh kategori parfum dengan stok terbatas.",
    imageUrl: "/products/perfume.svg",
    stock: {
      bandung_kota: { physical: 9, reserved: 1 },
      majalaya: { physical: 4, reserved: 0 },
    },
  },
  {
    id: "demo-prod-4",
    sku: "DM-FSH-04",
    name: "Airflow Everyday Shawl",
    variant: "Sage",
    category: "Fashion",
    sellingPrice: 62000,
    lowStockThreshold: 8,
    description: "Produk contoh kategori fashion untuk simulasi pesanan.",
    imageUrl: "/products/pashmina.svg",
    stock: {
      bandung_kota: { physical: 25, reserved: 0 },
      majalaya: { physical: 18, reserved: 3 },
    },
  },
  {
    id: "demo-prod-5",
    sku: "DM-ACC-05",
    name: "Pearl Resin Hair Clip",
    variant: "Ivory",
    category: "Aksesoris",
    sellingPrice: 29000,
    lowStockThreshold: 10,
    description: "Produk contoh kategori aksesoris.",
    imageUrl: "/products/hairclaw.svg",
    stock: {
      bandung_kota: { physical: 8, reserved: 0 },
      majalaya: { physical: 14, reserved: 0 },
    },
  },
  {
    id: "demo-prod-6",
    sku: "DM-SKN-06",
    name: "Daily UV Shield SPF 50",
    variant: "50ml",
    category: "Skincare",
    sellingPrice: 112000,
    lowStockThreshold: 6,
    description: "Produk contoh tabir surya harian.",
    imageUrl: "/products/sunscreen.svg",
    stock: {
      bandung_kota: { physical: 6, reserved: 0 },
      majalaya: { physical: 10, reserved: 0 },
    },
  },
];

export const DEMO_ORDERS: DemoOrder[] = [
  {
    id: "demo-ord-1",
    orderCode: "DEMO-ORD-101",
    customerId: "demo-cust-1",
    customerAlias: "Rina Sari (Simulasi)",
    source: "WhatsApp",
    pickupLocation: "majalaya",
    status: "ready_for_pickup",
    items: [
      {
        productId: "demo-prod-1",
        productName: "Botanical Barrier Serum",
        variant: "30ml",
        sku: "DM-SKN-01",
        imageUrl: "/products/serum.svg",
        quantity: 2,
        unitPrice: 129000,
      },
    ],
    totalAmount: 258000,
    createdAt: "2026-12-22T09:00:00+07:00",
  },
  {
    id: "demo-ord-2",
    orderCode: "DEMO-ORD-102",
    customerId: "demo-cust-2",
    customerAlias: "Nadia Putri (Simulasi)",
    source: "Instagram",
    pickupLocation: "bandung_kota",
    status: "ready_for_pickup",
    items: [
      {
        productId: "demo-prod-3",
        productName: "Morning Linen Mist",
        variant: "50ml",
        sku: "DM-PRF-03",
        imageUrl: "/products/perfume.svg",
        quantity: 1,
        unitPrice: 175000,
      },
    ],
    totalAmount: 175000,
    createdAt: "2026-12-22T10:15:00+07:00",
  },
  {
    id: "demo-ord-3",
    orderCode: "DEMO-ORD-103",
    customerId: "demo-cust-3",
    customerAlias: "Dewi Lestari (Simulasi)",
    source: "Facebook",
    pickupLocation: "majalaya",
    status: "processing",
    items: [
      {
        productId: "demo-prod-4",
        productName: "Airflow Everyday Shawl",
        variant: "Sage",
        sku: "DM-FSH-04",
        imageUrl: "/products/pashmina.svg",
        quantity: 3,
        unitPrice: 62000,
      },
    ],
    totalAmount: 186000,
    createdAt: "2026-12-22T11:30:00+07:00",
  },
  {
    id: "demo-ord-4",
    orderCode: "DEMO-ORD-104",
    customerId: "demo-cust-4",
    customerAlias: "Ayu Kartika (Simulasi)",
    source: "Langsung",
    pickupLocation: "bandung_kota",
    status: "completed",
    items: [
      {
        productId: "demo-prod-6",
        productName: "Daily UV Shield SPF 50",
        variant: "50ml",
        sku: "DM-SKN-06",
        imageUrl: "/products/sunscreen.svg",
        quantity: 2,
        unitPrice: 112000,
      },
    ],
    totalAmount: 224000,
    createdAt: "2026-12-21T15:00:00+07:00",
  },
  {
    id: "demo-ord-5",
    orderCode: "DEMO-ORD-105",
    customerId: "demo-cust-5",
    customerAlias: "Sinta Permata (Simulasi)",
    source: "WhatsApp",
    pickupLocation: "bandung_kota",
    status: "pending",
    items: [
      {
        productId: "demo-prod-2",
        productName: "Soft Velvet Lip Tint",
        variant: "Terracotta",
        sku: "DM-COS-02",
        imageUrl: "/products/lipcream.svg",
        quantity: 2,
        unitPrice: 75000,
      },
    ],
    totalAmount: 150000,
    createdAt: "2026-12-22T13:45:00+07:00",
  },
];

export const DEMO_TRANSFERS: DemoTransfer[] = [
  {
    id: "demo-trf-1",
    transferCode: "DEMO-TRF-01",
    sourceLocation: "bandung_kota",
    destinationLocation: "majalaya",
    status: "in_transit",
    items: [
      {
        productId: "demo-prod-2",
        productName: "Soft Velvet Lip Tint",
        variant: "Terracotta",
        sku: "DM-COS-02",
        quantity: 4,
      },
    ],
    createdAt: "2026-12-22T08:30:00+07:00",
    notes: "Pengisian ulang stok kosmetik untuk cabang Majalaya (simulasi).",
  },
  {
    id: "demo-trf-2",
    transferCode: "DEMO-TRF-02",
    sourceLocation: "majalaya",
    destinationLocation: "bandung_kota",
    status: "received",
    items: [
      {
        productId: "demo-prod-5",
        productName: "Pearl Resin Hair Clip",
        variant: "Ivory",
        sku: "DM-ACC-05",
        quantity: 5,
      },
    ],
    createdAt: "2026-12-21T11:00:00+07:00",
    notes: "Transfer aksesoris selesai diterima di Bandung Kota (simulasi).",
  },
];

export const DEMO_MOVEMENTS: DemoMovement[] = [
  {
    id: "demo-mov-1",
    productName: "Botanical Barrier Serum",
    variant: "30ml",
    sku: "DM-SKN-01",
    imageUrl: "/products/serum.svg",
    location: "majalaya",
    movementType: "order_reserved",
    quantityDelta: 2,
    actorLabel: "Simulasi Sistem",
    date: "2026-12-22T09:00:00+07:00",
    notes: "Reservasi simulasi untuk DEMO-ORD-101",
  },
  {
    id: "demo-mov-2",
    productName: "Soft Velvet Lip Tint",
    variant: "Terracotta",
    sku: "DM-COS-02",
    imageUrl: "/products/lipcream.svg",
    location: "bandung_kota",
    movementType: "transfer_out",
    quantityDelta: -4,
    actorLabel: "Simulasi Sistem",
    date: "2026-12-22T08:30:00+07:00",
    notes: "Pengiriman transfer simulasi DEMO-TRF-01 ke Majalaya",
  },
  {
    id: "demo-mov-3",
    productName: "Daily UV Shield SPF 50",
    variant: "50ml",
    sku: "DM-SKN-06",
    imageUrl: "/products/sunscreen.svg",
    location: "bandung_kota",
    movementType: "order_picked_up",
    quantityDelta: -2,
    actorLabel: "Simulasi Sistem",
    date: "2026-12-21T15:00:00+07:00",
    notes: "Simulasi serah terima DEMO-ORD-104",
  },
  {
    id: "demo-mov-4",
    productName: "Pearl Resin Hair Clip",
    variant: "Ivory",
    sku: "DM-ACC-05",
    imageUrl: "/products/hairclaw.svg",
    location: "bandung_kota",
    movementType: "transfer_in",
    quantityDelta: 5,
    actorLabel: "Simulasi Sistem",
    date: "2026-12-21T11:00:00+07:00",
    notes: "Penerimaan transfer simulasi DEMO-TRF-02 dari Majalaya",
  },
];

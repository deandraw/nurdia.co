import { z } from "zod";

export const productSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(3, "SKU minimal 3 karakter")
    .max(32, "SKU maksimal 32 karakter"),
  name: z
    .string()
    .trim()
    .min(2, "Nama produk minimal 2 karakter")
    .max(100, "Nama produk terlalu panjang"),
  variant: z
    .string()
    .trim()
    .min(1, "Varian produk wajib diisi")
    .max(60, "Varian maksimal 60 karakter"),
  category: z.enum([
    "Kosmetik",
    "Skincare",
    "Parfum",
    "Fashion",
    "Aksesoris",
    "Lainnya",
  ]),
  costPrice: z.coerce.number().min(0, "Harga modal tidak boleh negatif"),
  sellingPrice: z.coerce.number().min(1, "Harga jual harus lebih dari 0"),
  lowStockThreshold: z.coerce
    .number()
    .int()
    .min(0, "Batas stok menipis tidak boleh negatif"),
  status: z.enum(["aktif", "nonaktif"]),
  description: z
    .string()
    .trim()
    .max(500, "Deskripsi maksimal 500 karakter")
    .optional()
    .default(""),
  imageUrl: z.string().nullable().optional().default(null),
  initialBandungStock: z.coerce.number().int().min(0).optional().default(0),
  initialMajalayaStock: z.coerce.number().int().min(0).optional().default(0),
});

export type ProductFormValues = z.infer<typeof productSchema>;

export const stockAdjustmentSchema = z.object({
  productId: z.string().min(1, "Pilih produk terlebih dahulu"),
  location: z.enum(["bandung_kota", "majalaya"]),
  mode: z.enum(["add", "remove", "set_physical"]),
  quantity: z.coerce.number().int().min(0, "Jumlah minimal 0"),
  notes: z.string().trim().min(2, "Mohon isi catatan perubahan stok"),
});

export type StockAdjustmentFormValues = z.infer<typeof stockAdjustmentSchema>;

export const orderSchema = z.object({
  customerId: z.string().min(1, "Pilih pelanggan"),
  source: z.enum(["WhatsApp", "Instagram", "Facebook", "Langsung", "Lainnya"]),
  pickupLocation: z.enum(["bandung_kota", "majalaya"]),
  productId: z.string().min(1, "Pilih produk"),
  quantity: z.coerce.number().int().min(1, "Jumlah minimal 1"),
  status: z.enum(["pending", "processing", "ready_for_pickup"]),
  notes: z.string().trim().max(300).optional().default(""),
});

export type OrderFormValues = z.infer<typeof orderSchema>;

export const customerSchema = z.object({
  name: z.string().trim().min(2, "Nama pelanggan wajib diisi"),
  phone: z.string().trim().min(8, "Nomor telepon tidak valid"),
  address: z.string().trim().min(4, "Alamat wajib diisi"),
  notes: z.string().trim().max(300).optional().default(""),
});

export type CustomerFormValues = z.infer<typeof customerSchema>;

export const transferSchema = z
  .object({
    sourceLocation: z.enum(["bandung_kota", "majalaya"]),
    destinationLocation: z.enum(["bandung_kota", "majalaya"]),
    productId: z.string().min(1, "Pilih produk"),
    quantity: z.coerce.number().int().min(1, "Jumlah minimal 1"),
    notes: z.string().trim().max(300).optional().default(""),
  })
  .refine((data) => data.sourceLocation !== data.destinationLocation, {
    message: "Lokasi asal dan tujuan harus berbeda",
    path: ["destinationLocation"],
  });

export type TransferFormValues = z.infer<typeof transferSchema>;

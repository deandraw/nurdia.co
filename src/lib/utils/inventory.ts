import { LocationFilter, LocationId, Product, StockLevel } from "@/lib/types";

export function getAvailableStock(level: StockLevel): number {
  return Math.max(0, level.physical - level.reserved);
}

export function getProductStockForFilter(
  product: Product,
  location: LocationFilter
): StockLevel {
  if (location === "all") {
    return {
      physical:
        product.stock.bandung_kota.physical + product.stock.majalaya.physical,
      reserved:
        product.stock.bandung_kota.reserved + product.stock.majalaya.reserved,
    };
  }
  return product.stock[location];
}

export function isLowStock(product: Product, location: LocationFilter): boolean {
  const level = getProductStockForFilter(product, location);
  const available = getAvailableStock(level);
  const threshold =
    location === "all"
      ? product.lowStockThreshold * 2
      : product.lowStockThreshold;
  return available <= threshold;
}

export function getOtherLocation(location: LocationId): LocationId {
  return location === "bandung_kota" ? "majalaya" : "bandung_kota";
}

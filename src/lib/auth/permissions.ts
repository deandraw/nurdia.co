import { AccountId, AccountProfile, LocationId } from "@/lib/types";

export const ACCOUNTS: Record<AccountId, AccountProfile> = {
  nabila: {
    id: "nabila",
    name: "Nabila",
    roleLabel: "Owner",
    description: "Akses penuh.",
  },
  dindin_fam: {
    id: "dindin_fam",
    name: "Dindin Fam",
    roleLabel: "Akses Operasional",
    description: "Akses terbatas untuk membantu operasional keluarga.",
    operationalLocation: "majalaya",
  },
};

export type AppAction =
  | "manage_products"
  | "upload_product_image"
  | "adjust_stock"
  | "manage_orders"
  | "confirm_pickup"
  | "manage_customers"
  | "manage_locations"
  | "create_transfer"
  | "receive_transfer"
  | "view_reports"
  | "manage_settings";

const OWNER_ONLY_ROUTES = [
  "/products",
  "/customers",
  "/locations",
  "/transfers",
  "/reports",
  "/settings",
];

const DINDIN_FAM_ALLOWED_ROUTES = [
  "/dashboard",
  "/orders",
  "/pickups",
  "/inventory",
  "/stock-history",
];

export function canAccessRoute(
  accountId: AccountId | null,
  pathname: string
): boolean {
  if (!accountId) return false;
  if (accountId === "nabila") return true;

  const isAllowed = DINDIN_FAM_ALLOWED_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
  if (isAllowed) return true;

  if (
    OWNER_ONLY_ROUTES.some(
      (route) => pathname === route || pathname.startsWith(`${route}/`)
    )
  ) {
    return false;
  }

  return false;
}

export function canPerformAction(
  accountId: AccountId | null,
  action: AppAction,
  context?: { destinationLocation?: LocationId }
): boolean {
  if (!accountId) return false;
  if (accountId === "nabila") return true;

  // Dindin Fam — Akses Operasional
  switch (action) {
    case "confirm_pickup":
      return true;
    case "receive_transfer": {
      const opLoc = ACCOUNTS.dindin_fam.operationalLocation;
      if (!context?.destinationLocation) return true;
      return context.destinationLocation === opLoc;
    }
    default:
      return false;
  }
}

export function getOperationalLocation(
  accountId: AccountId | null
): LocationId | null {
  if (!accountId) return null;
  return ACCOUNTS[accountId].operationalLocation || null;
}

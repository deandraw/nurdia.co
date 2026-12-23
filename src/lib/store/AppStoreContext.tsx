"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  MOCK_CUSTOMERS,
  MOCK_ORDERS,
  MOCK_PRODUCTS,
  MOCK_SETTINGS,
  MOCK_STOCK_MOVEMENTS,
  MOCK_TRANSFERS,
} from "@/lib/mock/data";
import { canPerformAction } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/client";
import { fetchResolvedProfile } from "@/lib/supabase/auth";
import {
  AccountId,
  AccountProfile,
  BusinessSettings,
  Customer,
  DEFAULT_CATEGORIES,
  LocationFilter,
  LocationId,
  Order,
  OrderStatus,
  Product,
  ProductCategory,
  StockMovement,
  StockTransfer,
} from "@/lib/types";
import {
  CustomerFormValues,
  OrderFormValues,
  ProductFormValues,
  StockAdjustmentFormValues,
  TransferFormValues,
} from "@/lib/validation/schemas";

interface ActionResult {
  ok: boolean;
  error?: string;
}

interface AppStoreContextValue {
  activeAccountId: AccountId | null;
  activeAccount: AccountProfile | null;
  authReady: boolean;
  authEmail: string | null;
  profileError: string | null;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;

  locationFilter: LocationFilter;
  setLocationFilter: (loc: LocationFilter) => void;

  products: Product[];
  customers: Customer[];
  orders: Order[];
  transfers: StockTransfer[];
  stockMovements: StockMovement[];
  categories: ProductCategory[];
  settings: BusinessSettings;

  addProduct: (values: ProductFormValues) => ActionResult;
  updateProduct: (id: string, values: ProductFormValues) => ActionResult;
  deleteProduct: (id: string) => ActionResult;
  adjustStock: (values: StockAdjustmentFormValues) => ActionResult;

  createOrder: (values: OrderFormValues) => ActionResult;
  updateOrderStatus: (orderId: string, status: OrderStatus) => ActionResult;
  confirmPickup: (orderId: string) => ActionResult;

  addCustomer: (values: CustomerFormValues) => ActionResult;
  updateCustomer: (id: string, values: CustomerFormValues) => ActionResult;
  deleteCustomer: (id: string) => ActionResult;

  createTransfer: (values: TransferFormValues) => ActionResult;
  receiveTransfer: (transferId: string) => ActionResult;

  updateSettings: (next: BusinessSettings) => ActionResult;
}

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

const THUMBNAIL_PALETTE = [
  "#DCEFE5",
  "#F5E2DE",
  "#E6ECEF",
  "#E3ECE5",
  "#F3EFE4",
  "#EAEFF5",
];

function nowIso(): string {
  return new Date().toISOString();
}

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const supabase = useMemo(() => createClient(), []);

  const [activeAccountId, setActiveAccountId] = useState<AccountId | null>(null);
  const [activeAccount, setActiveAccount] = useState<AccountProfile | null>(null);
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [locationFilter, setLocationFilterState] =
    useState<LocationFilter>("all");
  const setLocationFilter = useCallback(
    (loc: LocationFilter) => {
      if (activeAccount?.operationalLocation) {
        setLocationFilterState(activeAccount.operationalLocation);
        return;
      }
      setLocationFilterState(loc);
    },
    [activeAccount]
  );
  const [products, setProducts] = useState<Product[]>(MOCK_PRODUCTS);
  const [customers, setCustomers] = useState<Customer[]>(MOCK_CUSTOMERS);
  const [orders, setOrders] = useState<Order[]>(MOCK_ORDERS);
  const [transfers, setTransfers] = useState<StockTransfer[]>(MOCK_TRANSFERS);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>(
    MOCK_STOCK_MOVEMENTS
  );
  const [categories] = useState<ProductCategory[]>(DEFAULT_CATEGORIES);
  const [settings, setSettings] = useState<BusinessSettings>(MOCK_SETTINGS);

  const syncFromUser = useCallback(async () => {
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        setActiveAccountId(null);
        setActiveAccount(null);
        setAuthEmail(null);
        setProfileError(null);
        setLocationFilterState("all");
        return;
      }

      setAuthEmail(user.email || null);
      const { data: resolved, error: profErr } = await fetchResolvedProfile(
        supabase,
        user.id
      );

      if (!resolved) {
        setActiveAccountId(null);
        setActiveAccount(null);
        setProfileError(profErr || "Profil pengguna tidak valid.");
        return;
      }

      setProfileError(null);
      setActiveAccountId(resolved.accountId);
      setActiveAccount(resolved.accountProfile);
      if (resolved.accountProfile.operationalLocation) {
        setLocationFilterState(resolved.accountProfile.operationalLocation);
      } else {
        setLocationFilterState("all");
      }
    } catch {
      setActiveAccountId(null);
      setActiveAccount(null);
      setAuthEmail(null);
    } finally {
      setAuthReady(true);
    }
  }, [supabase]);

  useEffect(() => {
    let active = true;

    const init = async () => {
      if (!active) return;
      await syncFromUser();
    };
    void init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (
        event === "SIGNED_IN" ||
        event === "SIGNED_OUT" ||
        event === "TOKEN_REFRESHED" ||
        event === "USER_UPDATED"
      ) {
        void syncFromUser();
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase, syncFromUser]);

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    setActiveAccountId(null);
    setActiveAccount(null);
    setAuthEmail(null);
    setProfileError(null);
    setLocationFilterState("all");
  }, [supabase]);

  const actorName = activeAccount?.name || "Sistem";

  const appendMovement = (movement: Omit<StockMovement, "id" | "date">) => {
    const entry: StockMovement = {
      ...movement,
      id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: nowIso(),
    };
    setStockMovements((prev) => [entry, ...prev]);
  };

  const addProduct = (values: ProductFormValues): ActionResult => {
    if (!canPerformAction(activeAccountId, "manage_products")) {
      return { ok: false, error: "Anda tidak memiliki izin menambah produk." };
    }

    const duplicateSku = products.some(
      (p) => p.sku.toLowerCase() === values.sku.trim().toLowerCase()
    );
    if (duplicateSku) {
      return { ok: false, error: `SKU "${values.sku}" sudah digunakan.` };
    }

    const id = `prod-${Date.now()}`;
    const newProduct: Product = {
      id,
      sku: values.sku.toUpperCase(),
      name: values.name,
      variant: values.variant,
      category: values.category,
      costPrice: values.costPrice,
      sellingPrice: values.sellingPrice,
      lowStockThreshold: values.lowStockThreshold,
      status: values.status,
      description: values.description || "",
      imageUrl: values.imageUrl || null,
      thumbnailColor:
        THUMBNAIL_PALETTE[products.length % THUMBNAIL_PALETTE.length],
      stock: {
        bandung_kota: {
          physical: values.initialBandungStock || 0,
          reserved: 0,
        },
        majalaya: { physical: values.initialMajalayaStock || 0, reserved: 0 },
      },
      updatedAt: nowIso(),
    };

    setProducts((prev) => [newProduct, ...prev]);

    if (values.initialBandungStock > 0) {
      appendMovement({
        productId: id,
        productName: newProduct.name,
        variant: newProduct.variant,
        sku: newProduct.sku,
        imageUrl: newProduct.imageUrl,
        location: "bandung_kota",
        movementType: "stock_in",
        quantityDelta: values.initialBandungStock,
        user: actorName,
        notes: "Stok awal saat penambahan produk",
      });
    }
    if (values.initialMajalayaStock > 0) {
      appendMovement({
        productId: id,
        productName: newProduct.name,
        variant: newProduct.variant,
        sku: newProduct.sku,
        imageUrl: newProduct.imageUrl,
        location: "majalaya",
        movementType: "stock_in",
        quantityDelta: values.initialMajalayaStock,
        user: actorName,
        notes: "Stok awal saat penambahan produk",
      });
    }

    return { ok: true };
  };

  const updateProduct = (
    id: string,
    values: ProductFormValues
  ): ActionResult => {
    if (!canPerformAction(activeAccountId, "manage_products")) {
      return { ok: false, error: "Anda tidak memiliki izin mengubah produk." };
    }

    const duplicateSku = products.some(
      (p) =>
        p.id !== id && p.sku.toLowerCase() === values.sku.trim().toLowerCase()
    );
    if (duplicateSku) {
      return { ok: false, error: `SKU "${values.sku}" sudah digunakan.` };
    }

    setProducts((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              sku: values.sku.toUpperCase(),
              name: values.name,
              variant: values.variant,
              category: values.category,
              costPrice: values.costPrice,
              sellingPrice: values.sellingPrice,
              lowStockThreshold: values.lowStockThreshold,
              status: values.status,
              description: values.description || "",
              imageUrl: values.imageUrl ?? null,
              updatedAt: nowIso(),
            }
          : p
      )
    );
    return { ok: true };
  };

  const deleteProduct = (id: string): ActionResult => {
    if (!canPerformAction(activeAccountId, "manage_products")) {
      return { ok: false, error: "Anda tidak memiliki izin menghapus produk." };
    }
    setProducts((prev) => prev.filter((p) => p.id !== id));
    return { ok: true };
  };

  const adjustStock = (values: StockAdjustmentFormValues): ActionResult => {
    if (!canPerformAction(activeAccountId, "adjust_stock")) {
      return { ok: false, error: "Anda tidak memiliki izin mengubah stok." };
    }

    const product = products.find((p) => p.id === values.productId);
    if (!product) return { ok: false, error: "Produk tidak ditemukan." };

    const current = product.stock[values.location];
    let nextPhysical = current.physical;
    let delta = 0;

    if (values.mode === "add") {
      delta = values.quantity;
      nextPhysical = current.physical + values.quantity;
    } else if (values.mode === "remove") {
      if (current.physical - values.quantity < current.reserved) {
        return {
          ok: false,
          error: `Stok fisik tidak boleh kurang dari stok dipesan (${current.reserved}).`,
        };
      }
      delta = -values.quantity;
      nextPhysical = current.physical - values.quantity;
    } else {
      if (values.quantity < current.reserved) {
        return {
          ok: false,
          error: `Stok fisik tidak boleh kurang dari stok dipesan (${current.reserved}).`,
        };
      }
      delta = values.quantity - current.physical;
      nextPhysical = values.quantity;
    }

    setProducts((prev) =>
      prev.map((p) =>
        p.id === product.id
          ? {
              ...p,
              stock: {
                ...p.stock,
                [values.location]: {
                  ...p.stock[values.location],
                  physical: nextPhysical,
                },
              },
              updatedAt: nowIso(),
            }
          : p
      )
    );

    appendMovement({
      productId: product.id,
      productName: product.name,
      variant: product.variant,
      sku: product.sku,
      imageUrl: product.imageUrl,
      location: values.location,
      movementType:
        values.mode === "add"
          ? "stock_in"
          : values.mode === "remove"
          ? "stock_out"
          : "adjustment",
      quantityDelta: delta,
      user: actorName,
      notes: values.notes,
    });

    return { ok: true };
  };

  const createOrder = (values: OrderFormValues): ActionResult => {
    if (!canPerformAction(activeAccountId, "manage_orders")) {
      return { ok: false, error: "Anda tidak memiliki izin membuat pesanan." };
    }

    const customer = customers.find((c) => c.id === values.customerId);
    const product = products.find((p) => p.id === values.productId);
    if (!customer || !product) {
      return { ok: false, error: "Pelanggan atau produk tidak ditemukan." };
    }

    const locStock = product.stock[values.pickupLocation];
    const available = locStock.physical - locStock.reserved;
    if (values.quantity > available) {
      return {
        ok: false,
        error: `Stok tersedia di lokasi ini hanya ${available} unit.`,
      };
    }

    const orderCode = `NRD-2612-${String(orders.length + 37).padStart(3, "0")}`;
    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      orderCode,
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      source: values.source,
      pickupLocation: values.pickupLocation,
      status: values.status,
      items: [
        {
          productId: product.id,
          productName: product.name,
          variant: product.variant,
          sku: product.sku,
          imageUrl: product.imageUrl,
          quantity: values.quantity,
          unitPrice: product.sellingPrice,
        },
      ],
      totalAmount: product.sellingPrice * values.quantity,
      notes: values.notes || undefined,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };

    setOrders((prev) => [newOrder, ...prev]);
    setProducts((prev) =>
      prev.map((p) =>
        p.id === product.id
          ? {
              ...p,
              stock: {
                ...p.stock,
                [values.pickupLocation]: {
                  ...p.stock[values.pickupLocation],
                  reserved:
                    p.stock[values.pickupLocation].reserved + values.quantity,
                },
              },
              updatedAt: nowIso(),
            }
          : p
      )
    );

    appendMovement({
      productId: product.id,
      productName: product.name,
      variant: product.variant,
      sku: product.sku,
      imageUrl: product.imageUrl,
      location: values.pickupLocation,
      movementType: "order_reserved",
      quantityDelta: -values.quantity,
      user: actorName,
      notes: `Reservasi pesanan ${orderCode}`,
    });

    return { ok: true };
  };

  const confirmPickup = (orderId: string): ActionResult => {
    if (!canPerformAction(activeAccountId, "confirm_pickup")) {
      return {
        ok: false,
        error: "Anda tidak memiliki izin mengonfirmasi pengambilan.",
      };
    }

    const order = orders.find((o) => o.id === orderId);
    if (!order) return { ok: false, error: "Pesanan tidak ditemukan." };
    if (order.status === "completed") {
      return { ok: false, error: "Pesanan sudah selesai diambil." };
    }

    setProducts((prev) =>
      prev.map((p) => {
        const item = order.items.find((i) => i.productId === p.id);
        if (!item) return p;
        const loc = p.stock[order.pickupLocation];
        return {
          ...p,
          stock: {
            ...p.stock,
            [order.pickupLocation]: {
              physical: Math.max(0, loc.physical - item.quantity),
              reserved: Math.max(0, loc.reserved - item.quantity),
            },
          },
          updatedAt: nowIso(),
        };
      })
    );

    order.items.forEach((item) => {
      appendMovement({
        productId: item.productId,
        productName: item.productName,
        variant: item.variant,
        sku: item.sku,
        imageUrl: item.imageUrl,
        location: order.pickupLocation,
        movementType: "order_picked_up",
        quantityDelta: -item.quantity,
        user: actorName,
        notes: `Diambil oleh ${order.customerName} (${order.orderCode})`,
      });
    });

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId ? { ...o, status: "completed", updatedAt: nowIso() } : o
      )
    );

    return { ok: true };
  };

  const updateOrderStatus = (
    orderId: string,
    nextStatus: OrderStatus
  ): ActionResult => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return { ok: false, error: "Pesanan tidak ditemukan." };

    if (nextStatus === "completed") {
      return confirmPickup(orderId);
    }

    const isOperationalPrep =
      activeAccountId === "dindin_fam" &&
      (nextStatus === "processing" || nextStatus === "ready_for_pickup");

    if (!isOperationalPrep && !canPerformAction(activeAccountId, "manage_orders")) {
      return {
        ok: false,
        error: "Anda tidak memiliki izin mengubah status pesanan ini.",
      };
    }

    if (order.status === "completed" || order.status === "cancelled") {
      return {
        ok: false,
        error: "Pesanan yang sudah selesai atau dibatalkan tidak dapat diubah.",
      };
    }

    if (nextStatus === "cancelled") {
      setProducts((prev) =>
        prev.map((p) => {
          const item = order.items.find((i) => i.productId === p.id);
          if (!item) return p;
          const loc = p.stock[order.pickupLocation];
          return {
            ...p,
            stock: {
              ...p.stock,
              [order.pickupLocation]: {
                ...loc,
                reserved: Math.max(0, loc.reserved - item.quantity),
              },
            },
            updatedAt: nowIso(),
          };
        })
      );

      order.items.forEach((item) => {
        appendMovement({
          productId: item.productId,
          productName: item.productName,
          variant: item.variant,
          sku: item.sku,
          imageUrl: item.imageUrl,
          location: order.pickupLocation,
          movementType: "reservation_cancelled",
          quantityDelta: item.quantity,
          user: actorName,
          notes: `Pembatalan reservasi pesanan ${order.orderCode}`,
        });
      });
    }

    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId ? { ...o, status: nextStatus, updatedAt: nowIso() } : o
      )
    );
    return { ok: true };
  };

  const addCustomer = (values: CustomerFormValues): ActionResult => {
    if (!canPerformAction(activeAccountId, "manage_customers")) {
      return {
        ok: false,
        error: "Anda tidak memiliki izin menambah pelanggan.",
      };
    }
    const newCustomer: Customer = {
      id: `cust-${Date.now()}`,
      name: values.name,
      phone: values.phone,
      address: values.address,
      notes: values.notes || undefined,
      createdAt: nowIso(),
    };
    setCustomers((prev) => [newCustomer, ...prev]);
    return { ok: true };
  };

  const updateCustomer = (
    id: string,
    values: CustomerFormValues
  ): ActionResult => {
    if (!canPerformAction(activeAccountId, "manage_customers")) {
      return {
        ok: false,
        error: "Anda tidak memiliki izin mengubah pelanggan.",
      };
    }
    setCustomers((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              name: values.name,
              phone: values.phone,
              address: values.address,
              notes: values.notes || undefined,
            }
          : c
      )
    );
    return { ok: true };
  };

  const deleteCustomer = (id: string): ActionResult => {
    if (!canPerformAction(activeAccountId, "manage_customers")) {
      return {
        ok: false,
        error: "Anda tidak memiliki izin menghapus pelanggan.",
      };
    }
    setCustomers((prev) => prev.filter((c) => c.id !== id));
    return { ok: true };
  };

  const createTransfer = (values: TransferFormValues): ActionResult => {
    if (!canPerformAction(activeAccountId, "create_transfer")) {
      return {
        ok: false,
        error: "Hanya Owner yang dapat membuat transfer stok.",
      };
    }

    const product = products.find((p) => p.id === values.productId);
    if (!product) return { ok: false, error: "Produk tidak ditemukan." };

    const sourceStock = product.stock[values.sourceLocation];
    const available = sourceStock.physical - sourceStock.reserved;
    if (values.quantity > available) {
      return {
        ok: false,
        error: `Stok tersedia di lokasi asal hanya ${available} unit.`,
      };
    }

    const transferCode = `TRF-2612-${String(transfers.length + 10).padStart(
      3,
      "0"
    )}`;

    const newTransfer: StockTransfer = {
      id: `trf-${Date.now()}`,
      transferCode,
      sourceLocation: values.sourceLocation as LocationId,
      destinationLocation: values.destinationLocation as LocationId,
      status: "in_transit",
      items: [
        {
          productId: product.id,
          productName: product.name,
          variant: product.variant,
          sku: product.sku,
          imageUrl: product.imageUrl,
          quantity: values.quantity,
        },
      ],
      notes: values.notes || undefined,
      createdBy: actorName,
      createdAt: nowIso(),
    };

    setTransfers((prev) => [newTransfer, ...prev]);
    setProducts((prev) =>
      prev.map((p) =>
        p.id === product.id
          ? {
              ...p,
              stock: {
                ...p.stock,
                [values.sourceLocation]: {
                  ...p.stock[values.sourceLocation],
                  physical:
                    p.stock[values.sourceLocation].physical - values.quantity,
                },
              },
              updatedAt: nowIso(),
            }
          : p
      )
    );

    appendMovement({
      productId: product.id,
      productName: product.name,
      variant: product.variant,
      sku: product.sku,
      imageUrl: product.imageUrl,
      location: values.sourceLocation,
      movementType: "transfer_out",
      quantityDelta: -values.quantity,
      user: actorName,
      notes: `Transfer ${transferCode} dikirim ke ${
        values.destinationLocation === "majalaya" ? "Majalaya" : "Bandung Kota"
      }`,
    });

    return { ok: true };
  };

  const receiveTransfer = (transferId: string): ActionResult => {
    const transfer = transfers.find((t) => t.id === transferId);
    if (!transfer) return { ok: false, error: "Data transfer tidak ditemukan." };

    if (
      !canPerformAction(activeAccountId, "receive_transfer", {
        destinationLocation: transfer.destinationLocation,
      })
    ) {
      return {
        ok: false,
        error:
          "Anda hanya dapat mengonfirmasi penerimaan transfer untuk lokasi operasional Anda.",
      };
    }

    if (transfer.status !== "in_transit") {
      return {
        ok: false,
        error: "Transfer ini tidak berstatus Dalam Perjalanan.",
      };
    }

    setProducts((prev) =>
      prev.map((p) => {
        const item = transfer.items.find((i) => i.productId === p.id);
        if (!item) return p;
        const dest = p.stock[transfer.destinationLocation];
        return {
          ...p,
          stock: {
            ...p.stock,
            [transfer.destinationLocation]: {
              ...dest,
              physical: dest.physical + item.quantity,
            },
          },
          updatedAt: nowIso(),
        };
      })
    );

    transfer.items.forEach((item) => {
      appendMovement({
        productId: item.productId,
        productName: item.productName,
        variant: item.variant,
        sku: item.sku,
        imageUrl: item.imageUrl,
        location: transfer.destinationLocation,
        movementType: "transfer_in",
        quantityDelta: item.quantity,
        user: actorName,
        notes: `Penerimaan transfer ${transfer.transferCode}`,
      });
    });

    setTransfers((prev) =>
      prev.map((t) =>
        t.id === transferId
          ? { ...t, status: "received", receivedAt: nowIso() }
          : t
      )
    );

    return { ok: true };
  };

  const updateSettings = (next: BusinessSettings): ActionResult => {
    if (!canPerformAction(activeAccountId, "manage_settings")) {
      return {
        ok: false,
        error: "Hanya Owner yang dapat mengubah pengaturan.",
      };
    }
    setSettings(next);
    return { ok: true };
  };

  return (
    <AppStoreContext.Provider
      value={{
        activeAccountId,
        activeAccount,
        authReady,
        authEmail,
        profileError,
        refreshAuth: syncFromUser,
        logout,
        locationFilter,
        setLocationFilter,
        products,
        customers,
        orders,
        transfers,
        stockMovements,
        categories,
        settings,
        addProduct,
        updateProduct,
        deleteProduct,
        adjustStock,
        createOrder,
        updateOrderStatus,
        confirmPickup,
        addCustomer,
        updateCustomer,
        deleteCustomer,
        createTransfer,
        receiveTransfer,
        updateSettings,
      }}
    >
      {children}
    </AppStoreContext.Provider>
  );
}

export function useAppStore() {
  const ctx = useContext(AppStoreContext);
  if (!ctx) {
    throw new Error("useAppStore must be used within AppStoreProvider");
  }
  return ctx;
}

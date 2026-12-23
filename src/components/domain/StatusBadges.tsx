import React from "react";
import { Badge, BadgeTone } from "@/components/ui/Badge";
import {
  LOCATIONS,
  LocationId,
  MovementType,
  OrderSource,
  OrderStatus,
  ProductStatus,
  TransferStatus,
} from "@/lib/types";

const orderStatusMap: Record<OrderStatus, { label: string; tone: BadgeTone }> = {
  pending: { label: "Menunggu", tone: "warning" },
  processing: { label: "Diproses", tone: "info" },
  ready_for_pickup: { label: "Siap Diambil", tone: "primary" },
  completed: { label: "Selesai", tone: "success" },
  cancelled: { label: "Dibatalkan", tone: "danger" },
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const cfg = orderStatusMap[status];
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}

const transferStatusMap: Record<
  TransferStatus,
  { label: string; tone: BadgeTone }
> = {
  pending: { label: "Menunggu", tone: "neutral" },
  in_transit: { label: "Dalam Perjalanan", tone: "warning" },
  received: { label: "Diterima", tone: "success" },
};

export function TransferStatusBadge({ status }: { status: TransferStatus }) {
  const cfg = transferStatusMap[status];
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}

const movementMap: Record<MovementType, { label: string; tone: BadgeTone }> = {
  stock_in: { label: "Stok Masuk", tone: "success" },
  stock_out: { label: "Stok Keluar", tone: "danger" },
  adjustment: { label: "Penyesuaian Stok", tone: "warning" },
  order_reserved: { label: "Reservasi Pesanan", tone: "info" },
  reservation_cancelled: { label: "Pembatalan Reservasi", tone: "neutral" },
  order_picked_up: { label: "Pengambilan Barang", tone: "primary" },
  transfer_out: { label: "Transfer Stok", tone: "warning" },
  transfer_in: { label: "Penerimaan Transfer", tone: "success" },
};

export function MovementTypeBadge({ type }: { type: MovementType }) {
  const cfg = movementMap[type];
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}

export function StockConditionBadge({
  available,
  threshold,
}: {
  available: number;
  threshold: number;
}) {
  if (available <= 0) {
    return <Badge tone="danger">Habis</Badge>;
  }
  if (available <= threshold) {
    return <Badge tone="warning">Menipis</Badge>;
  }
  return <Badge tone="success">Tersedia</Badge>;
}

export function ProductStatusBadge({ status }: { status: ProductStatus }) {
  return (
    <Badge tone={status === "aktif" ? "success" : "neutral"}>
      {status === "aktif" ? "Aktif" : "Nonaktif"}
    </Badge>
  );
}

export function LocationBadge({ location }: { location: LocationId }) {
  return (
    <Badge tone={location === "bandung_kota" ? "primary" : "info"}>
      {LOCATIONS[location].name}
    </Badge>
  );
}

export function SourceBadge({ source }: { source: OrderSource }) {
  const tone: BadgeTone =
    source === "WhatsApp"
      ? "success"
      : source === "Instagram"
      ? "warning"
      : source === "Facebook"
      ? "info"
      : "neutral";
  return <Badge tone={tone}>{source}</Badge>;
}

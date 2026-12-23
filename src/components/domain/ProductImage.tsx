"use client";

import React, { useRef, useState } from "react";
import { ImageOff, ImagePlus, RefreshCw, Trash2, ZoomIn } from "lucide-react";
import { cn, formatIDR } from "@/lib/utils/format";
import { Button } from "@/components/ui/Button";
import { LocationBadge } from "@/components/domain/StatusBadges";
import { ImageLightbox } from "@/components/domain/ImageLightbox";
import { LocationId } from "@/lib/types";

interface ProductImageProps {
  src?: string | null;
  alt: string;
  caption?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  zoomable?: boolean;
  className?: string;
}

const sizeMap: Record<NonNullable<ProductImageProps["size"]>, string> = {
  xs: "h-8 w-8",
  sm: "h-10 w-10",
  md: "h-12 w-12",
  lg: "h-16 w-16",
  xl: "h-40 w-40 sm:h-48 sm:w-48",
};

export function ProductImage({
  src,
  alt,
  caption,
  size = "sm",
  zoomable = true,
  className,
}: ProductImageProps) {
  const [failed, setFailed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const canZoom = Boolean(zoomable && src && !failed);

  return (
    <>
      <div
        role={canZoom ? "button" : undefined}
        tabIndex={canZoom ? 0 : undefined}
        aria-label={canZoom ? `Perbesar gambar ${alt}` : undefined}
        title={canZoom ? "Klik untuk memperbesar gambar" : undefined}
        onClick={
          canZoom
            ? (e) => {
                e.stopPropagation();
                setLightboxOpen(true);
              }
            : undefined
        }
        onKeyDown={
          canZoom
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  e.stopPropagation();
                  setLightboxOpen(true);
                }
              }
            : undefined
        }
        className={cn(
          "group relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#DDE2E8] bg-[#F8F9FA]",
          sizeMap[size],
          canZoom &&
            "cursor-zoom-in transition-colors hover:border-[#4B8B70] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B8B70]",
          className
        )}
      >
        {src && !failed ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={alt}
              onError={() => setFailed(true)}
              className="h-full w-full object-contain p-1"
            />
            {canZoom && size !== "xs" && (
              <span className="pointer-events-none absolute bottom-1 right-1 flex h-4 w-4 items-center justify-center rounded bg-[#24364B]/75 text-white opacity-0 transition-opacity group-hover:opacity-100">
                <ZoomIn className="h-2.5 w-2.5" />
              </span>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center justify-center text-[#929CA7]">
            <ImageOff className={size === "xl" ? "h-8 w-8" : "h-4 w-4"} />
            {size === "xl" && (
              <span className="mt-1.5 text-[11px] font-medium">
                Belum ada gambar
              </span>
            )}
          </div>
        )}
      </div>

      {canZoom && (
        <ImageLightbox
          open={lightboxOpen}
          src={src || null}
          alt={alt}
          caption={caption || alt}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </>
  );
}

interface ProductImageUploadProps {
  value: string | null;
  onChange: (nextUrl: string | null) => void;
  disabled?: boolean;
}

const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
const MAX_SIZE_BYTES = 2 * 1024 * 1024; // 2MB

export function ProductImageUpload({
  value,
  onChange,
  disabled = false,
}: ProductImageUploadProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setFileError("Format gambar harus PNG, JPG, WEBP, atau SVG.");
      return;
    }

    if (file.size > MAX_SIZE_BYTES) {
      setFileError("Ukuran file maksimal 2 MB.");
      return;
    }

    setFileError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onChange(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        onChange={handleFileChange}
        className="hidden"
        disabled={disabled}
      />

      {value ? (
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-lg border border-[#DDE2E8] bg-[#F8F9FA] p-3">
          <ProductImage src={value} alt="Preview gambar produk" size="lg" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-[#293442]">
              Preview Gambar Produk
            </p>
            <p className="text-[11px] text-[#6B7785]">
              Pratinjau lokal browser (klik gambar untuk memperbesar).
            </p>
            {!disabled && (
              <div className="mt-2 flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => inputRef.current?.click()}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Ganti Gambar
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setFileError(null);
                    onChange(null);
                  }}
                  className="text-[#D9534F] hover:bg-[#FBEFEE]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus Gambar
                </Button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          className="flex w-full flex-col items-center justify-center rounded-lg border border-dashed border-[#CBD2DA] bg-[#F8F9FA] px-4 py-6 text-center transition-colors hover:border-[#4B8B70] hover:bg-[#EDF5F1] cursor-pointer disabled:opacity-50"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EDF2F7] text-[#24364B]">
            <ImagePlus className="h-5 w-5" />
          </div>
          <p className="mt-2 text-xs font-medium text-[#293442]">
            Klik untuk unggah gambar produk
          </p>
          <p className="mt-0.5 text-[11px] text-[#6B7785]">
            PNG, JPG, WEBP, atau SVG (maks. 2 MB)
          </p>
        </button>
      )}

      {fileError && <p className="text-xs text-[#D9534F]">{fileError}</p>}
    </div>
  );
}

interface OrderItemRowProps {
  imageUrl?: string | null;
  productName: string;
  variant: string;
  sku: string;
  quantity: number;
  unitPrice: number;
}

export function OrderItemRow({
  imageUrl,
  productName,
  variant,
  sku,
  quantity,
  unitPrice,
}: OrderItemRowProps) {
  return (
    <div className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs">
      <div className="flex items-center gap-3 min-w-0">
        <ProductImage
          src={imageUrl}
          alt={productName}
          caption={`${productName} (${variant})`}
          size="sm"
        />
        <div className="min-w-0">
          <p className="font-medium text-[#293442] truncate">{productName}</p>
          <p className="text-[11px] text-[#6B7785]">
            Varian: {variant} • {sku}
          </p>
          <p className="text-[11px] text-[#6B7785]">
            {quantity} x {formatIDR(unitPrice)}
          </p>
        </div>
      </div>
      <span className="font-semibold text-[#293442] whitespace-nowrap">
        {formatIDR(quantity * unitPrice)}
      </span>
    </div>
  );
}

interface PickupItemRowProps {
  imageUrl?: string | null;
  productName: string;
  variant: string;
  sku: string;
  quantity: number;
  location: LocationId;
}

export function PickupItemRow({
  imageUrl,
  productName,
  variant,
  sku,
  quantity,
  location,
}: PickupItemRowProps) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-md border border-[#DDE2E8] bg-white p-3">
      <div className="flex items-center gap-3 min-w-0">
        <ProductImage
          src={imageUrl}
          alt={productName}
          caption={`${productName} (${variant}) — ${quantity}x`}
          size="lg"
        />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#293442] truncate">
            {productName}
          </p>
          <p className="text-xs text-[#6B7785]">
            Varian: <span className="font-medium text-[#293442]">{variant}</span>{" "}
            • <span className="font-mono">{sku}</span>
          </p>
          <div className="mt-1.5">
            <LocationBadge location={location} />
          </div>
        </div>
      </div>
      <div className="shrink-0 rounded-md bg-[#EDF5F1] px-3 py-2 text-center border border-[#C8E3D6]">
        <p className="text-[10px] font-medium uppercase text-[#27845D]">
          Jumlah
        </p>
        <p className="text-lg font-bold text-[#27845D] leading-tight">
          {quantity}x
        </p>
      </div>
    </div>
  );
}

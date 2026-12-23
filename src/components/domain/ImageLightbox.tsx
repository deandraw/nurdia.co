"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";

interface ImageLightboxProps {
  open: boolean;
  src: string | null;
  alt: string;
  caption?: string;
  onClose: () => void;
}

export function ImageLightbox({
  open,
  src,
  alt,
  caption,
  onClose,
}: ImageLightboxProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [open, onClose]);

  if (!open || !src) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#182433]/85 p-3 sm:p-6 transition-opacity"
      role="dialog"
      aria-modal="true"
      aria-label={`Perbesar gambar: ${alt}`}
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        aria-label="Tutup pratinjau gambar"
        className="fixed right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-[#293442] shadow-md transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B8B70] cursor-pointer"
      >
        <X className="h-5 w-5" />
      </button>

      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] max-w-[94vw] sm:max-w-2xl flex-col items-center justify-center"
      >
        <div className="overflow-hidden rounded-lg border border-white/20 bg-white p-3 sm:p-4 shadow-xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={alt}
            className="h-[min(68vh,78vw)] w-[min(68vh,78vw)] sm:h-[440px] sm:w-[440px] object-contain"
          />
        </div>
        {(caption || alt) && (
          <p className="mt-3 rounded-md bg-[#24364B]/90 px-3 py-1.5 text-center text-xs font-medium text-white">
            {caption || alt}
          </p>
        )}
      </div>
    </div>
  );
}

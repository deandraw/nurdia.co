"use client";

import React from "react";
import { cn } from "@/lib/utils/format";

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-[#4B8B70] text-white hover:bg-[#3D765E] active:bg-[#346550] border border-transparent",
  secondary:
    "bg-[#EDF5F1] text-[#27845D] hover:bg-[#DCECE4] active:bg-[#CFE3D9] border border-[#CBE0D5]",
  outline:
    "bg-white text-[#293442] hover:bg-[#F8F9FA] active:bg-[#EEF1F4] border border-[#DDE2E8]",
  ghost:
    "bg-transparent text-[#293442] hover:bg-[#EFF2F5] active:bg-[#E5E9EE] border border-transparent",
  danger:
    "bg-[#D9534F] text-white hover:bg-[#C2433F] active:bg-[#AC3935] border border-transparent",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs font-medium rounded-md gap-1.5",
  md: "h-9 px-3.5 text-sm font-medium rounded-md gap-2",
  lg: "h-11 px-4 text-sm font-medium rounded-md gap-2",
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  className,
  disabled,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B8B70] focus-visible:ring-offset-1 disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...props}
    >
      {loading && (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </button>
  );
}

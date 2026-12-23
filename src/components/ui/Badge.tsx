import React from "react";
import { cn } from "@/lib/utils/format";

export type BadgeTone =
  | "neutral"
  | "primary"
  | "success"
  | "warning"
  | "danger"
  | "info";

interface BadgeProps {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}

const toneClasses: Record<BadgeTone, string> = {
  neutral: "bg-[#F3F5F7] text-[#4E5B69] border-[#DDE2E8]",
  primary: "bg-[#EDF2F7] text-[#24364B] border-[#CED8E3]",
  success: "bg-[#EDF6F2] text-[#27845D] border-[#C8E3D6]",
  warning: "bg-[#FDF6E9] text-[#A87212] border-[#F3DFB4]",
  danger: "bg-[#FBEFEE] text-[#D9534F] border-[#F1C7C5]",
  info: "bg-[#EEF5FA] text-[#4384B5] border-[#CBE0EE]",
};

export function Badge({ children, tone = "neutral", className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        toneClasses[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

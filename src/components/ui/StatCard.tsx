import React from "react";
import { cn } from "@/lib/utils/format";

interface StatCardProps {
  label: string;
  value: string | number;
  helper?: string;
  icon?: React.ReactNode;
  tone?: "default" | "warning" | "danger" | "success";
  className?: string;
}

const toneIconBg: Record<NonNullable<StatCardProps["tone"]>, string> = {
  default: "bg-[#EDF2F7] text-[#24364B]",
  success: "bg-[#EDF6F2] text-[#27845D]",
  warning: "bg-[#FDF6E9] text-[#D99A27]",
  danger: "bg-[#FBEFEE] text-[#D9534F]",
};

export function StatCard({
  label,
  value,
  helper,
  icon,
  tone = "default",
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "rounded-lg border border-[#DDE2E8] bg-white p-4 transition-colors",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#6B7785] truncate">{label}</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-[#293442]">
            {value}
          </p>
          {helper && (
            <p className="mt-1 text-xs text-[#929CA7] truncate">{helper}</p>
          )}
        </div>
        {icon && (
          <div
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-md",
              toneIconBg[tone]
            )}
          >
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}

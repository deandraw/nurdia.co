import React from "react";
import { PackageOpen } from "lucide-react";

interface EmptyStateProps {
  title: string;
  description: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F3F5F7] border border-[#DDE2E8] text-[#6B7785]">
        {icon || <PackageOpen className="h-5 w-5" />}
      </div>
      <h3 className="mt-3 text-sm font-semibold text-[#293442]">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-[#6B7785]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

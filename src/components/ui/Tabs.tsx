"use client";

import React from "react";
import { cn } from "@/lib/utils/format";

export interface TabItem {
  id: string;
  label: string;
  count?: number;
}

interface TabsProps {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  className?: string;
}

export function Tabs({ items, activeId, onChange, className }: TabsProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-1 overflow-x-auto border-b border-[#DDE2E8]",
        className
      )}
    >
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={cn(
              "inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-colors cursor-pointer",
              active
                ? "border-[#4B8B70] text-[#24364B]"
                : "border-transparent text-[#6B7785] hover:text-[#293442]"
            )}
          >
            {item.label}
            {typeof item.count === "number" && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[11px] font-medium leading-none",
                  active
                    ? "bg-[#EDF5F1] text-[#27845D]"
                    : "bg-[#F3F5F7] text-[#6B7785]"
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

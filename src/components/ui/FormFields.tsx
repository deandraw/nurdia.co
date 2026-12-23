import React from "react";
import { cn } from "@/lib/utils/format";

interface FieldWrapperProps {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}

export function FieldWrapper({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
}: FieldWrapperProps) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={htmlFor}
        className="block text-xs font-medium text-[#293442]"
      >
        {label}
        {required && <span className="ml-0.5 text-[#D9534F]">*</span>}
      </label>
      {children}
      {error ? (
        <p className="text-xs text-[#D9534F]">{error}</p>
      ) : hint ? (
        <p className="text-xs text-[#6B7785]">{hint}</p>
      ) : null}
    </div>
  );
}

const baseInputClass =
  "w-full rounded-md border border-[#DDE2E8] bg-white px-3 py-2 text-sm text-[#293442] placeholder:text-[#929CA7] focus:border-[#4B8B70] focus:outline-none focus:ring-1 focus:ring-[#4B8B70] disabled:bg-[#F8F9FA] disabled:text-[#6B7785]";

export function TextInput({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn("h-9", baseInputClass, className)} {...props} />;
}

export function SelectInput({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn("h-9", baseInputClass, className)} {...props}>
      {children}
    </select>
  );
}

export function TextareaInput({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      rows={3}
      className={cn("min-h-[76px] resize-y", baseInputClass, className)}
      {...props}
    />
  );
}

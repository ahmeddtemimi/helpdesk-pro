import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

const field = "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-900 dark:focus:ring-indigo-900";
export const Input = ({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) =>
  <input className={`${field} ${className}`} {...props} />;
export const Select = ({ className = "", ...props }: SelectHTMLAttributes<HTMLSelectElement>) =>
  <select className={`${field} ${className}`} {...props} />;
export const Textarea = ({ className = "", ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) =>
  <textarea className={`${field} ${className}`} {...props} />;
export function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {error && <span className="block text-xs text-red-600 dark:text-red-400">{error}</span>}
    </label>
  );
}

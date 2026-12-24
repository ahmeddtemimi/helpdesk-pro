import type { ButtonHTMLAttributes } from "react";

/** shadcn-style local button (no dependency). */
const variants = {
  default: "bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-50",
  secondary: "bg-slate-200 text-slate-900 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 disabled:opacity-50",
  outline: "border border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800 disabled:opacity-50",
  danger: "bg-red-600 text-white hover:bg-red-500 disabled:opacity-50",
  ghost: "hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50",
};
export function Button({ variant = "default", className = "", ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants }) {
  return <button className={`inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition ${variants[variant]} ${className}`} {...props} />;
}

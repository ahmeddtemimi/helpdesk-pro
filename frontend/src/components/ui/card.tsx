import type { ReactNode } from "react";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 ${className}`}>{children}</div>;
}
export function CardHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
      <h2 className="font-semibold">{title}</h2>{action}
    </div>
  );
}
export const CardBody = ({ children, className = "" }: { children: ReactNode; className?: string }) =>
  <div className={`px-5 py-4 ${className}`}>{children}</div>;

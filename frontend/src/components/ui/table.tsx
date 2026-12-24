import type { ReactNode } from "react";

/** Table helpers: scrollable wrapper + styled cells. */
export const TableWrap = ({ children }: { children: ReactNode }) => (
  <div className="overflow-x-auto">
    <table className="w-full text-left text-sm">{children}</table>
  </div>
);
export const Th = ({ children }: { children?: ReactNode }) => (
  <th className="border-b border-slate-200 px-4 py-3 font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">{children}</th>
);
export const Td = ({ children, className = "" }: { children?: ReactNode; className?: string }) => (
  <td className={`border-b border-slate-100 px-4 py-3 align-top dark:border-slate-800/60 ${className}`}>{children}</td>
);
export function Pagination({ page, totalPages, total, onPage }:
  { page: number; totalPages: number; total: number; onPage: (p: number) => void }) {
  if (totalPages <= 1) return <p className="px-4 py-3 text-sm text-slate-500">{total} result{total === 1 ? "" : "s"}</p>;
  return (
    <div className="flex items-center justify-between px-4 py-3 text-sm">
      <span className="text-slate-500">{total} results · page {page} of {totalPages}</span>
      <div className="flex gap-2">
        <button disabled={page <= 1} onClick={() => onPage(page - 1)}
          className="rounded-md border border-slate-300 px-3 py-1 disabled:opacity-40 dark:border-slate-700">Previous</button>
        <button disabled={page >= totalPages} onClick={() => onPage(page + 1)}
          className="rounded-md border border-slate-300 px-3 py-1 disabled:opacity-40 dark:border-slate-700">Next</button>
      </div>
    </div>
  );
}

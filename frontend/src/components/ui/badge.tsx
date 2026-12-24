import { label, type Priority, type TicketStatus } from "@/lib/types";

const tones = {
  slate: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  blue: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300",
  amber: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  red: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  green: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300",
  violet: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300",
};
export function Badge({ tone = "slate", children }: { tone?: keyof typeof tones; children: React.ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${tones[tone]}`}>{children}</span>;
}

const statusTone: Record<TicketStatus, keyof typeof tones> = {
  OPEN: "blue", IN_PROGRESS: "amber", PENDING: "violet", RESOLVED: "green", CLOSED: "slate",
};
const priorityTone: Record<Priority, keyof typeof tones> = {
  LOW: "slate", MEDIUM: "blue", HIGH: "amber", CRITICAL: "red",
};
export const StatusBadge = ({ status }: { status: TicketStatus }) => <Badge tone={statusTone[status]}>{label(status)}</Badge>;
export const PriorityBadge = ({ priority }: { priority: Priority }) => <Badge tone={priorityTone[priority]}>{label(priority)}</Badge>;
export const SlaBadge = () => <Badge tone="red">SLA overdue</Badge>;

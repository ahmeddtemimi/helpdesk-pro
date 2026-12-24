import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Providers } from "@/components/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "HelpDesk Pro",
  description: "IT help desk: tickets, assets, SLA tracking and role-based dashboards.",
};

// Apply saved theme before first paint to avoid a flash.
const themeScript = `try{if(localStorage.getItem('helpdesk-pro-theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const MENU = [
  { href: "/", label: "Dashboard", icon: "M3 13h8V3H3zm10 8h8V11h-8zM3 21h8v-6H3zm10-18v6h8V3z" },
  { href: "/new-pickup", label: "New Pickup", icon: "M12 5v14M5 12h14" },
  { href: "/history", label: "Pickup History", icon: "M3 6h18M3 12h18M3 18h18" },
  { href: "/reports", label: "Reports", icon: "M4 20V10m6 10V4m6 16v-7m4 7H2" },
];

export default function Sidebar() {
  const path = usePathname();

  return (
    <aside className="fixed inset-y-0 left-0 flex w-60 flex-col bg-slate-900 text-slate-300">
      <div className="border-b border-slate-800 px-5 py-5">
        <p className="text-base font-bold leading-tight text-white">Glue / Solder</p>
        <p className="text-sm text-slate-400">Pickup Monitoring</p>
      </div>
      <nav className="flex-1 space-y-1 px-3 py-4">
        {MENU.map((m) => {
          const active = m.href === "/" ? path === "/" : path.startsWith(m.href);
          return (
            <Link
              key={m.href}
              href={m.href}
              className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-[0.9375rem] font-medium transition ${
                active ? "bg-blue-600 text-white" : "hover:bg-slate-800 hover:text-white"
              }`}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d={m.icon} />
              </svg>
              {m.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

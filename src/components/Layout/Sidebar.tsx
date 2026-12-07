import React from "react";
import {
  Activity,
  Bot,
  FileCheck2,
  FileSpreadsheet,
  GitCompare,
  LayoutDashboard,
  ListFilter,
  RotateCcw,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { useProcurement } from "../../context/ProcurementContext";
import { NavSection } from "../../types/procurement";

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "matching", label: "Document Matching", icon: GitCompare },
  { id: "transactions", label: "Transactions", icon: ListFilter },
  { id: "suppliers", label: "Supplier Intelligence", icon: Users },
  { id: "leakage", label: "Financial Leakage Radar", icon: Activity },
  { id: "copilot", label: "AI Investigation Copilot", icon: Bot },
  { id: "resolution", label: "Resolution Centre", icon: FileCheck2 },
  { id: "reports", label: "Reports", icon: FileSpreadsheet },
];

export const Sidebar: React.FC<SidebarProps> = ({
  mobileOpen,
  onCloseMobile,
}) => {
  const { activeSection, navigateTo, portfolioSnapshot, resetDemoData } =
    useProcurement();

  const handleSelect = (id: NavSection) => {
    navigateTo(id);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex flex-col h-full bg-[#12243A] text-white select-none">
      {/* Brand Block */}
      <div className="px-5 py-5 border-b border-white/10 flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#397F78] flex items-center justify-center shrink-0 shadow-xs">
              <ShieldCheck className="w-4.5 h-4.5 text-white" />
            </div>
            <span className="font-semibold text-[16px] tracking-tight text-white whitespace-nowrap">
              ProcureProof AI
            </span>
          </div>
          <p className="mt-2 text-[11px] leading-snug text-[#B4C6D6]">
            Every Purchase Verified. Every Discrepancy Explained.
          </p>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-md text-[#B4C6D6] hover:text-white hover:bg-white/10 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav aria-label="Primary Sidebar" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          const badgeCount =
            item.id === "resolution"
              ? portfolioSnapshot.openFlaggedTransactions
              : null;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-[13.5px] font-medium transition-colors duration-150 cursor-pointer ${
                isActive
                  ? "bg-[#345875] text-white shadow-xs ring-1 ring-white/15"
                  : "text-[#D4E0E8] hover:bg-[#1B334F] hover:text-white"
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? "text-[#79C7BF]" : "text-[#9AB1C4]"
                  }`}
                />
                <span className="truncate whitespace-nowrap">{item.label}</span>
              </span>
              {badgeCount !== null && badgeCount > 0 && (
                <span
                  className={`text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded font-semibold ${
                    isActive
                      ? "bg-[#B9656D] text-white"
                      : "bg-[#B9656D]/30 text-[#F4C8CC]"
                  }`}
                >
                  {badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Demo Data Context & Reset */}
      <div className="px-4 py-4 border-t border-white/10 space-y-2.5 bg-[#0E1D30]/80">
        <div className="text-[11px] text-[#B4C6D6] leading-relaxed">
          <span className="font-semibold text-white">DEMO DATA</span>
          <span className="mx-1.5 text-[#7F97AC]">·</span>
          <span className="tabular-nums">
            {portfolioSnapshot.totalTransactions} records
          </span>
        </div>
        <button
          type="button"
          onClick={resetDemoData}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#E2ECF3] bg-[#284560]/70 hover:bg-[#345875] transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Demo Data</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[260px] shrink-0 h-screen sticky top-0 border-r border-[#0D1B2C]">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#12243A]/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[270px] max-w-[85vw] h-full z-10 shadow-xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
};

import React, { useMemo, useRef, useState, useEffect } from "react";
import {
  AlertTriangle,
  Bell,
  Menu,
  Search,
  X,
} from "lucide-react";
import { useProcurement } from "../../context/ProcurementContext";
import { NavSection } from "../../types/procurement";
import { formatINR } from "../../utils/formatters";

interface TopBarProps {
  onOpenMobileMenu: () => void;
}

const SECTION_TITLES: Record<NavSection, { title: string; subtitle: string }> = {
  dashboard: {
    title: "Procurement Verification Dashboard",
    subtitle: "Portfolio Overview · DEMO DATA",
  },
  matching: {
    title: "Three-Way Document Matching",
    subtitle: "Purchase Order · Supplier Invoice · Goods Received Note",
  },
  transactions: {
    title: "Procurement Transactions",
    subtitle: "Searchable Audit Ledger · DEMO DATA",
  },
  suppliers: {
    title: "Supplier Intelligence — Risk DNA",
    subtitle: "Evidence-Based Supplier Variance Profiling",
  },
  leakage: {
    title: "Financial Leakage Radar",
    subtitle: "Pre-Payment Exposure vs. Confirmed Financial Loss",
  },
  copilot: {
    title: "AI Investigation Copilot",
    subtitle: "Data-Grounded Procurement Inquiry & Audit Assistant",
  },
  resolution: {
    title: "Discrepancy Resolution Centre",
    subtitle: "Exception Workflow, Investigation Notes & Sign-Off",
  },
  reports: {
    title: "Audit & Compliance Reports",
    subtitle: "Structured Procurement Summaries & CSV Exports",
  },
};

export const TopBar: React.FC<TopBarProps> = ({ onOpenMobileMenu }) => {
  const { activeSection, transactions, navigateTo } = useProcurement();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return transactions
      .filter((t) => {
        return (
          t.id.toLowerCase().includes(q) ||
          t.supplier.name.toLowerCase().includes(q) ||
          (t.po?.number.toLowerCase().includes(q) ?? false) ||
          (t.invoice?.number.toLowerCase().includes(q) ?? false) ||
          (t.po?.itemName.toLowerCase().includes(q) ?? false)
        );
      })
      .slice(0, 6);
  }, [searchQuery, transactions]);

  const openAlerts = useMemo(
    () =>
      transactions.filter(
        (t) => t.analysis.isFlagged && t.resolutionStatus !== "Resolved"
      ),
    [transactions]
  );

  const meta = SECTION_TITLES[activeSection];

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-[#BDCEDB] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 shadow-2xs">
      {/* Left: Mobile Trigger + Page Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 rounded-lg text-[#172D46] hover:bg-[#D4E0E8]/60 transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <h1 className="text-[16px] sm:text-[18px] font-semibold text-[#172D46] truncate">
            {meta.title}
          </h1>
          <p className="hidden sm:block text-[12px] text-[#5B6F82] truncate">
            {meta.subtitle}
          </p>
        </div>
      </div>

      {/* Right: Search + Notifications + Profile */}
      <div className="flex items-center gap-3 shrink-0">
        {/* Global Search */}
        <div ref={searchRef} className="relative hidden md:block w-64 lg:w-80">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-[#5B6F82] absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Search PO, Invoice, Supplier..."
              aria-label="Search transactions by PO, Invoice, or Supplier"
              className="w-full pl-9 pr-8 py-1.5 text-[13px] bg-[#EAF0F4] border border-[#C2D2DF] rounded-lg text-[#172D46] placeholder-[#5B6F82] focus:outline-none focus:bg-white focus:border-[#345875] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 text-[#5B6F82] hover:text-[#172D46]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {searchFocused && searchQuery.trim().length > 0 && (
            <div className="absolute right-0 mt-1.5 w-96 bg-white border border-[#BDCEDB] rounded-xl shadow-lg overflow-hidden z-40">
              <div className="px-3.5 py-2 bg-[#EAF0F4] border-b border-[#C2D2DF] flex items-center justify-between text-[11px] font-medium text-[#5B6F82]">
                <span>Matching Records ({searchResults.length})</span>
                <button
                  type="button"
                  onClick={() => {
                    setSearchFocused(false);
                    navigateTo("transactions");
                  }}
                  className="text-[#345875] font-semibold hover:underline cursor-pointer"
                >
                  Open Ledger
                </button>
              </div>
              {searchResults.length === 0 ? (
                <div className="px-4 py-4 text-[13px] text-[#5B6F82]">
                  No transactions match "{searchQuery}".
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                  {searchResults.map((tx) => (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => {
                        setSearchFocused(false);
                        setSearchQuery("");
                        navigateTo("matching", { transactionId: tx.id });
                      }}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-[#EAF0F4] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium text-[#172D46] font-mono">
                          {tx.id} · {tx.invoice?.number ?? "No Invoice"}
                        </div>
                        <div className="text-[12px] text-[#5B6F82] truncate">
                          {tx.supplier.name} · {tx.po?.itemName ?? "N/A"}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div
                          className={`text-[12px] font-semibold tabular-nums ${
                            tx.activeExposure > 0
                              ? "text-[#964950]"
                              : "text-[#2A635D]"
                          }`}
                        >
                          {tx.activeExposure > 0
                            ? formatINR(tx.activeExposure)
                            : "Matched"}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Notifications */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="View discrepancy alerts"
            className="relative p-2 rounded-lg text-[#172D46] hover:bg-[#EAF0F4] border border-transparent hover:border-[#C2D2DF] transition-colors cursor-pointer"
          >
            <Bell className="w-4.5 h-4.5" />
            {openAlerts.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#B9656D] text-white text-[10px] font-mono font-semibold flex items-center justify-center tabular-nums">
                {openAlerts.length}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-[#BDCEDB] rounded-xl shadow-lg overflow-hidden z-40">
              <div className="px-4 py-3 border-b border-[#C2D2DF] flex items-center justify-between bg-[#EAF0F4]">
                <span className="text-[13px] font-semibold text-[#172D46]">
                  Active Discrepancy Alerts ({openAlerts.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    navigateTo("resolution");
                  }}
                  className="text-[12px] font-semibold text-[#345875] hover:underline cursor-pointer"
                >
                  Resolution Centre
                </button>
              </div>
              {openAlerts.length === 0 ? (
                <div className="px-4 py-6 text-center text-[13px] text-[#5B6F82]">
                  All flagged transactions have been resolved.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                  {openAlerts.map((tx) => (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigateTo("resolution", { transactionId: tx.id });
                      }}
                      className="w-full px-4 py-3 text-left hover:bg-[#EAF0F4] transition-colors flex items-start gap-3 cursor-pointer"
                    >
                      <AlertTriangle className="w-4 h-4 text-[#B9656D] shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-medium text-[#172D46] font-mono">
                            {tx.id}
                          </span>
                          <span className="text-[12px] font-semibold text-[#964950] font-mono tabular-nums">
                            {formatINR(tx.activeExposure)}
                          </span>
                        </div>
                        <p className="text-[12px] text-[#5B6F82] truncate">
                          {tx.supplier.name}
                        </p>
                        <p className="text-[11.5px] text-[#172D46] mt-0.5 truncate">
                          {tx.analysis.discrepancies
                            .map((d) => d.label)
                            .join(" · ")}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Profile Area */}
        <div className="flex items-center gap-2.5 pl-3 border-l border-[#C2D2DF]">
          {!avatarError ? (
            <img
              src="/src/assets/images/avatar_procurement_lead_1796667167174.jpg"
              alt="Priya Nair, Procurement Lead"
              referrerPolicy="no-referrer"
              onError={() => setAvatarError(true)}
              className="w-8 h-8 rounded-full object-cover border border-[#BDCEDB] shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-[#172D46] text-white text-xs font-semibold flex items-center justify-center shrink-0">
              PN
            </div>
          )}
          <div className="hidden sm:block leading-tight">
            <div className="text-[13px] font-semibold text-[#172D46] whitespace-nowrap">
              Priya Nair
            </div>
            <div className="text-[11px] text-[#5B6F82] whitespace-nowrap">
              Procurement Lead
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

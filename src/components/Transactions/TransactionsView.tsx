import React, { useMemo, useState } from "react";
import { ArrowUpDown, Filter, Search, X } from "lucide-react";
import { useProcurement } from "../../context/ProcurementContext";
import {
  DiscrepancyType,
  ResolutionStatus,
  SupplierId,
} from "../../types/procurement";
import {
  formatDateShort,
  formatINR,
  formatNumber,
} from "../../utils/formatters";
import { DISCREPANCY_LABELS } from "../../utils/matchingEngine";
import { StatusLabel } from "../Common/StatusIndicator";

export const TransactionsView: React.FC = () => {
  const { transactions, suppliers, navigateTo } = useProcurement();

  const [search, setSearch] = useState("");
  const [supplierFilter, setSupplierFilter] = useState<"ALL" | SupplierId>("ALL");
  const [verificationFilter, setVerificationFilter] = useState<
    "ALL" | "MATCHED" | "FLAGGED"
  >("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | ResolutionStatus>("ALL");
  const [discrepancyFilter, setDiscrepancyFilter] = useState<
    "ALL" | DiscrepancyType
  >("ALL");
  const [sortAsc, setSortAsc] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();

    const list = transactions.filter((tx) => {
      if (supplierFilter !== "ALL" && tx.supplierId !== supplierFilter) {
        return false;
      }
      if (verificationFilter === "MATCHED" && tx.analysis.isFlagged) {
        return false;
      }
      if (verificationFilter === "FLAGGED" && !tx.analysis.isFlagged) {
        return false;
      }
      if (statusFilter !== "ALL" && tx.resolutionStatus !== statusFilter) {
        return false;
      }
      if (
        discrepancyFilter !== "ALL" &&
        !tx.analysis.discrepancyTypes.includes(discrepancyFilter)
      ) {
        return false;
      }

      if (q) {
        const matchesQuery =
          tx.id.toLowerCase().includes(q) ||
          tx.supplier.name.toLowerCase().includes(q) ||
          (tx.po?.number.toLowerCase().includes(q) ?? false) ||
          (tx.invoice?.number.toLowerCase().includes(q) ?? false) ||
          (tx.grn?.number.toLowerCase().includes(q) ?? false) ||
          (tx.po?.itemName.toLowerCase().includes(q) ?? false) ||
          (tx.po?.itemCode.toLowerCase().includes(q) ?? false);
        if (!matchesQuery) return false;
      }
      return true;
    });

    return list.sort((a, b) =>
      sortAsc ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)
    );
  }, [
    transactions,
    search,
    supplierFilter,
    verificationFilter,
    statusFilter,
    discrepancyFilter,
    sortAsc,
  ]);

  const displayedRows = showAll
    ? filteredTransactions
    : filteredTransactions.slice(0, 15);

  const hasActiveFilters =
    search.trim() !== "" ||
    supplierFilter !== "ALL" ||
    verificationFilter !== "ALL" ||
    statusFilter !== "ALL" ||
    discrepancyFilter !== "ALL";

  const clearFilters = () => {
    setSearch("");
    setSupplierFilter("ALL");
    setVerificationFilter("ALL");
    setStatusFilter("ALL");
    setDiscrepancyFilter("ALL");
  };

  return (
    <div className="space-y-5">
      {/* Search and Filter Controls */}
      <section className="bg-white rounded-xl border border-[#BFCFD9] shadow-sm p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#5B6F82] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search TXN ID, PO, Invoice, GRN, SKU, or Supplier..."
              aria-label="Filter transactions"
              className="w-full pl-9 pr-8 py-2 text-[13px] bg-[#EAF0F4] border border-[#C2D2DF] rounded-lg text-[#172D46] placeholder-[#5B6F82] focus:outline-none focus:bg-white focus:border-[#345875]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5B6F82] hover:text-[#172D46]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Segmented Verification Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 bg-[#EAF0F4] rounded-lg border border-[#C2D2DF]">
              {(["ALL", "FLAGGED", "MATCHED"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setVerificationFilter(mode)}
                  className={`px-3 py-1 rounded-md text-[12px] font-medium transition-colors cursor-pointer ${
                    verificationFilter === mode
                      ? "bg-[#345875] text-white shadow-xs"
                      : "text-[#5B6F82] hover:text-[#172D46]"
                  }`}
                >
                  {mode === "ALL"
                    ? "All Records"
                    : mode === "FLAGGED"
                    ? "Flagged Only"
                    : "Matched Only"}
                </button>
              ))}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="px-3 py-1.5 text-[12px] font-semibold text-[#345875] hover:text-[#172D46] hover:underline cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>

        {/* Secondary Filter Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-[#E4ECF2]">
          <div>
            <label className="block text-[11px] font-medium text-[#5B6F82] mb-1">
              Supplier
            </label>
            <select
              value={supplierFilter}
              onChange={(e) =>
                setSupplierFilter(e.target.value as "ALL" | SupplierId)
              }
              className="w-full px-3 py-1.5 text-[13px] bg-[#EAF0F4] border border-[#C2D2DF] rounded-lg text-[#172D46] focus:outline-none focus:border-[#345875]"
            >
              <option value="ALL">All Suppliers (3)</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#5B6F82] mb-1">
              Discrepancy Type
            </label>
            <select
              value={discrepancyFilter}
              onChange={(e) =>
                setDiscrepancyFilter(
                  e.target.value as "ALL" | DiscrepancyType
                )
              }
              className="w-full px-3 py-1.5 text-[13px] bg-[#EAF0F4] border border-[#C2D2DF] rounded-lg text-[#172D46] focus:outline-none focus:border-[#345875]"
            >
              <option value="ALL">All Discrepancy Types</option>
              {(Object.keys(DISCREPANCY_LABELS) as DiscrepancyType[]).map(
                (key) => (
                  <option key={key} value={key}>
                    {DISCREPANCY_LABELS[key]}
                  </option>
                )
              )}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#5B6F82] mb-1">
              Resolution Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "ALL" | ResolutionStatus)
              }
              className="w-full px-3 py-1.5 text-[13px] bg-[#EAF0F4] border border-[#C2D2DF] rounded-lg text-[#172D46] focus:outline-none focus:border-[#345875]"
            >
              <option value="ALL">All Statuses</option>
              <option value="Matched">Matched</option>
              <option value="Open">Flagged · Open</option>
              <option value="Under Review">Under Review</option>
              <option value="Awaiting Supplier Clarification">
                Awaiting Supplier Clarification
              </option>
              <option value="Resolved">Resolved</option>
            </select>
          </div>
        </div>
      </section>

      {/* Transactions Data Grid */}
      <section className="bg-white rounded-xl border border-[#BFCFD9] shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#D2DFE9] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-[13px] text-[#5B6F82]">
            <Filter className="w-4 h-4 text-[#345875]" />
            <span>
              Showing{" "}
              <strong className="text-[#172D46] tabular-nums">
                {displayedRows.length}
              </strong>{" "}
              of{" "}
              <strong className="text-[#172D46] tabular-nums">
                {filteredTransactions.length}
              </strong>{" "}
              matching transactions · DEMO DATA
            </span>
          </div>

          <button
            type="button"
            onClick={() => setSortAsc((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#172D46] hover:text-[#345875] cursor-pointer"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span>Date: {sortAsc ? "Oldest First" : "Newest First"}</span>
          </button>
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <p className="text-[14px] font-medium text-[#172D46]">
              No procurement transactions match your active filters.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-3 px-4 py-2 rounded-lg text-[13px] font-medium text-white bg-[#345875] hover:bg-[#294760] cursor-pointer"
            >
              Clear All Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#C2D2DF] bg-[#EAF0F4] text-[11.5px] font-semibold text-[#5B6F82]">
                  <th className="py-2.5 px-4">Transaction</th>
                  <th className="py-2.5 px-4">Supplier</th>
                  <th className="py-2.5 px-4">PO Number</th>
                  <th className="py-2.5 px-4">Invoice Number</th>
                  <th className="py-2.5 px-4 text-right">Qty (PO / Inv / GRN)</th>
                  <th className="py-2.5 px-4 text-right">PO Amount</th>
                  <th className="py-2.5 px-4 text-right">Invoiced</th>
                  <th className="py-2.5 px-4 text-right">Exposure</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EEF3] text-[13px]">
                {displayedRows.map((tx) => (
                  <tr
                    key={tx.id}
                    className="hover:bg-[#EAF0F4]/75 transition-colors"
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono font-medium text-[#172D46]">
                        {tx.id}
                      </div>
                      <div className="text-[11.5px] text-[#5B6F82]">
                        {formatDateShort(tx.date)}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#172D46] max-w-[170px] truncate">
                        {tx.supplier.name}
                      </div>
                      <div className="text-[11.5px] text-[#5B6F82] truncate max-w-[170px]">
                        {tx.po?.itemName ?? tx.invoice?.itemName ?? "—"}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[12.5px] text-[#172D46] whitespace-nowrap">
                      {tx.po?.number ?? "MISSING"}
                    </td>
                    <td className="py-3 px-4 font-mono text-[12.5px] text-[#172D46] whitespace-nowrap">
                      {tx.invoice?.number ?? "MISSING"}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[12.5px] whitespace-nowrap text-[#172D46]">
                      <span>{formatNumber(tx.po?.quantity ?? 0)}</span>
                      <span className="text-[#BDCEDB] mx-1">/</span>
                      <span>{formatNumber(tx.invoice?.quantity ?? 0)}</span>
                      <span className="text-[#BDCEDB] mx-1">/</span>
                      <span
                        className={
                          !tx.grn ? "text-[#964950] font-semibold" : ""
                        }
                      >
                        {tx.grn ? formatNumber(tx.grn.receivedQuantity) : "MISS"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#172D46] whitespace-nowrap">
                      {formatINR(tx.analysis.poAmount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#172D46] whitespace-nowrap">
                      {formatINR(tx.analysis.invoicedAmount)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                        tx.activeExposure > 0
                          ? "text-[#964950]"
                          : "text-[#5B6F82]"
                      }`}
                    >
                      {formatINR(tx.activeExposure)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusLabel status={tx.resolutionStatus} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          navigateTo("matching", { transactionId: tx.id })
                        }
                        className="text-[12.5px] font-semibold text-[#345875] hover:text-[#172D46] hover:underline cursor-pointer"
                      >
                        Inspect
                      </button>
                      {tx.analysis.isFlagged && (
                        <>
                          <span className="text-[#BDCEDB] mx-1.5">|</span>
                          <button
                            type="button"
                            onClick={() =>
                              navigateTo("resolution", { transactionId: tx.id })
                            }
                            className="text-[12.5px] font-semibold text-[#172D46] hover:text-[#345875] hover:underline cursor-pointer"
                          >
                            Resolve
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {filteredTransactions.length > 15 && (
          <div className="px-5 py-3 border-t border-[#E4ECF2] flex items-center justify-between bg-[#EAF0F4]/65">
            <span className="text-[12px] text-[#5B6F82]">
              {showAll
                ? `Displaying all ${filteredTransactions.length} transactions`
                : `Displaying top 15 of ${filteredTransactions.length} transactions`}
            </span>
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="px-3.5 py-1.5 rounded-lg text-[12.5px] font-semibold text-[#345875] bg-white border border-[#BDCEDB] hover:bg-[#EAF0F4] cursor-pointer"
            >
              {showAll
                ? "Show Recent 15"
                : `Show All ${filteredTransactions.length} Transactions`}
            </button>
          </div>
        )}
      </section>
    </div>
  );
};

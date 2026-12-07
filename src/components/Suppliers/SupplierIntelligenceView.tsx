import React, { useMemo } from "react";
import {
  Bot,
  CheckCircle2,
  FileSearch,
  Info,
  ShieldAlert,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useProcurement } from "../../context/ProcurementContext";
import {
  formatDateShort,
  formatINR,
  formatNumber,
  formatPercent,
} from "../../utils/formatters";
import { PriorityLabel, StatusLabel } from "../Common/StatusIndicator";

export const SupplierIntelligenceView: React.FC = () => {
  const {
    supplierRiskDna,
    transactions,
    selectedSupplierId,
    setSelectedSupplierId,
    navigateTo,
  } = useProcurement();

  const selectedDna = useMemo(
    () =>
      supplierRiskDna.find((s) => s.supplier.id === selectedSupplierId) ??
      supplierRiskDna[1] ??
      supplierRiskDna[0],
    [supplierRiskDna, selectedSupplierId]
  );

  const selectedSupplierTransactions = useMemo(
    () =>
      transactions
        .filter((t) => t.supplierId === selectedDna.supplier.id)
        .sort((a, b) => {
          if (a.analysis.isFlagged !== b.analysis.isFlagged) {
            return a.analysis.isFlagged ? -1 : 1;
          }
          return b.date.localeCompare(a.date);
        }),
    [transactions, selectedDna.supplier.id]
  );

  const chartData = useMemo(
    () =>
      supplierRiskDna.map((s) => ({
        name: s.supplier.code,
        fullName: s.supplier.name,
        rate: Number(s.discrepancyRate.toFixed(1)),
        flagged: s.flaggedTransactions,
        total: s.totalTransactions,
      })),
    [supplierRiskDna]
  );

  return (
    <div className="space-y-6">
      {/* Governance / Neutrality Principle Note */}
      <div className="bg-white rounded-xl border border-[#BFCFD9] shadow-sm px-5 py-3.5 flex items-start gap-3">
        <Info className="w-4.5 h-4.5 text-[#345875] shrink-0 mt-0.5" />
        <p className="text-[13px] text-[#172D46]">
          <strong className="font-semibold text-[#172D46]">
            Supplier Risk DNA Methodology (DEMO DATA):
          </strong>{" "}
          Risk indicators reflect documented three-way matching variances (quantity, unit price, SKU, missing GRN, or duplicate invoice numbers). ProcureProof AI surfaces verifiable evidence for review and never assigns intent or labels any supplier dishonest.
        </p>
      </div>

      {/* 3 Supplier Risk DNA Profile Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {supplierRiskDna.map((dna) => {
          const isSelected = dna.supplier.id === selectedDna.supplier.id;
          return (
            <div
              key={dna.supplier.id}
              onClick={() => setSelectedSupplierId(dna.supplier.id)}
              className={`bg-white rounded-xl border transition-all p-5 flex flex-col justify-between cursor-pointer ${
                isSelected
                  ? "border-[#345875] ring-1 ring-[#345875] shadow-md"
                  : "border-[#BFCFD9] shadow-sm hover:border-[#345875]/60"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11.5px] font-mono text-[#5B6F82]">
                      {dna.supplier.code} · {dna.supplier.city}
                    </span>
                    <h2 className="text-[15.5px] font-semibold text-[#172D46] mt-0.5">
                      {dna.supplier.name}
                    </h2>
                    <p className="text-[12px] text-[#5B6F82]">
                      {dna.supplier.category}
                    </p>
                  </div>
                  <PriorityLabel priority={dna.reviewPriority} />
                </div>

                {/* Key Metrics Grid */}
                <div className="grid grid-cols-2 gap-3 mt-4 pt-4 border-t border-[#E4ECF2]">
                  <div>
                    <div className="text-[11.5px] text-[#5B6F82]">
                      Total Transactions
                    </div>
                    <div className="text-[20px] font-semibold text-[#172D46] tabular-nums">
                      {formatNumber(dna.totalTransactions)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11.5px] text-[#5B6F82]">
                      Flagged Transactions
                    </div>
                    <div
                      className={`text-[20px] font-semibold tabular-nums ${
                        dna.flaggedTransactions > 0
                          ? "text-[#964950]"
                          : "text-[#2A635D]"
                      }`}
                    >
                      {formatNumber(dna.flaggedTransactions)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11.5px] text-[#5B6F82]">
                      Discrepancy Rate
                    </div>
                    <div className="text-[18px] font-semibold font-mono tabular-nums text-[#172D46]">
                      {formatPercent(dna.discrepancyRate)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11.5px] text-[#5B6F82]">
                      Potential Exposure
                    </div>
                    <div className="text-[18px] font-semibold font-mono tabular-nums text-[#172D46]">
                      {formatINR(dna.potentialExposure)}
                    </div>
                  </div>
                </div>

                {/* Recurring Patterns */}
                <div className="mt-4 pt-3 border-t border-[#E4ECF2]">
                  <div className="text-[11.5px] font-semibold text-[#5B6F82] mb-1.5">
                    Recurring Discrepancy Patterns
                  </div>
                  {dna.recurringPatterns.length === 0 ? (
                    <p className="text-[12.5px] text-[#2A635D] flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#397F78] shrink-0" />
                      <span>Zero recurring variances observed</span>
                    </p>
                  ) : (
                    <ul className="space-y-1 text-[12.5px] text-[#172D46]">
                      {dna.recurringPatterns.map((p) => (
                        <li
                          key={p.type}
                          className="flex items-center justify-between"
                        >
                          <span>{p.label}</span>
                          <span className="font-mono text-[12px] text-[#5B6F82] tabular-nums">
                            {p.count} case{p.count > 1 ? "s" : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-[#E4ECF2] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedSupplierId(dna.supplier.id);
                  }}
                  className="text-[12.5px] font-semibold text-[#345875] hover:text-[#172D46] hover:underline cursor-pointer"
                >
                  {isSelected ? "Inspecting Evidence Below" : "Inspect Evidence"}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigateTo("copilot", { supplierId: dna.supplier.id });
                  }}
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#172D46] hover:text-[#345875] cursor-pointer"
                >
                  <Bot className="w-3.5 h-3.5 text-[#397F78]" />
                  <span>Ask Copilot</span>
                </button>
              </div>
            </div>
          );
        })}
      </section>

      {/* Comparative Chart & Selected Supplier Evidence Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Discrepancy Rate Comparison Chart */}
        <section className="lg:col-span-5 bg-white rounded-xl border border-[#BFCFD9] shadow-sm p-5">
          <h2 className="text-[16px] font-semibold text-[#172D46]">
            Discrepancy Rate by Supplier (%)
          </h2>
          <p className="text-[12.5px] text-[#5B6F82] mt-0.5 mb-4">
            Flagged transactions as a share of total audit volume
          </p>

          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#DDE6ED" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: "#5B6F82", fontSize: 12 }}
                  axisLine={{ stroke: "#BDCEDB" }}
                  tickLine={false}
                />
                <YAxis
                  unit="%"
                  domain={[0, 60]}
                  tick={{ fill: "#5B6F82", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => [`${value}%`, "Discrepancy Rate"]}
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#BDCEDB",
                    borderRadius: "8px",
                    fontSize: "12px",
                    color: "#172D46",
                  }}
                />
                <Bar dataKey="rate" radius={[4, 4, 0, 0]} maxBarSize={56}>
                  {chartData.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={
                        entry.rate >= 25
                          ? "#B9656D"
                          : entry.rate > 0
                          ? "#C39A59"
                          : "#397F78"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Evidence Behind Risk Indicators */}
        <section className="lg:col-span-7 bg-white rounded-xl border border-[#BFCFD9] shadow-sm p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#E4ECF2]">
            <div>
              <h2 className="text-[16px] font-semibold text-[#172D46]">
                Evidence Log: {selectedDna.supplier.name}
              </h2>
              <p className="text-[12.5px] text-[#5B6F82]">
                GSTIN: {selectedDna.supplier.gstin} · Terms: {selectedDna.supplier.paymentTerms} · Account Lead: {selectedDna.supplier.accountManager}
              </p>
            </div>
            <PriorityLabel priority={selectedDna.reviewPriority} />
          </div>

          <div className="mt-4 space-y-2">
            {selectedDna.evidenceSummary.map((line, i) => (
              <div
                key={i}
                className="flex items-start gap-2.5 text-[13px] text-[#172D46]"
              >
                <ShieldAlert className="w-4 h-4 text-[#345875] shrink-0 mt-0.5" />
                <span>{line}</span>
              </div>
            ))}
          </div>

          <div className="mt-5 pt-4 border-t border-[#E4ECF2]">
            <h3 className="text-[13.5px] font-semibold text-[#172D46] mb-3">
              Transaction History ({selectedSupplierTransactions.length} Records)
            </h3>
            <div className="overflow-x-auto max-h-64 overflow-y-auto border border-[#C2D2DF] rounded-lg">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-[#EAF0F4] border-b border-[#C2D2DF] text-[11.5px] font-semibold text-[#5B6F82]">
                  <tr>
                    <th className="py-2 px-3">ID / Date</th>
                    <th className="py-2 px-3">Verification Finding</th>
                    <th className="py-2 px-3 text-right">Exposure</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7EEF3] text-[12.5px]">
                  {selectedSupplierTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#EAF0F4]/75">
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-mono font-medium text-[#172D46]">
                          {tx.id}
                        </div>
                        <div className="text-[11px] text-[#5B6F82]">
                          {formatDateShort(tx.date)}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-[#172D46]">
                        {tx.analysis.isFlagged
                          ? tx.analysis.discrepancies
                              .map((d) => d.label)
                              .join(" + ")
                          : "Verified 3-Way Match"}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                          tx.activeExposure > 0
                            ? "text-[#964950] font-semibold"
                            : "text-[#5B6F82]"
                        }`}
                      >
                        {formatINR(tx.activeExposure)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <StatusLabel status={tx.resolutionStatus} />
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            navigateTo("matching", { transactionId: tx.id })
                          }
                          className="inline-flex items-center gap-1 text-[#345875] hover:text-[#172D46] hover:underline font-semibold cursor-pointer"
                        >
                          <FileSearch className="w-3.5 h-3.5" />
                          <span>Match</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

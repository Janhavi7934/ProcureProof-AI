import React, { useMemo } from "react";
import {
  AlertOctagon,
  CopyCheck,
  FileWarning,
  Info,
  ShieldCheck,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useProcurement } from "../../context/ProcurementContext";
import { formatINR, formatNumber, formatPercent } from "../../utils/formatters";
import { StatusLabel } from "../Common/StatusIndicator";

export const FinancialLeakageView: React.FC = () => {
  const {
    transactions,
    supplierRiskDna,
    portfolioSnapshot,
    navigateTo,
  } = useProcurement();

  const flaggedOpen = useMemo(
    () =>
      transactions
        .filter((t) => t.analysis.isFlagged && t.resolutionStatus !== "Resolved")
        .sort((a, b) => b.activeExposure - a.activeExposure),
    [transactions]
  );

  const monthlyTrendData = useMemo(() => {
    const monthBuckets = new Map<
      string,
      { monthKey: string; label: string; potentialExposure: number; confirmedLoss: number; invoicedVolume: number }
    >();

    const sorted = [...transactions].sort((a, b) =>
      a.date.localeCompare(b.date)
    );

    for (const tx of sorted) {
      const monthKey = tx.date.slice(0, 7);
      const dateObj = new Date(`${monthKey}-01`);
      const label = dateObj.toLocaleDateString("en-IN", {
        month: "short",
        year: "2-digit",
      });

      const current = monthBuckets.get(monthKey) ?? {
        monthKey,
        label,
        potentialExposure: 0,
        confirmedLoss: 0,
        invoicedVolume: 0,
      };

      current.potentialExposure += tx.activeExposure;
      current.confirmedLoss += tx.confirmedLoss;
      current.invoicedVolume += tx.analysis.invoicedAmount;
      monthBuckets.set(monthKey, current);
    }

    return Array.from(monthBuckets.values()).sort((a, b) =>
      a.monthKey.localeCompare(b.monthKey)
    );
  }, [transactions]);

  const supplierExposureData = useMemo(
    () =>
      supplierRiskDna.map((s) => ({
        name: s.supplier.code,
        exposure: s.potentialExposure,
        confirmedLoss: s.confirmedLoss,
      })),
    [supplierRiskDna]
  );

  return (
    <div className="space-y-6">
      {/* Distinction Banner: Potential Exposure vs Confirmed Financial Loss */}
      <div className="bg-white rounded-xl border border-[#BFCFD9] shadow-sm px-5 py-4 flex items-start gap-3">
        <Info className="w-4.5 h-4.5 text-[#345875] shrink-0 mt-0.5" />
        <div className="text-[13px] text-[#172D46] space-y-1">
          <p>
            <strong className="font-semibold text-[#172D46]">
              Pre-Payment Exposure vs. Confirmed Loss (No Double-Counting · DEMO DATA):
            </strong>{" "}
            Every flagged transaction is assigned to strictly one mutually exclusive exposure bucket (Overbilling, Duplicate Invoice, or Disputed/Missing Documentation). Total Potential Exposure ({formatINR(portfolioSnapshot.totalPotentialExposure)}) equals the exact sum of the three categories below.
          </p>
          <p className="text-[#5B6F82]">
            Confirmed Financial Loss ({formatINR(portfolioSnapshot.confirmedLoss)}) remains separate and updates only when an unrecovered loss is formally recorded upon case resolution.
          </p>
        </div>
      </div>

      {/* 4 Exposure Breakdown Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-[#BFCFD9] shadow-sm p-5">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[#5B6F82]">
              Potential Overbilling
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#C39A59]/18 flex items-center justify-center">
              <AlertOctagon className="w-4 h-4 text-[#C39A59]" />
            </div>
          </div>
          <div className="mt-3 text-[26px] font-semibold font-mono tabular-nums text-[#172D46]">
            {formatINR(portfolioSnapshot.overbillingExposure)}
          </div>
          <p className="mt-2 text-[12px] text-[#5B6F82]">
            Quantity & unit price variances above GRN × PO rate
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#BFCFD9] shadow-sm p-5">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[#5B6F82]">
              Duplicate Invoice Amounts
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#B9656D]/15 flex items-center justify-center">
              <CopyCheck className="w-4 h-4 text-[#B9656D]" />
            </div>
          </div>
          <div className="mt-3 text-[26px] font-semibold font-mono tabular-nums text-[#964950]">
            {formatINR(portfolioSnapshot.duplicateInvoiceExposure)}
          </div>
          <p className="mt-2 text-[12px] text-[#5B6F82]">
            Resubmitted invoice numbers blocked before payment
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#BFCFD9] shadow-sm p-5">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[#5B6F82]">
              Disputed & Unverified Docs
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#345875]/12 flex items-center justify-center">
              <FileWarning className="w-4 h-4 text-[#345875]" />
            </div>
          </div>
          <div className="mt-3 text-[26px] font-semibold font-mono tabular-nums text-[#172D46]">
            {formatINR(portfolioSnapshot.disputedUnverifiedExposure)}
          </div>
          <p className="mt-2 text-[12px] text-[#5B6F82]">
            Missing GRN & unauthorized SKU substitutions
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#BFCFD9] shadow-sm p-5">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[#5B6F82]">
              Confirmed Financial Loss
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#397F78]/15 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-[#397F78]" />
            </div>
          </div>
          <div className="mt-3 text-[26px] font-semibold font-mono tabular-nums text-[#2A635D]">
            {formatINR(portfolioSnapshot.confirmedLoss)}
          </div>
          <p className="mt-2 text-[12px] text-[#5B6F82] tabular-nums">
            Prevented via resolution:{" "}
            <span className="font-semibold text-[#172D46]">
              {formatINR(portfolioSnapshot.preventedExposure)}
            </span>
          </p>
        </div>
      </section>

      {/* Charts Row: Monthly Exposure Trend + Supplier-Wise Exposure */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white rounded-xl border border-[#BFCFD9] shadow-sm p-5 sm:p-6">
          <h2 className="text-[16px] font-semibold text-[#172D46]">
            Financial Exposure Trend (Jul – Dec 2026)
          </h2>
          <p className="text-[12.5px] text-[#5B6F82] mt-0.5 mb-4">
            Monthly pre-payment exposure detected vs. confirmed financial loss
          </p>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={monthlyTrendData}
                margin={{ top: 10, right: 16, left: 8, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="exposureArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#C39A59" stopOpacity={0.30} />
                    <stop offset="95%" stopColor="#C39A59" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#DDE6ED" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "#5B6F82", fontSize: 12 }}
                  axisLine={{ stroke: "#BDCEDB" }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(val: number) =>
                    val >= 1000 ? `₹${Math.round(val / 1000)}k` : `₹${val}`
                  }
                  tick={{ fill: "#5B6F82", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => formatINR(Number(value ?? 0))}
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#BDCEDB",
                    borderRadius: "8px",
                    fontSize: "12px",
                    color: "#172D46",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="potentialExposure"
                  name="Potential Exposure"
                  stroke="#C39A59"
                  strokeWidth={2.5}
                  fill="url(#exposureArea)"
                />
                <Area
                  type="monotone"
                  dataKey="confirmedLoss"
                  name="Confirmed Loss"
                  stroke="#397F78"
                  strokeWidth={2.5}
                  fill="none"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white rounded-xl border border-[#BFCFD9] shadow-sm p-5 sm:p-6">
          <h2 className="text-[16px] font-semibold text-[#172D46]">
            Supplier-Wise Financial Exposure
          </h2>
          <p className="text-[12.5px] text-[#5B6F82] mt-0.5 mb-4">
            Concentration of active pre-payment exposure
          </p>

          <div className="h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={supplierExposureData}
                margin={{ top: 8, right: 12, left: 8, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#DDE6ED" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: "#5B6F82", fontSize: 12 }}
                  axisLine={{ stroke: "#BDCEDB" }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(val: number) =>
                    val >= 1000 ? `₹${Math.round(val / 1000)}k` : `₹${val}`
                  }
                  tick={{ fill: "#5B6F82", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => formatINR(Number(value ?? 0))}
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#BDCEDB",
                    borderRadius: "8px",
                    fontSize: "12px",
                    color: "#172D46",
                  }}
                />
                <Bar
                  dataKey="exposure"
                  name="Potential Exposure"
                  fill="#345875"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={56}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 pt-3 border-t border-[#E4ECF2] space-y-2 text-[12.5px]">
            {supplierRiskDna.map((s) => {
              const share =
                portfolioSnapshot.totalPotentialExposure > 0
                  ? (s.potentialExposure /
                      portfolioSnapshot.totalPotentialExposure) *
                    100
                  : 0;
              return (
                <div
                  key={s.supplier.id}
                  className="flex items-center justify-between"
                >
                  <span className="text-[#172D46] font-medium">
                    {s.supplier.name}
                  </span>
                  <span className="font-mono tabular-nums text-[#5B6F82]">
                    {formatINR(s.potentialExposure)} ({formatPercent(share)})
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Itemized Exposure Allocation Table */}
      <section className="bg-white rounded-xl border border-[#BFCFD9] shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-[#D2DFE9] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[#172D46]">
              Active Exposure Ledger ({formatNumber(flaggedOpen.length)} Open Exceptions)
            </h2>
            <p className="text-[12.5px] text-[#5B6F82]">
              Mutually exclusive exposure attribution totaling{" "}
              <strong className="font-mono text-[#172D46]">
                {formatINR(portfolioSnapshot.totalPotentialExposure)}
              </strong>
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#C2D2DF] bg-[#EAF0F4] text-[11.5px] font-semibold text-[#5B6F82]">
                <th className="py-2.5 px-4">Transaction</th>
                <th className="py-2.5 px-4">Supplier</th>
                <th className="py-2.5 px-4">Exposure Bucket</th>
                <th className="py-2.5 px-4">Discrepancy Basis</th>
                <th className="py-2.5 px-4 text-right">Potential Exposure</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7EEF3] text-[13px]">
              {flaggedOpen.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#5B6F82]">
                    All flagged exposure items have been resolved.
                  </td>
                </tr>
              ) : (
                flaggedOpen.map((tx) => {
                  const bucketLabel =
                    tx.analysis.exposureCategory === "overbilling"
                      ? "Potential Overbilling"
                      : tx.analysis.exposureCategory === "duplicate_invoice"
                      ? "Duplicate Invoice"
                      : "Disputed / Missing Doc";

                  return (
                    <tr key={tx.id} className="hover:bg-[#EAF0F4]/75">
                      <td className="py-3 px-4 font-mono font-medium text-[#172D46] whitespace-nowrap">
                        {tx.id}
                      </td>
                      <td className="py-3 px-4 text-[#172D46] whitespace-nowrap">
                        {tx.supplier.code}
                      </td>
                      <td className="py-3 px-4 text-[#172D46] whitespace-nowrap">
                        {bucketLabel}
                      </td>
                      <td className="py-3 px-4 text-[#5B6F82]">
                        {tx.analysis.discrepancies.map((d) => d.label).join(" + ")}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#964950] whitespace-nowrap">
                        {formatINR(tx.activeExposure)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusLabel status={tx.resolutionStatus} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            navigateTo("resolution", { transactionId: tx.id })
                          }
                          className="text-[12.5px] font-semibold text-[#345875] hover:text-[#172D46] hover:underline cursor-pointer"
                        >
                          Resolve Case
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

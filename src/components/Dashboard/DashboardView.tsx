import React, { useMemo } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  Download,
  FileCheck2,
  GitCompare,
  IndianRupee,
  Layers,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useProcurement } from "../../context/ProcurementContext";
import {
  downloadCsvFile,
  formatDateShort,
  formatINR,
  formatNumber,
  formatPercent,
} from "../../utils/formatters";
import { PriorityLabel, StatusLabel } from "../Common/StatusIndicator";

interface SparklineProps {
  values: number[];
  stroke: string;
  gradientId: string;
}

const SmoothSparkline: React.FC<SparklineProps> = ({
  values,
  stroke,
  gradientId,
}) => {
  const width = 104;
  const height = 34;
  const padX = 3;
  const padY = 5;

  const { linePath, areaPath } = useMemo(() => {
    const ptsSource = values.length >= 2 ? values : [0, 0];
    const min = Math.min(...ptsSource);
    const max = Math.max(...ptsSource);
    const range = max - min || 1;
    const innerW = width - padX * 2;
    const innerH = height - padY * 2;

    const coords = ptsSource.map((val, idx) => {
      const x = padX + (idx / (ptsSource.length - 1)) * innerW;
      const y = padY + innerH - ((val - min) / range) * innerH;
      return { x, y };
    });

    let d = `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`;
    for (let i = 0; i < coords.length - 1; i++) {
      const p0 = coords[i];
      const p1 = coords[i + 1];
      const cpX = (p0.x + p1.x) / 2;
      d += ` C ${cpX.toFixed(2)} ${p0.y.toFixed(2)}, ${cpX.toFixed(2)} ${p1.y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
    }

    const last = coords[coords.length - 1];
    const first = coords[0];
    const area = `${d} L ${last.x.toFixed(2)} ${height} L ${first.x.toFixed(2)} ${height} Z`;

    return { linePath: d, areaPath: area };
  }, [values]);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-[104px] h-[34px] shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity={0.28} />
          <stop offset="100%" stopColor={stroke} stopOpacity={0.0} />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradientId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export const DashboardView: React.FC = () => {
  const {
    transactions,
    supplierRiskDna,
    portfolioSnapshot,
    navigateTo,
  } = useProcurement();

  const recentTransactions = useMemo(
    () =>
      [...transactions]
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 7),
    [transactions]
  );

  const openAlerts = useMemo(
    () =>
      transactions
        .filter((t) => t.analysis.isFlagged && t.resolutionStatus !== "Resolved")
        .sort((a, b) => b.activeExposure - a.activeExposure)
        .slice(0, 5),
    [transactions]
  );

  // Historical monthly series computed directly from transaction records
  const kpiSparklines = useMemo(() => {
    const monthly = new Map<
      string,
      { total: number; matched: number; flagged: number; exposure: number }
    >();

    for (const tx of transactions) {
      const monthKey = tx.date.slice(0, 7);
      const entry = monthly.get(monthKey) ?? {
        total: 0,
        matched: 0,
        flagged: 0,
        exposure: 0,
      };
      entry.total += 1;
      if (tx.analysis.isFlagged) {
        entry.flagged += 1;
      } else {
        entry.matched += 1;
      }
      entry.exposure += tx.activeExposure;
      monthly.set(monthKey, entry);
    }

    const ordered = Array.from(monthly.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, val]) => val);

    return {
      totalSeries: ordered.map((m) => m.total),
      matchedSeries: ordered.map((m) => m.matched),
      flaggedSeries: ordered.map((m) => m.flagged),
      exposureSeries: ordered.map((m) => m.exposure),
    };
  }, [transactions]);

  const exposureChartData = useMemo(() => {
    return supplierRiskDna.map((s) => {
      const supTxns = transactions.filter(
        (t) => t.supplierId === s.supplier.id && t.resolutionStatus !== "Resolved"
      );
      const overbilling = supTxns
        .filter((t) => t.analysis.exposureCategory === "overbilling")
        .reduce((sum, t) => sum + t.activeExposure, 0);
      const duplicate = supTxns
        .filter((t) => t.analysis.exposureCategory === "duplicate_invoice")
        .reduce((sum, t) => sum + t.activeExposure, 0);
      const disputed = supTxns
        .filter((t) => t.analysis.exposureCategory === "disputed_unverified")
        .reduce((sum, t) => sum + t.activeExposure, 0);

      return {
        name: s.supplier.code,
        fullName: s.supplier.name,
        Overbilling: overbilling,
        "Duplicate Invoice": duplicate,
        "Missing Doc / SKU": disputed,
      };
    });
  }, [supplierRiskDna, transactions]);

  const matchRate =
    portfolioSnapshot.totalTransactions > 0
      ? (portfolioSnapshot.matchedTransactions /
          portfolioSnapshot.totalTransactions) *
        100
      : 0;

  const handleQuickExport = () => {
    const headers = [
      "Transaction ID",
      "Date",
      "Supplier",
      "PO Number",
      "Invoice Number",
      "PO Amount (INR)",
      "Invoice Amount (INR)",
      "Potential Exposure (INR)",
      "Confirmed Loss (INR)",
      "Status",
    ];
    const rows = transactions.map((t) => [
      t.id,
      t.date,
      t.supplier.name,
      t.po?.number ?? "MISSING",
      t.invoice?.number ?? "MISSING",
      t.analysis.poAmount,
      t.analysis.invoicedAmount,
      t.activeExposure,
      t.confirmedLoss,
      t.resolutionStatus,
    ]);
    downloadCsvFile("procureproof-summary-demo.csv", [headers, ...rows]);
  };

  return (
    <div className="space-y-6">
      {/* Context Strip & Quick Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="text-[13px] text-[#172D46]">
          <span className="font-semibold text-[#172D46]">DEMO DATA</span>
          <span className="mx-2 text-[#5B6F82]" aria-hidden="true">·</span>
          <span>
            3 Suppliers · {formatNumber(portfolioSnapshot.totalTransactions)}{" "}
            Procurement Records · Pre-Payment Audit Active
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigateTo("matching", { transactionId: "TXN-2026-1046" })}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-medium text-white bg-[#345875] hover:bg-[#294760] shadow-xs transition-colors whitespace-nowrap cursor-pointer"
          >
            <GitCompare className="w-4 h-4" />
            <span>Run 3-Way Match</span>
          </button>
          <button
            type="button"
            onClick={() => navigateTo("resolution")}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-[13px] font-medium text-[#172D46] bg-white border border-[#BDCEDB] hover:bg-[#EAF0F4] shadow-2xs transition-colors whitespace-nowrap cursor-pointer"
          >
            <FileCheck2 className="w-4 h-4 text-[#345875]" />
            <span>Resolution Centre</span>
          </button>
          <button
            type="button"
            onClick={() => navigateTo("copilot")}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-[13px] font-medium text-[#172D46] bg-white border border-[#BDCEDB] hover:bg-[#EAF0F4] shadow-2xs transition-colors whitespace-nowrap cursor-pointer"
          >
            <Bot className="w-4 h-4 text-[#397F78]" />
            <span>Ask Copilot</span>
          </button>
          <button
            type="button"
            onClick={handleQuickExport}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-[13px] font-medium text-[#172D46] bg-white border border-[#BDCEDB] hover:bg-[#EAF0F4] shadow-2xs transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#5B6F82]" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* 4 Summary KPI Cards — Steel Sapphire (#345875) with smooth curved sparklines */}
      <section aria-label="Procurement Summary Metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#345875] rounded-xl border border-[#284760] shadow-sm p-5 text-white transition-shadow hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[#D4E0E8]">
              Total Transactions
            </span>
            <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
              <Layers className="w-4 h-4 text-[#D4E0E8]" />
            </div>
          </div>
          <div className="mt-3 flex items-end justify-between gap-3">
            <div className="text-[28px] font-semibold text-white tabular-nums leading-none">
              {formatNumber(portfolioSnapshot.totalTransactions)}
            </div>
            <SmoothSparkline
              values={kpiSparklines.totalSeries}
              stroke="#D4E0E8"
              gradientId="kpiSparkTotal"
            />
          </div>
          <p className="mt-2.5 text-[12px] text-[#C6D6E2]">
            DEMO DATA · Across {supplierRiskDna.length} active suppliers
          </p>
        </div>

        <div className="bg-[#345875] rounded-xl border border-[#284760] shadow-sm p-5 text-white transition-shadow hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[#D4E0E8]">
              Matched Transactions
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#397F78]/35 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4 text-[#79C7BF]" />
            </div>
          </div>
          <div className="mt-3 flex items-end justify-between gap-3">
            <div className="text-[28px] font-semibold text-white tabular-nums leading-none">
              {formatNumber(portfolioSnapshot.matchedTransactions)}
            </div>
            <SmoothSparkline
              values={kpiSparklines.matchedSeries}
              stroke="#6FC7BE"
              gradientId="kpiSparkMatched"
            />
          </div>
          <p className="mt-2.5 text-[12px] text-[#C6D6E2] tabular-nums">
            {formatPercent(matchRate)} 3-way verified match rate
          </p>
        </div>

        <div className="bg-[#345875] rounded-xl border border-[#284760] shadow-sm p-5 text-white transition-shadow hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[#D4E0E8]">
              Flagged Transactions
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#B9656D]/35 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4 text-[#E6A3AA]" />
            </div>
          </div>
          <div className="mt-3 flex items-end justify-between gap-3">
            <div className="text-[28px] font-semibold text-white tabular-nums leading-none">
              {formatNumber(portfolioSnapshot.flaggedTransactions)}
            </div>
            <SmoothSparkline
              values={kpiSparklines.flaggedSeries}
              stroke="#E29AA1"
              gradientId="kpiSparkFlagged"
            />
          </div>
          <p className="mt-2.5 text-[12px] text-[#C6D6E2] tabular-nums">
            {portfolioSnapshot.openFlaggedTransactions} active awaiting review
          </p>
        </div>

        <div className="bg-[#345875] rounded-xl border border-[#284760] shadow-sm p-5 text-white transition-shadow hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[#D4E0E8]">
              Potential Financial Exposure
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#C39A59]/30 flex items-center justify-center">
              <IndianRupee className="w-4 h-4 text-[#E6C58E]" />
            </div>
          </div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <div className="text-[26px] font-semibold text-white font-mono tabular-nums leading-none">
              {formatINR(portfolioSnapshot.totalPotentialExposure)}
            </div>
            <SmoothSparkline
              values={kpiSparklines.exposureSeries}
              stroke="#E0BE86"
              gradientId="kpiSparkExposure"
            />
          </div>
          <p className="mt-2.5 text-[12px] text-[#C6D6E2] tabular-nums">
            Pre-payment exposure · Confirmed loss:{" "}
            <span className="font-semibold text-[#84D5CD]">
              {formatINR(portfolioSnapshot.confirmedLoss)}
            </span>
          </p>
        </div>
      </section>

      {/* Middle Row: Financial Exposure Chart & Supplier Discrepancy Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Financial Exposure Chart */}
        <section className="lg:col-span-7 bg-white rounded-xl border border-[#CEDBE5] shadow-sm p-5 sm:p-6 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-[16px] font-semibold text-[#172D46]">
                Financial Exposure by Supplier & Risk Category
              </h2>
              <p className="text-[12.5px] text-[#5B6F82] mt-0.5">
                Active pre-payment exposure under review (no double-counting)
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateTo("leakage")}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#345875] hover:text-[#172D46] hover:underline whitespace-nowrap cursor-pointer"
            >
              <span>Leakage Radar</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={exposureChartData}
                margin={{ top: 8, right: 16, left: 8, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="2 4" stroke="#E4ECF3" strokeWidth={0.75} strokeOpacity={0.85} vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: "#5B6F82", fontSize: 12 }}
                  axisLine={{ stroke: "#DCE6EE", strokeWidth: 0.75 }}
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
                <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                <Bar
                  dataKey="Overbilling"
                  stackId="exposure"
                  fill="#C39A59"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="Duplicate Invoice"
                  stackId="exposure"
                  fill="#B9656D"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="Missing Doc / SKU"
                  stackId="exposure"
                  fill="#397F78"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Supplier Discrepancy Overview */}
        <section className="lg:col-span-5 bg-white rounded-xl border border-[#CEDBE5] shadow-sm p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-[16px] font-semibold text-[#172D46]">
                Supplier Discrepancy Overview
              </h2>
              <p className="text-[12.5px] text-[#5B6F82] mt-0.5">
                Historical audit performance · DEMO DATA
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateTo("suppliers")}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#345875] hover:text-[#172D46] hover:underline whitespace-nowrap cursor-pointer"
            >
              <span>Risk DNA</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-[#ECF2F7] flex-1">
            {supplierRiskDna.map((item) => (
              <div
                key={item.supplier.id}
                className="py-3.5 first:pt-1 last:pb-1 flex flex-col gap-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        navigateTo("suppliers", { supplierId: item.supplier.id })
                      }
                      className="text-[13.5px] font-semibold text-[#172D46] hover:text-[#345875] text-left truncate block cursor-pointer"
                    >
                      {item.supplier.name}
                    </button>
                    <p className="text-[12px] text-[#5B6F82] mt-0.5 tabular-nums">
                      {item.totalTransactions} txns · {item.flaggedTransactions}{" "}
                      flagged ·{" "}
                      <span className="font-semibold text-[#172D46]">
                        {formatPercent(item.discrepancyRate)}
                      </span>{" "}
                      rate
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <PriorityLabel priority={item.reviewPriority} />
                    <div className="text-[12.5px] font-semibold font-mono tabular-nums text-[#172D46] mt-0.5">
                      {formatINR(item.potentialExposure)}
                    </div>
                  </div>
                </div>

                {/* Proportional Discrepancy Bar */}
                <div className="w-full h-1.5 bg-[#E6EDF2] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      item.discrepancyRate >= 25
                        ? "bg-[#B9656D]"
                        : item.discrepancyRate > 0
                        ? "bg-[#C39A59]"
                        : "bg-[#397F78]"
                    }`}
                    style={{
                      width: `${Math.max(item.discrepancyRate, 3)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Bottom Row: Recent Transactions Table & Recent Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Recent Transactions */}
        <section className="xl:col-span-8 bg-white rounded-xl border border-[#CEDBE5] shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E3ECF3] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-[16px] font-semibold text-[#172D46]">
                Recent Transactions
              </h2>
              <p className="text-[12.5px] text-[#5B6F82]">
                Click any transaction to inspect 3-way PO / Invoice / GRN matching
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateTo("transactions")}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#345875] hover:text-[#172D46] hover:underline whitespace-nowrap cursor-pointer"
            >
              <span>View All ({portfolioSnapshot.totalTransactions})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DCE6EE] bg-[#EAF0F4] text-[11.5px] font-semibold text-[#5B6F82]">
                  <th className="py-2.5 px-4">Transaction / Date</th>
                  <th className="py-2.5 px-4">Supplier</th>
                  <th className="py-2.5 px-4">Scenario / Issue</th>
                  <th className="py-2.5 px-4 text-right">Invoiced</th>
                  <th className="py-2.5 px-4 text-right">Exposure</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F7] text-[13px]">
                {recentTransactions.map((tx) => (
                  <tr
                    key={tx.id}
                    onClick={() =>
                      navigateTo("matching", { transactionId: tx.id })
                    }
                    className="hover:bg-[#EAF0F4]/75 transition-colors cursor-pointer"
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
                      <div className="font-medium text-[#172D46] truncate max-w-[180px]">
                        {tx.supplier.code}
                      </div>
                      <div className="text-[11.5px] text-[#5B6F82] font-mono">
                        {tx.invoice?.number ?? "No Invoice"}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-[#172D46] max-w-[210px] truncate">
                        {tx.analysis.isFlagged
                          ? tx.analysis.discrepancies
                              .map((d) => d.label)
                              .join(" + ")
                          : "3-Way Match Verified"}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#172D46] whitespace-nowrap">
                      {formatINR(tx.analysis.invoicedAmount)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap font-semibold ${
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Recent Alerts */}
        <section className="xl:col-span-4 bg-white rounded-xl border border-[#CEDBE5] shadow-sm p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-[#ECF2F7]">
            <div>
              <h2 className="text-[16px] font-semibold text-[#172D46]">
                Recent Alerts
              </h2>
              <p className="text-[12.5px] text-[#5B6F82]">
                Priority pre-payment exceptions
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateTo("resolution")}
              className="text-[12.5px] font-semibold text-[#345875] hover:text-[#172D46] hover:underline whitespace-nowrap cursor-pointer"
            >
              Manage
            </button>
          </div>

          {openAlerts.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
              <CheckCircle2 className="w-8 h-8 text-[#397F78] mb-2" />
              <p className="text-[13.5px] font-medium text-[#172D46]">
                No open discrepancy alerts
              </p>
              <p className="text-[12px] text-[#5B6F82] mt-1">
                All flagged items have been marked resolved.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EDF2F7] flex-1">
              {openAlerts.map((tx) => (
                <div key={tx.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[12.5px] font-semibold text-[#172D46]">
                      {tx.id} · {tx.supplier.code}
                    </span>
                    <span className="font-mono text-[12.5px] font-semibold text-[#964950] tabular-nums">
                      {formatINR(tx.activeExposure)}
                    </span>
                  </div>
                  <p className="text-[12.5px] text-[#172D46] mt-1">
                    {tx.analysis.discrepancies.map((d) => d.label).join(" + ")}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <StatusLabel status={tx.resolutionStatus} />
                    <button
                      type="button"
                      onClick={() =>
                        navigateTo("resolution", { transactionId: tx.id })
                      }
                      className="text-[12px] font-semibold text-[#345875] hover:text-[#172D46] hover:underline cursor-pointer"
                    >
                      Review Case →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

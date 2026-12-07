import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Bot,
  Calculator,
  CheckCircle2,
  FileCheck2,
  FileText,
  PackageCheck,
  Plus,
  Receipt,
  RefreshCw,
} from "lucide-react";
import { useProcurement } from "../../context/ProcurementContext";
import { ProcurementTransaction, SupplierId } from "../../types/procurement";
import { downloadCsvFile, formatINR, formatNumber } from "../../utils/formatters";
import { analyzeThreeWayMatch } from "../../utils/matchingEngine";
import { StatusLabel } from "../Common/StatusIndicator";

export const DocumentMatchingView: React.FC = () => {
  const {
    transactions,
    rawTransactions,
    suppliers,
    selectedTransactionId,
    setSelectedTransactionId,
    addSimulatedTransaction,
    navigateTo,
  } = useProcurement();

  const [isSimulationMode, setIsSimulationMode] = useState(false);

  const [simSupplierId, setSimSupplierId] = useState<SupplierId>("SUP-B");
  const [simItemCode, setSimItemCode] = useState("SKU-BRG-500");
  const [simItemName, setSimItemName] = useState("High-Tensile Alloy Coupling Sleeve");
  const [simPoQty, setSimPoQty] = useState(100);
  const [simPoPrice, setSimPoPrice] = useState(500);
  const [simInvNumber, setSimInvNumber] = useState("INV-SIM-9012");
  const [simInvItemCode, setSimInvItemCode] = useState("SKU-BRG-500");
  const [simInvQty, setSimInvQty] = useState(110);
  const [simInvPrice, setSimInvPrice] = useState(550);
  const [simHasGrn, setSimHasGrn] = useState(true);
  const [simGrnQty, setSimGrnQty] = useState(95);

  const activeTx = useMemo(() => {
    const found = transactions.find((t) => t.id === selectedTransactionId);
    return found ?? transactions.find((t) => t.id === "TXN-2026-1046") ?? transactions[0];
  }, [transactions, selectedTransactionId]);

  const simulatedTx: ProcurementTransaction = useMemo(() => {
    const today = "2026-12-07";
    return {
      id: `TXN-SIM-${String(rawTransactions.length + 1001)}`,
      date: today,
      supplierId: simSupplierId,
      department: "Procurement Verification Lab",
      po: {
        number: `PO-SIM-${rawTransactions.length + 101}`,
        date: today,
        itemCode: simItemCode,
        itemName: simItemName,
        quantity: Math.max(0, Number(simPoQty) || 0),
        unitPrice: Math.max(0, Number(simPoPrice) || 0),
        totalAmount:
          (Math.max(0, Number(simPoQty) || 0)) *
          (Math.max(0, Number(simPoPrice) || 0)),
      },
      invoice: {
        number: simInvNumber.trim() || "INV-SIM-NEW",
        date: today,
        itemCode: simInvItemCode,
        itemName:
          simInvItemCode.trim().toUpperCase() === simItemCode.trim().toUpperCase()
            ? simItemName
            : `${simInvItemCode} Alternate Item`,
        quantity: Math.max(0, Number(simInvQty) || 0),
        unitPrice: Math.max(0, Number(simInvPrice) || 0),
        totalAmount:
          (Math.max(0, Number(simInvQty) || 0)) *
          (Math.max(0, Number(simInvPrice) || 0)),
      },
      grn: simHasGrn
        ? {
            number: `GRN-SIM-${rawTransactions.length + 101}`,
            date: today,
            itemCode: simInvItemCode,
            itemName: simItemName,
            receivedQuantity: Math.max(0, Number(simGrnQty) || 0),
          }
        : null,
      resolutionStatus: "Open",
      notes: [],
    };
  }, [
    rawTransactions.length,
    simSupplierId,
    simItemCode,
    simItemName,
    simPoQty,
    simPoPrice,
    simInvNumber,
    simInvItemCode,
    simInvQty,
    simInvPrice,
    simHasGrn,
    simGrnQty,
  ]);

  const simAnalysis = useMemo(
    () => analyzeThreeWayMatch(simulatedTx, rawTransactions),
    [simulatedTx, rawTransactions]
  );

  const displayedTx = isSimulationMode ? simulatedTx : activeTx;
  const displayedAnalysis = isSimulationMode ? simAnalysis : activeTx.analysis;
  const displayedSupplier =
    suppliers.find((s) => s.id === displayedTx.supplierId) ?? suppliers[0];

  const handleSaveSimulation = () => {
    const finalTx: ProcurementTransaction = {
      ...simulatedTx,
      resolutionStatus: simAnalysis.isFlagged ? "Open" : "Matched",
      notes: simAnalysis.isFlagged
        ? [
            {
              id: `note-${Date.now()}`,
              author: "Priya Nair",
              timestamp: new Date().toISOString(),
              text: "Added from Three-Way Document Matching Simulator.",
            },
          ]
        : [],
    };
    addSimulatedTransaction(finalTx);
    setIsSimulationMode(false);
  };

  const handleLoadQuickPreset = (
    preset: "multi" | "duplicate" | "missing_grn" | "matched"
  ) => {
    setIsSimulationMode(true);
    if (preset === "multi") {
      setSimSupplierId("SUP-B");
      setSimItemCode("SKU-BRG-500");
      setSimItemName("High-Tensile Alloy Coupling Sleeve");
      setSimPoQty(100);
      setSimPoPrice(500);
      setSimInvNumber("INV-SIM-9012");
      setSimInvItemCode("SKU-BRG-500");
      setSimInvQty(110);
      setSimInvPrice(550);
      setSimHasGrn(true);
      setSimGrnQty(95);
    } else if (preset === "duplicate") {
      setSimSupplierId("SUP-B");
      setSimItemCode("SKU-SHF-750");
      setSimItemName("Precision Machined Drive Shaft");
      setSimPoQty(60);
      setSimPoPrice(750);
      setSimInvNumber("INV-VC-8821");
      setSimInvItemCode("SKU-SHF-750");
      setSimInvQty(60);
      setSimInvPrice(750);
      setSimHasGrn(true);
      setSimGrnQty(60);
    } else if (preset === "missing_grn") {
      setSimSupplierId("SUP-B");
      setSimItemCode("SKU-IMP-650");
      setSimItemName("Sintered Bronze Impeller Ring");
      setSimPoQty(80);
      setSimPoPrice(650);
      setSimInvNumber("INV-SIM-9055");
      setSimInvItemCode("SKU-IMP-650");
      setSimInvQty(80);
      setSimInvPrice(650);
      setSimHasGrn(false);
      setSimGrnQty(0);
    } else {
      setSimSupplierId("SUP-C");
      setSimItemCode("SKU-PLC-410");
      setSimItemName("Industrial Relay Control Module");
      setSimPoQty(120);
      setSimPoPrice(1250);
      setSimInvNumber("INV-SIM-9088");
      setSimInvItemCode("SKU-PLC-410");
      setSimInvQty(120);
      setSimInvPrice(1250);
      setSimHasGrn(true);
      setSimGrnQty(120);
    }
  };

  const handleExportEvidence = () => {
    const rows: Array<Array<string | number>> = [
      ["ProcureProof AI — 3-Way Match Evidence Report (DEMO DATA)"],
      ["Transaction ID", displayedTx.id],
      ["Supplier", displayedSupplier.name],
      ["Status", displayedTx.resolutionStatus],
      [],
      ["Document", "Number", "SKU", "Quantity", "Unit Price (INR)", "Total (INR)"],
      [
        "Purchase Order (PO)",
        displayedTx.po?.number ?? "MISSING",
        displayedTx.po?.itemCode ?? "—",
        displayedTx.po?.quantity ?? 0,
        displayedTx.po?.unitPrice ?? 0,
        displayedAnalysis.poAmount,
      ],
      [
        "Supplier Invoice",
        displayedTx.invoice?.number ?? "MISSING",
        displayedTx.invoice?.itemCode ?? "—",
        displayedTx.invoice?.quantity ?? 0,
        displayedTx.invoice?.unitPrice ?? 0,
        displayedAnalysis.invoicedAmount,
      ],
      [
        "Goods Received Note (GRN)",
        displayedTx.grn?.number ?? "MISSING",
        displayedTx.grn?.itemCode ?? "—",
        displayedTx.grn?.receivedQuantity ?? 0,
        displayedTx.po?.unitPrice ?? 0,
        displayedAnalysis.expectedPayableAtPoPrice,
      ],
      [],
      ["Potential Financial Exposure (INR)", displayedAnalysis.potentialExposure],
      ...displayedAnalysis.discrepancies.map((d) => [
        d.label,
        d.summary,
        d.formula,
        d.amountImpact,
      ]),
    ];
    downloadCsvFile(`match-evidence-${displayedTx.id}.csv`, rows);
  };

  return (
    <div className="space-y-6">
      {/* Control Toolbar */}
      <div className="bg-white rounded-xl border border-[#BFCFD9] shadow-sm p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
          <div className="inline-flex p-1 bg-[#EAF0F4] rounded-lg border border-[#C2D2DF] shrink-0">
            <button
              type="button"
              onClick={() => setIsSimulationMode(false)}
              className={`px-3 py-1.5 rounded-md text-[12.5px] font-medium transition-colors cursor-pointer ${
                !isSimulationMode
                  ? "bg-[#345875] text-white shadow-xs"
                  : "text-[#5B6F82] hover:text-[#172D46]"
              }`}
            >
              Inspect Ledger Record
            </button>
            <button
              type="button"
              onClick={() => setIsSimulationMode(true)}
              className={`px-3 py-1.5 rounded-md text-[12.5px] font-medium transition-colors cursor-pointer ${
                isSimulationMode
                  ? "bg-[#345875] text-white shadow-xs"
                  : "text-[#5B6F82] hover:text-[#172D46]"
              }`}
            >
              Interactive Match Simulator
            </button>
          </div>

          {!isSimulationMode ? (
            <select
              aria-label="Select transaction to inspect"
              value={activeTx.id}
              onChange={(e) => setSelectedTransactionId(e.target.value)}
              className="flex-1 min-w-0 max-w-xl px-3 py-2 text-[13px] bg-[#EAF0F4] border border-[#C2D2DF] rounded-lg text-[#172D46] focus:outline-none focus:border-[#345875]"
            >
              {transactions.map((tx) => (
                <option key={tx.id} value={tx.id}>
                  {tx.id} — {tx.supplier.code} —{" "}
                  {tx.analysis.isFlagged
                    ? `FLAGGED (${formatINR(tx.analysis.potentialExposure)})`
                    : "Matched"}
                  {tx.demoScenarioLabel ? ` · ${tx.demoScenarioLabel}` : ""}
                </option>
              ))}
            </select>
          ) : (
            <div className="flex flex-wrap items-center gap-2 text-[12px]">
              <span className="text-[#5B6F82]">Load Preset:</span>
              <button
                type="button"
                onClick={() => handleLoadQuickPreset("multi")}
                className="px-2.5 py-1 rounded bg-[#EAF0F4] hover:bg-[#D4E0E8] text-[#172D46] font-medium border border-[#C2D2DF] cursor-pointer"
              >
                Multi-Discrepancy (₹13,000)
              </button>
              <button
                type="button"
                onClick={() => handleLoadQuickPreset("duplicate")}
                className="px-2.5 py-1 rounded bg-[#EAF0F4] hover:bg-[#D4E0E8] text-[#172D46] font-medium border border-[#C2D2DF] cursor-pointer"
              >
                Duplicate Invoice
              </button>
              <button
                type="button"
                onClick={() => handleLoadQuickPreset("missing_grn")}
                className="px-2.5 py-1 rounded bg-[#EAF0F4] hover:bg-[#D4E0E8] text-[#172D46] font-medium border border-[#C2D2DF] cursor-pointer"
              >
                Missing GRN
              </button>
              <button
                type="button"
                onClick={() => handleLoadQuickPreset("matched")}
                className="px-2.5 py-1 rounded bg-[#EAF0F4] hover:bg-[#D4E0E8] text-[#172D46] font-medium border border-[#C2D2DF] cursor-pointer"
              >
                Clean Match
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isSimulationMode ? (
            <button
              type="button"
              onClick={handleSaveSimulation}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-[13px] font-medium text-white bg-[#345875] hover:bg-[#294760] shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Save to Verification Ledger</span>
            </button>
          ) : (
            <>
              {activeTx.analysis.isFlagged && (
                <button
                  type="button"
                  onClick={() =>
                    navigateTo("resolution", { transactionId: activeTx.id })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-[13px] font-medium text-white bg-[#345875] hover:bg-[#294760] shadow-xs transition-colors cursor-pointer"
                >
                  <FileCheck2 className="w-4 h-4" />
                  <span>Open in Resolution Centre</span>
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  navigateTo("copilot", {
                    transactionId: activeTx.id,
                    supplierId: activeTx.supplierId,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[13px] font-medium text-[#172D46] bg-white border border-[#BDCEDB] hover:bg-[#EAF0F4] transition-colors cursor-pointer"
              >
                <Bot className="w-4 h-4 text-[#397F78]" />
                <span>Ask Copilot</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleExportEvidence}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[13px] font-medium text-[#172D46] bg-white border border-[#BDCEDB] hover:bg-[#EAF0F4] transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#5B6F82]" />
            <span>Export Match CSV</span>
          </button>
        </div>
      </div>

      {/* Simulation Editable Inputs */}
      {isSimulationMode && (
        <section className="bg-white rounded-xl border border-[#BFCFD9] shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-[15px] font-semibold text-[#172D46]">
                Simulate Three-Way Procurement Documents
              </h2>
              <p className="text-[12.5px] text-[#5B6F82]">
                Adjust quantities, unit prices, SKUs, invoice number, or GRN availability to verify deterministic discrepancy rules.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* PO Inputs */}
            <div className="space-y-3 p-4 rounded-lg bg-[#EAF0F4] border border-[#C2D2DF]">
              <div className="text-[12.5px] font-semibold text-[#172D46]">
                1. Purchase Order (PO)
              </div>
              <div>
                <label className="block text-[11.5px] text-[#5B6F82] mb-1">
                  Supplier
                </label>
                <select
                  value={simSupplierId}
                  onChange={(e) => setSimSupplierId(e.target.value as SupplierId)}
                  className="w-full px-2.5 py-1.5 text-[13px] bg-white border border-[#BDCEDB] rounded-md text-[#172D46]"
                >
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11.5px] text-[#5B6F82] mb-1">
                    PO SKU
                  </label>
                  <input
                    type="text"
                    value={simItemCode}
                    onChange={(e) => setSimItemCode(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-[13px] font-mono bg-white border border-[#BDCEDB] rounded-md text-[#172D46]"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] text-[#5B6F82] mb-1">
                    Item Description
                  </label>
                  <input
                    type="text"
                    value={simItemName}
                    onChange={(e) => setSimItemName(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-[13px] bg-white border border-[#BDCEDB] rounded-md text-[#172D46]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11.5px] text-[#5B6F82] mb-1">
                    PO Qty
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={simPoQty}
                    onChange={(e) => setSimPoQty(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-[13px] font-mono bg-white border border-[#BDCEDB] rounded-md text-[#172D46]"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] text-[#5B6F82] mb-1">
                    PO Unit Price (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={simPoPrice}
                    onChange={(e) => setSimPoPrice(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-[13px] font-mono bg-white border border-[#BDCEDB] rounded-md text-[#172D46]"
                  />
                </div>
              </div>
            </div>

            {/* Invoice Inputs */}
            <div className="space-y-3 p-4 rounded-lg bg-[#EAF0F4] border border-[#C2D2DF]">
              <div className="text-[12.5px] font-semibold text-[#172D46]">
                2. Supplier Invoice
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11.5px] text-[#5B6F82] mb-1">
                    Invoice Number
                  </label>
                  <input
                    type="text"
                    value={simInvNumber}
                    onChange={(e) => setSimInvNumber(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-[13px] font-mono bg-white border border-[#BDCEDB] rounded-md text-[#172D46]"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] text-[#5B6F82] mb-1">
                    Invoiced SKU
                  </label>
                  <input
                    type="text"
                    value={simInvItemCode}
                    onChange={(e) => setSimInvItemCode(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-[13px] font-mono bg-white border border-[#BDCEDB] rounded-md text-[#172D46]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11.5px] text-[#5B6F82] mb-1">
                    Invoiced Qty
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={simInvQty}
                    onChange={(e) => setSimInvQty(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-[13px] font-mono bg-white border border-[#BDCEDB] rounded-md text-[#172D46]"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] text-[#5B6F82] mb-1">
                    Invoiced Unit Price (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={simInvPrice}
                    onChange={(e) => setSimInvPrice(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-[13px] font-mono bg-white border border-[#BDCEDB] rounded-md text-[#172D46]"
                  />
                </div>
              </div>
            </div>

            {/* GRN Inputs */}
            <div className="space-y-3 p-4 rounded-lg bg-[#EAF0F4] border border-[#C2D2DF]">
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-semibold text-[#172D46]">
                  3. Goods Received Note (GRN)
                </span>
                <label className="inline-flex items-center gap-2 text-[12px] text-[#172D46] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={simHasGrn}
                    onChange={(e) => setSimHasGrn(e.target.checked)}
                    className="rounded border-[#BDCEDB] text-[#345875]"
                  />
                  <span>GRN Recorded</span>
                </label>
              </div>
              {simHasGrn ? (
                <div>
                  <label className="block text-[11.5px] text-[#5B6F82] mb-1">
                    Verified Received Quantity
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={simGrnQty}
                    onChange={(e) => setSimGrnQty(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-[13px] font-mono bg-white border border-[#BDCEDB] rounded-md text-[#172D46]"
                  />
                  <p className="text-[11.5px] text-[#5B6F82] mt-2">
                    Benchmark payable at PO rate:{" "}
                    <span className="font-mono font-semibold text-[#172D46]">
                      {formatINR(simGrnQty * simPoPrice)}
                    </span>
                  </p>
                </div>
              ) : (
                <div className="py-4 text-[12.5px] text-[#964950]">
                  No Goods Received Note on file. Missing document rule will flag full invoice value as unverified exposure.
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Header Verdict Banner */}
      <section className="bg-white rounded-xl border border-[#BFCFD9] shadow-sm p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-[15px] font-semibold text-[#172D46]">
                {displayedTx.id}
              </span>
              <span className="text-[#BDCEDB]" aria-hidden="true">·</span>
              <span className="text-[13.5px] font-medium text-[#172D46]">
                {displayedSupplier.name}
              </span>
              <span className="text-[#BDCEDB]" aria-hidden="true">·</span>
              <StatusLabel
                status={
                  isSimulationMode
                    ? displayedAnalysis.isFlagged
                      ? "Open"
                      : "Matched"
                    : displayedTx.resolutionStatus
                }
              />
            </div>
            <p className="text-[12.5px] text-[#5B6F82] mt-1">
              Department: {displayedTx.department} · GSTIN: {displayedSupplier.gstin} · DEMO DATA
            </p>
          </div>

          <div className="flex items-center gap-6 shrink-0">
            <div>
              <div className="text-[11.5px] text-[#5B6F82]">
                Benchmark (Received × PO Rate)
              </div>
              <div className="text-[18px] font-semibold font-mono tabular-nums text-[#172D46]">
                {formatINR(displayedAnalysis.expectedPayableAtPoPrice)}
              </div>
            </div>
            <div className="pl-6 border-l border-[#D2DFE9]">
              <div className="text-[11.5px] text-[#5B6F82]">
                Potential Discrepancy Exposure
              </div>
              <div
                className={`text-[20px] font-semibold font-mono tabular-nums ${
                  displayedAnalysis.potentialExposure > 0
                    ? "text-[#964950]"
                    : "text-[#2A635D]"
                }`}
              >
                {formatINR(displayedAnalysis.potentialExposure)}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Side-by-Side 3-Way Document Comparison */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Column 1: Purchase Order */}
        <div className="bg-white rounded-xl border border-[#BFCFD9] shadow-sm p-5">
          <div className="flex items-center justify-between pb-3 border-b border-[#E4ECF2]">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#345875]" />
              <h3 className="text-[14.5px] font-semibold text-[#172D46]">
                Purchase Order (PO)
              </h3>
            </div>
            <span className="font-mono text-[12px] text-[#5B6F82]">
              {displayedTx.po?.number ?? "MISSING"}
            </span>
          </div>
          {displayedTx.po ? (
            <dl className="mt-4 space-y-2.5 text-[13px]">
              <div className="flex justify-between gap-2">
                <dt className="text-[#5B6F82]">SKU Code</dt>
                <dd className="font-mono font-medium text-[#172D46]">
                  {displayedTx.po.itemCode}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#5B6F82]">Item</dt>
                <dd className="text-right font-medium text-[#172D46]">
                  {displayedTx.po.itemName}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#5B6F82]">Ordered Qty</dt>
                <dd className="font-mono tabular-nums font-medium text-[#172D46]">
                  {formatNumber(displayedTx.po.quantity)} units
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#5B6F82]">Agreed Unit Price</dt>
                <dd className="font-mono tabular-nums font-medium text-[#172D46]">
                  {formatINR(displayedTx.po.unitPrice)}
                </dd>
              </div>
              <div className="pt-2.5 border-t border-[#E4ECF2] flex justify-between gap-2">
                <dt className="font-semibold text-[#172D46]">PO Total</dt>
                <dd className="font-mono tabular-nums font-semibold text-[#172D46]">
                  {formatINR(displayedAnalysis.poAmount)}
                </dd>
              </div>
            </dl>
          ) : (
            <div className="py-8 text-center text-[13px] text-[#964950]">
              Purchase Order document missing.
            </div>
          )}
        </div>

        {/* Column 2: Supplier Invoice */}
        <div className="bg-white rounded-xl border border-[#BFCFD9] shadow-sm p-5">
          <div className="flex items-center justify-between pb-3 border-b border-[#E4ECF2]">
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#C39A59]" />
              <h3 className="text-[14.5px] font-semibold text-[#172D46]">
                Supplier Invoice
              </h3>
            </div>
            <span className="font-mono text-[12px] text-[#5B6F82]">
              {displayedTx.invoice?.number ?? "MISSING"}
            </span>
          </div>
          {displayedTx.invoice ? (
            <dl className="mt-4 space-y-2.5 text-[13px]">
              <div className="flex justify-between gap-2">
                <dt className="text-[#5B6F82]">SKU Code</dt>
                <dd
                  className={`font-mono font-medium ${
                    displayedTx.po &&
                    displayedTx.invoice.itemCode !== displayedTx.po.itemCode
                      ? "text-[#964950]"
                      : "text-[#172D46]"
                  }`}
                >
                  {displayedTx.invoice.itemCode}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#5B6F82]">Item</dt>
                <dd className="text-right font-medium text-[#172D46]">
                  {displayedTx.invoice.itemName}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#5B6F82]">Billed Qty</dt>
                <dd
                  className={`font-mono tabular-nums font-medium ${
                    displayedTx.po &&
                    displayedTx.invoice.quantity !== displayedTx.po.quantity
                      ? "text-[#964950]"
                      : "text-[#172D46]"
                  }`}
                >
                  {formatNumber(displayedTx.invoice.quantity)} units
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#5B6F82]">Billed Unit Price</dt>
                <dd
                  className={`font-mono tabular-nums font-medium ${
                    displayedTx.po &&
                    displayedTx.invoice.unitPrice !== displayedTx.po.unitPrice
                      ? "text-[#964950]"
                      : "text-[#172D46]"
                  }`}
                >
                  {formatINR(displayedTx.invoice.unitPrice)}
                </dd>
              </div>
              <div className="pt-2.5 border-t border-[#E4ECF2] flex justify-between gap-2">
                <dt className="font-semibold text-[#172D46]">Invoice Total</dt>
                <dd
                  className={`font-mono tabular-nums font-semibold ${
                    displayedAnalysis.potentialExposure > 0
                      ? "text-[#964950]"
                      : "text-[#172D46]"
                  }`}
                >
                  {formatINR(displayedAnalysis.invoicedAmount)}
                </dd>
              </div>
            </dl>
          ) : (
            <div className="py-8 text-center text-[13px] text-[#964950]">
              Supplier Invoice document missing.
            </div>
          )}
        </div>

        {/* Column 3: Goods Received Note */}
        <div className="bg-white rounded-xl border border-[#BFCFD9] shadow-sm p-5">
          <div className="flex items-center justify-between pb-3 border-b border-[#E4ECF2]">
            <div className="flex items-center gap-2">
              <PackageCheck className="w-4 h-4 text-[#397F78]" />
              <h3 className="text-[14.5px] font-semibold text-[#172D46]">
                Goods Received Note (GRN)
              </h3>
            </div>
            <span className="font-mono text-[12px] text-[#5B6F82]">
              {displayedTx.grn?.number ?? "MISSING"}
            </span>
          </div>
          {displayedTx.grn ? (
            <dl className="mt-4 space-y-2.5 text-[13px]">
              <div className="flex justify-between gap-2">
                <dt className="text-[#5B6F82]">Received SKU</dt>
                <dd
                  className={`font-mono font-medium ${
                    displayedTx.po &&
                    displayedTx.grn.itemCode !== displayedTx.po.itemCode
                      ? "text-[#964950]"
                      : "text-[#172D46]"
                  }`}
                >
                  {displayedTx.grn.itemCode}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#5B6F82]">Item</dt>
                <dd className="text-right font-medium text-[#172D46]">
                  {displayedTx.grn.itemName}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#5B6F82]">Received Qty</dt>
                <dd
                  className={`font-mono tabular-nums font-medium ${
                    displayedTx.po &&
                    displayedTx.grn.receivedQuantity !== displayedTx.po.quantity
                      ? "text-[#964950]"
                      : "text-[#2A635D]"
                  }`}
                >
                  {formatNumber(displayedTx.grn.receivedQuantity)} units
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#5B6F82]">Valuation Basis</dt>
                <dd className="font-mono tabular-nums text-[#5B6F82]">
                  {displayedTx.po ? `${formatINR(displayedTx.po.unitPrice)} / unit (PO)` : "—"}
                </dd>
              </div>
              <div className="pt-2.5 border-t border-[#E4ECF2] flex justify-between gap-2">
                <dt className="font-semibold text-[#172D46]">Verified Value</dt>
                <dd className="font-mono tabular-nums font-semibold text-[#2A635D]">
                  {formatINR(displayedAnalysis.expectedPayableAtPoPrice)}
                </dd>
              </div>
            </dl>
          ) : (
            <div className="py-8 text-center space-y-1.5">
              <AlertTriangle className="w-6 h-6 text-[#B9656D] mx-auto" />
              <div className="text-[13px] font-semibold text-[#964950]">
                Missing Goods Received Note
              </div>
              <p className="text-[12px] text-[#5B6F82]">
                0 units verified received in warehouse records.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Deterministic Evidence & Discrepancy Calculations */}
      <section className="bg-white rounded-xl border border-[#BFCFD9] shadow-sm p-5 sm:p-6">
        <div className="flex items-center gap-2 pb-4 border-b border-[#E4ECF2]">
          <Calculator className="w-4.5 h-4.5 text-[#345875]" />
          <h2 className="text-[16px] font-semibold text-[#172D46]">
            Deterministic Discrepancy Evidence & Calculation Breakdown
          </h2>
        </div>

        {!displayedAnalysis.isFlagged ? (
          <div className="py-6 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#397F78] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-[14px] font-semibold text-[#172D46]">
                Three-Way Match Passed With Zero Discrepancies
              </h3>
              <p className="text-[13px] text-[#5B6F82] mt-1">
                Purchase Order, Supplier Invoice, and Goods Received Note match across SKU, quantity ({displayedTx.po?.quantity} units), unit price ({formatINR(displayedTx.po?.unitPrice ?? 0)}), and invoice uniqueness.
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-5">
            <div className="divide-y divide-[#E7EEF3]">
              {displayedAnalysis.discrepancies.map((item, idx) => (
                <div
                  key={`${item.type}-${idx}`}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-[14px] font-semibold text-[#172D46]">
                      <AlertTriangle className="w-4 h-4 text-[#B9656D] shrink-0" />
                      <span>{item.label}</span>
                    </div>
                    <p className="text-[13px] text-[#172D46]">{item.summary}</p>
                    <p className="text-[12.5px] font-mono text-[#5B6F82]">
                      Calculation: {item.formula}
                    </p>
                  </div>
                  <div className="sm:text-right shrink-0">
                    <div className="text-[11px] text-[#5B6F82]">
                      Variance Component
                    </div>
                    <div className="text-[15px] font-mono font-semibold text-[#964950] tabular-nums">
                      {formatINR(item.amountImpact)}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Combined Benchmark Explanation */}
            <div className="p-4 rounded-lg bg-[#EAF0F4] border border-[#C2D2DF] space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-[13.5px] font-semibold text-[#172D46]">
                  Net Potential Financial Exposure Benchmark
                </span>
                <span className="font-mono text-[15px] font-semibold text-[#964950] tabular-nums">
                  {formatINR(displayedAnalysis.potentialExposure)}
                </span>
              </div>
              {displayedTx.po && displayedTx.invoice && displayedTx.grn && !displayedAnalysis.duplicateOfTransactionId && (
                <p className="text-[13px] font-mono text-[#172D46]">
                  {formatINR(displayedAnalysis.invoicedAmount)} (Invoiced) − (
                  {formatNumber(displayedTx.grn.receivedQuantity)} received ×{" "}
                  {formatINR(displayedTx.po.unitPrice)} PO price ={" "}
                  {formatINR(displayedAnalysis.expectedPayableAtPoPrice)}) ={" "}
                  {formatINR(displayedAnalysis.potentialExposure)} potential discrepancy
                </p>
              )}
              <p className="text-[12px] text-[#5B6F82]">
                Audit Note: This figure represents pre-payment potential exposure flagged prior to settlement, not a confirmed financial loss.
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

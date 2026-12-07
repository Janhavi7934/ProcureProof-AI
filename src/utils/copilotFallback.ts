import {
  EnrichedTransaction,
  SupplierRiskDna,
} from "../types/procurement";
import { formatINR, formatPercent } from "./formatters";

export interface PortfolioSnapshot {
  totalTransactions: number;
  matchedTransactions: number;
  flaggedTransactions: number;
  openFlaggedTransactions: number;
  totalPotentialExposure: number;
  overbillingExposure: number;
  duplicateInvoiceExposure: number;
  disputedUnverifiedExposure: number;
  confirmedLoss: number;
  preventedExposure: number;
}

export function computePortfolioSnapshot(
  transactions: EnrichedTransaction[]
): PortfolioSnapshot {
  const totalTransactions = transactions.length;
  const flaggedList = transactions.filter((t) => t.analysis.isFlagged);
  const flaggedTransactions = flaggedList.length;
  const matchedTransactions = totalTransactions - flaggedTransactions;
  const openFlaggedList = flaggedList.filter(
    (t) => t.resolutionStatus !== "Resolved"
  );

  let overbillingExposure = 0;
  let duplicateInvoiceExposure = 0;
  let disputedUnverifiedExposure = 0;

  for (const tx of openFlaggedList) {
    if (tx.analysis.exposureCategory === "overbilling") {
      overbillingExposure += tx.activeExposure;
    } else if (tx.analysis.exposureCategory === "duplicate_invoice") {
      duplicateInvoiceExposure += tx.activeExposure;
    } else if (tx.analysis.exposureCategory === "disputed_unverified") {
      disputedUnverifiedExposure += tx.activeExposure;
    }
  }

  const totalPotentialExposure =
    overbillingExposure + duplicateInvoiceExposure + disputedUnverifiedExposure;

  const confirmedLoss = transactions.reduce(
    (sum, t) => sum + t.confirmedLoss,
    0
  );

  const preventedExposure = flaggedList
    .filter((t) => t.resolutionStatus === "Resolved" && t.resolution)
    .reduce((sum, t) => sum + (t.resolution?.preventedExposureAmount ?? 0), 0);

  return {
    totalTransactions,
    matchedTransactions,
    flaggedTransactions,
    openFlaggedTransactions: openFlaggedList.length,
    totalPotentialExposure,
    overbillingExposure,
    duplicateInvoiceExposure,
    disputedUnverifiedExposure,
    confirmedLoss,
    preventedExposure,
  };
}

export function buildCopilotContextPayload(
  transactions: EnrichedTransaction[],
  suppliers: SupplierRiskDna[],
  focusedTxId: string | null,
  focusedSupplierId: string | null
): string {
  const summary = computePortfolioSnapshot(transactions);
  const focusedTx = focusedTxId
    ? transactions.find((t) => t.id === focusedTxId)
    : null;
  const focusedSupplier = focusedSupplierId
    ? suppliers.find((s) => s.supplier.id === focusedSupplierId)
    : null;

  const flaggedSummary = transactions
    .filter((t) => t.analysis.isFlagged)
    .map((t) => ({
      id: t.id,
      date: t.date,
      supplier: t.supplier.name,
      po: t.po
        ? {
            number: t.po.number,
            itemCode: t.po.itemCode,
            itemName: t.po.itemName,
            qty: t.po.quantity,
            unitPrice: t.po.unitPrice,
            total: t.po.totalAmount,
          }
        : null,
      invoice: t.invoice
        ? {
            number: t.invoice.number,
            itemCode: t.invoice.itemCode,
            itemName: t.invoice.itemName,
            qty: t.invoice.quantity,
            unitPrice: t.invoice.unitPrice,
            total: t.invoice.totalAmount,
          }
        : null,
      grn: t.grn
        ? {
            number: t.grn.number,
            itemCode: t.grn.itemCode,
            receivedQty: t.grn.receivedQuantity,
          }
        : null,
      discrepancies: t.analysis.discrepancies.map((d) => ({
        type: d.type,
        label: d.label,
        formula: d.formula,
      })),
      potentialExposure: t.activeExposure,
      exposureCategory: t.analysis.exposureCategory,
      resolutionStatus: t.resolutionStatus,
      confirmedLoss: t.confirmedLoss,
    }));

  const payload = {
    dataClassification: "DEMO DATA",
    portfolioSummary: summary,
    suppliers: suppliers.map((s) => ({
      id: s.supplier.id,
      name: s.supplier.name,
      totalTransactions: s.totalTransactions,
      flaggedTransactions: s.flaggedTransactions,
      openFlaggedTransactions: s.openFlaggedTransactions,
      discrepancyRatePercent: Number(s.discrepancyRate.toFixed(1)),
      reviewPriority: s.reviewPriority,
      potentialExposure: s.potentialExposure,
      confirmedLoss: s.confirmedLoss,
      recurringPatterns: s.recurringPatterns,
    })),
    focusedTransaction: focusedTx
      ? {
          id: focusedTx.id,
          supplier: focusedTx.supplier.name,
          po: focusedTx.po,
          invoice: focusedTx.invoice,
          grn: focusedTx.grn,
          analysis: focusedTx.analysis,
          resolutionStatus: focusedTx.resolutionStatus,
          activeExposure: focusedTx.activeExposure,
        }
      : null,
    focusedSupplier: focusedSupplier
      ? {
          name: focusedSupplier.supplier.name,
          discrepancyRatePercent: Number(
            focusedSupplier.discrepancyRate.toFixed(1)
          ),
          evidenceSummary: focusedSupplier.evidenceSummary,
        }
      : null,
    flaggedTransactions: flaggedSummary,
  };

  return JSON.stringify(payload, null, 2);
}

export function generateDeterministicCopilotResponse(
  question: string,
  transactions: EnrichedTransaction[],
  suppliers: SupplierRiskDna[],
  focusedTxId: string | null,
  focusedSupplierId: string | null
): string {
  const q = question.toLowerCase();
  const snapshot = computePortfolioSnapshot(transactions);

  // Check if a specific transaction ID / PO / Invoice is referenced in question or focus
  const matchedTxFromQuery = transactions.find(
    (t) =>
      q.includes(t.id.toLowerCase()) ||
      (t.po && q.includes(t.po.number.toLowerCase())) ||
      (t.invoice && q.includes(t.invoice.number.toLowerCase()))
  );
  const targetTx =
    matchedTxFromQuery ??
    (focusedTxId ? transactions.find((t) => t.id === focusedTxId) : null) ??
    transactions.find((t) => t.id === "TXN-2026-1046") ??
    transactions.find((t) => t.analysis.isFlagged) ??
    null;

  // Check if a specific supplier is referenced
  const matchedSupFromQuery = suppliers.find(
    (s) =>
      q.includes(s.supplier.id.toLowerCase()) ||
      q.includes(s.supplier.name.toLowerCase()) ||
      (q.includes("supplier a") && s.supplier.id === "SUP-A") ||
      (q.includes("supplier b") && s.supplier.id === "SUP-B") ||
      (q.includes("supplier c") && s.supplier.id === "SUP-C") ||
      (q.includes("apex") && s.supplier.id === "SUP-A") ||
      (q.includes("vanguard") && s.supplier.id === "SUP-B") ||
      (q.includes("meridian") && s.supplier.id === "SUP-C")
  );
  const highestRateSupplier = [...suppliers].sort(
    (a, b) => b.discrepancyRate - a.discrepancyRate
  )[0];
  const targetSupplier =
    matchedSupFromQuery ??
    (focusedSupplierId
      ? suppliers.find((s) => s.supplier.id === focusedSupplierId)
      : null) ??
    highestRateSupplier;

  // 1. Highest discrepancy rate question
  if (
    q.includes("highest") ||
    q.includes("worst") ||
    q.includes("discrepancy rate") ||
    q.includes("compare supplier")
  ) {
    const ranked = [...suppliers].sort(
      (a, b) => b.discrepancyRate - a.discrepancyRate
    );
    const lines = [
      `**Supplier Discrepancy Rate Comparison (DEMO DATA)**`,
      "",
      `Based on ${snapshot.totalTransactions} recorded transactions, **${ranked[0].supplier.name}** has the highest discrepancy rate at **${formatPercent(ranked[0].discrepancyRate)}** (${ranked[0].flaggedTransactions} flagged out of ${ranked[0].totalTransactions} transactions).`,
      "",
      ...ranked.map(
        (s, idx) =>
          `${idx + 1}. **${s.supplier.name}**: ${s.flaggedTransactions} / ${s.totalTransactions} flagged (**${formatPercent(s.discrepancyRate)}**) · Active Potential Exposure: **${formatINR(s.potentialExposure)}** · Review Priority: **${s.reviewPriority}**`
      ),
      "",
      `**Documented Evidence for ${ranked[0].supplier.name}:**`,
      ...ranked[0].recurringPatterns.map(
        (p) => `- ${p.label}: ${p.count} recorded occurrence${p.count > 1 ? "s" : ""}`
      ),
      "",
      `Note: These figures reflect verifiable matching variances and pre-payment potential exposure, not confirmed financial loss or a determination of supplier intent.`,
    ];
    return lines.join("\n");
  }

  // 2. Amount under review / financial exposure question
  if (
    q.includes("amount") ||
    q.includes("exposure") ||
    q.includes("under review") ||
    q.includes("leakage") ||
    q.includes("overbill")
  ) {
    const openFlagged = transactions.filter(
      (t) => t.analysis.isFlagged && t.resolutionStatus !== "Resolved"
    );
    const lines = [
      `**Pre-Payment Exposure & Amounts Under Review (DEMO DATA)**`,
      "",
      `- **Total Potential Financial Exposure (Active):** ${formatINR(snapshot.totalPotentialExposure)} across ${snapshot.openFlaggedTransactions} open/under-review transactions.`,
      `- **Potential Overbilling (Qty & Price Variances):** ${formatINR(snapshot.overbillingExposure)}`,
      `- **Duplicate Invoice Amounts Held:** ${formatINR(snapshot.duplicateInvoiceExposure)}`,
      `- **Disputed / Unverified Delivery Amounts (Missing GRN & SKU Mismatch):** ${formatINR(snapshot.disputedUnverifiedExposure)}`,
      `- **Confirmed Financial Loss:** ${formatINR(snapshot.confirmedLoss)} (pre-payment holds have prevented unverified disbursement).`,
      "",
      `**Breakdown by Open Flagged Transaction:**`,
      ...openFlagged.map(
        (t) =>
          `- **${t.id}** (${t.supplier.code} · ${t.invoice?.number ?? "No Invoice"}): **${formatINR(t.activeExposure)}** — ${t.analysis.discrepancies.map((d) => d.label).join(" + ")} [${t.resolutionStatus}]`
      ),
    ];
    return lines.join("\n");
  }

  // 3. Why is this supplier flagged?
  if (
    q.includes("why") &&
    (q.includes("supplier") || matchedSupFromQuery || focusedSupplierId)
  ) {
    const s = targetSupplier;
    const supFlagged = transactions.filter(
      (t) => t.supplierId === s.supplier.id && t.analysis.isFlagged
    );
    if (supFlagged.length === 0) {
      return [
        `**Supplier Verification Status: ${s.supplier.name} (DEMO DATA)**`,
        "",
        `${s.supplier.name} currently has **0 flagged transactions** out of ${s.totalTransactions} total records (0.0% discrepancy rate) and ${formatINR(0)} active potential exposure.`,
        `All POs, Supplier Invoices, and GRNs matched within tolerance.`,
      ].join("\n");
    }

    return [
      `**Why ${s.supplier.name} Is Flagged (DEMO DATA)**`,
      "",
      `${s.supplier.name} is assigned **${s.reviewPriority}** review priority because **${s.flaggedTransactions} of ${s.totalTransactions} transactions (${formatPercent(s.discrepancyRate)})** showed verifiable 3-way document variances totaling **${formatINR(s.potentialExposure)}** in active potential exposure (pre-payment, not confirmed loss).`,
      "",
      `**Recurring Variance Patterns:**`,
      ...s.recurringPatterns.map(
        (p) => `- **${p.label}**: ${p.count} transaction${p.count > 1 ? "s" : ""}`
      ),
      "",
      `**Specific Flagged Transactions:**`,
      ...supFlagged.map(
        (t) =>
          `- **${t.id}** (${t.date}): ${t.analysis.discrepancies.map((d) => d.label).join(", ")} — Potential Exposure **${formatINR(t.activeExposure)}** (${t.resolutionStatus})`
      ),
    ].join("\n");
  }

  // 4. What should I verify before approving this invoice? (or transaction-specific check)
  if (
    q.includes("verify") ||
    q.includes("approv") ||
    q.includes("invoice") ||
    q.includes("check") ||
    matchedTxFromQuery
  ) {
    if (!targetTx) {
      return "All current transactions are matched. No pending invoice discrepancies require pre-approval verification.";
    }

    const poSummary = targetTx.po
      ? `${targetTx.po.number}: ${targetTx.po.quantity} units @ ${formatINR(targetTx.po.unitPrice)} = ${formatINR(targetTx.po.totalAmount)}`
      : "Missing PO";
    const invSummary = targetTx.invoice
      ? `${targetTx.invoice.number}: ${targetTx.invoice.quantity} units @ ${formatINR(targetTx.invoice.unitPrice)} = ${formatINR(targetTx.invoice.totalAmount)}`
      : "Missing Invoice";
    const grnSummary = targetTx.grn
      ? `${targetTx.grn.number}: ${targetTx.grn.receivedQuantity} units received`
      : "Missing GRN (0 units verified received)";

    const checklist: string[] = [];
    if (targetTx.analysis.discrepancyTypes.includes("missing_document")) {
      checklist.push(
        "Obtain signed Goods Received Note (GRN) and physical delivery docket from warehouse receiving before releasing payment."
      );
    }
    if (targetTx.analysis.discrepancyTypes.includes("duplicate_invoice")) {
      checklist.push(
        `Confirm whether ${targetTx.invoice?.number} is an accidental resubmission of ${targetTx.analysis.duplicateOfTransactionId} and void duplicate entry.`
      );
    }
    if (targetTx.analysis.discrepancyTypes.includes("quantity_mismatch")) {
      checklist.push(
        `Reconcile invoiced quantity (${targetTx.invoice?.quantity}) against GRN received quantity (${targetTx.grn?.receivedQuantity ?? 0}) and request a revised invoice or credit note for unreceived units.`
      );
    }
    if (targetTx.analysis.discrepancyTypes.includes("unit_price_mismatch")) {
      checklist.push(
        `Verify contract rate authorization: invoice bills ${formatINR(targetTx.invoice?.unitPrice ?? 0)}/unit vs PO agreed ${formatINR(targetTx.po?.unitPrice ?? 0)}/unit.`
      );
    }
    if (targetTx.analysis.discrepancyTypes.includes("product_mismatch")) {
      checklist.push(
        `Confirm engineering/QA acceptance or return authorization for substituted SKU (${targetTx.invoice?.itemCode} billed vs ${targetTx.po?.itemCode} ordered).`
      );
    }
    if (checklist.length === 0) {
      checklist.push(
        "All 3-way matching checks passed (PO, Invoice, and GRN quantities, unit rates, and SKUs match). Ready for standard payment batch."
      );
    }

    return [
      `**Pre-Approval Verification Brief: ${targetTx.id} (DEMO DATA)**`,
      `Supplier: **${targetTx.supplier.name}** · Status: **${targetTx.resolutionStatus}**`,
      "",
      `**Document Snapshot:**`,
      `- **Purchase Order:** ${poSummary}`,
      `- **Supplier Invoice:** ${invSummary}`,
      `- **Goods Receipt:** ${grnSummary}`,
      "",
      `**Discrepancy Calculation:**`,
      ...(targetTx.analysis.explanationLines.length > 0
        ? targetTx.analysis.explanationLines.map((l) => `- ${l}`)
        : ["- Zero discrepancy detected across PO, Invoice, and GRN."]),
      `- **Potential Financial Exposure:** ${formatINR(targetTx.activeExposure)} (pre-payment hold; confirmed financial loss: ${formatINR(targetTx.confirmedLoss)})`,
      "",
      `**Recommended Verification Steps Before Approval:**`,
      ...checklist.map((step, i) => `${i + 1}. ${step}`),
    ].join("\n");
  }

  // Default portfolio investigation summary
  return [
    `**ProcureProof AI Portfolio Summary (DEMO DATA)**`,
    "",
    `- **Total Transactions:** ${snapshot.totalTransactions} (${snapshot.matchedTransactions} matched, ${snapshot.flaggedTransactions} flagged historically, ${snapshot.openFlaggedTransactions} currently open/under review)`,
    `- **Total Active Potential Exposure:** ${formatINR(snapshot.totalPotentialExposure)} (Overbilling: ${formatINR(snapshot.overbillingExposure)} · Duplicate Invoices: ${formatINR(snapshot.duplicateInvoiceExposure)} · Disputed/Unverified: ${formatINR(snapshot.disputedUnverifiedExposure)})`,
    `- **Confirmed Financial Loss:** ${formatINR(snapshot.confirmedLoss)}`,
    `- **Highest Discrepancy Rate:** ${highestRateSupplier.supplier.name} at ${formatPercent(highestRateSupplier.discrepancyRate)} (${highestRateSupplier.flaggedTransactions}/${highestRateSupplier.totalTransactions} flagged)`,
    "",
    `Try asking about a specific transaction (e.g., **TXN-2026-1046**), supplier (**Supplier B**), or pre-approval verification steps.`,
  ].join("\n");
}

import {
  DiscrepancyDetail,
  DiscrepancyType,
  EnrichedTransaction,
  ExposureCategory,
  MatchAnalysis,
  ProcurementTransaction,
  ReviewPriority,
  Supplier,
  SupplierRiskDna,
} from "../types/procurement";
import { formatINR } from "./formatters";

export const DISCREPANCY_LABELS: Record<DiscrepancyType, string> = {
  quantity_mismatch: "Quantity Mismatch",
  unit_price_mismatch: "Unit Price Mismatch",
  product_mismatch: "Product / SKU Mismatch",
  missing_document: "Missing Document",
  duplicate_invoice: "Duplicate Invoice",
};

function normalizeSku(value: string | undefined | null): string {
  return (value ?? "").trim().toUpperCase();
}

export function analyzeThreeWayMatch(
  tx: ProcurementTransaction,
  allTransactions: ProcurementTransaction[]
): MatchAnalysis {
  const discrepancies: DiscrepancyDetail[] = [];
  const explanationLines: string[] = [];

  const poAmount = tx.po ? tx.po.quantity * tx.po.unitPrice : 0;
  const invoicedAmount = tx.invoice ? tx.invoice.quantity * tx.invoice.unitPrice : 0;
  const receivedQty = tx.grn ? tx.grn.receivedQuantity : 0;
  const expectedPayableAtPoPrice =
    tx.po && tx.grn ? receivedQty * tx.po.unitPrice : 0;

  let duplicateOfTransactionId: string | undefined;
  if (tx.invoice?.number) {
    const invNumberNorm = tx.invoice.number.trim().toUpperCase();
    const matches = allTransactions
      .filter(
        (other) =>
          other.invoice?.number &&
          other.invoice.number.trim().toUpperCase() === invNumberNorm
      )
      .sort((a, b) => {
        const dateCmp = a.date.localeCompare(b.date);
        return dateCmp !== 0 ? dateCmp : a.id.localeCompare(b.id);
      });

    if (matches.length > 1 && matches[0].id !== tx.id) {
      duplicateOfTransactionId = matches[0].id;
    }
  }

  // 1. Check Missing Documents
  const missingDocs: string[] = [];
  if (!tx.po) missingDocs.push("Purchase Order (PO)");
  if (!tx.invoice) missingDocs.push("Supplier Invoice");
  if (!tx.grn) missingDocs.push("Goods Received Note (GRN)");

  if (missingDocs.length > 0) {
    const unverifiedAmt = invoicedAmount > 0 ? invoicedAmount : poAmount;
    const formula = !tx.grn && tx.invoice
      ? `Invoiced ${formatINR(invoicedAmount)} with 0 verified received units (GRN absent)`
      : `Missing ${missingDocs.join(", ")} prevents 3-way verification`;
    discrepancies.push({
      type: "missing_document",
      label: `Missing ${missingDocs.join(" & ")}`,
      summary: `Required verification document missing: ${missingDocs.join(", ")}. Payment cannot be verified against physical receipt.`,
      formula,
      amountImpact: unverifiedAmt,
    });
    explanationLines.push(
      `Missing ${missingDocs.join(", ")}: full billed value of ${formatINR(unverifiedAmt)} remains unverified until documentation is recorded.`
    );
  }

  // 2. Check Duplicate Invoice Number
  if (duplicateOfTransactionId && tx.invoice) {
    discrepancies.push({
      type: "duplicate_invoice",
      label: "Duplicate Invoice Number",
      summary: `Invoice ${tx.invoice.number} matches an earlier recorded submission (${duplicateOfTransactionId}).`,
      formula: `Duplicate submission exposure = ${formatINR(invoicedAmount)} (excluded from original settled entry ${duplicateOfTransactionId})`,
      amountImpact: invoicedAmount,
    });
    explanationLines.push(
      `Duplicate invoice ${tx.invoice.number} detected: already logged under ${duplicateOfTransactionId}. Full invoice amount (${formatINR(invoicedAmount)}) is held to prevent duplicate payout.`
    );
  }

  // 3. Check Product / SKU Mismatch
  if (tx.po && tx.invoice) {
    const poSku = normalizeSku(tx.po.itemCode);
    const invSku = normalizeSku(tx.invoice.itemCode);
    const grnSku = tx.grn ? normalizeSku(tx.grn.itemCode) : poSku;

    if (poSku !== invSku || (tx.grn && poSku !== grnSku)) {
      discrepancies.push({
        type: "product_mismatch",
        label: "Product / SKU Mismatch",
        summary: `PO specifies ${tx.po.itemCode} (${tx.po.itemName}), whereas Invoice bills ${tx.invoice.itemCode} (${tx.invoice.itemName})${tx.grn ? ` and GRN logged ${tx.grn.itemCode}` : ""}.`,
        formula: `Unauthorized SKU substitution across ${tx.invoice.quantity} invoiced units = ${formatINR(invoicedAmount)} disputed`,
        amountImpact: invoicedAmount,
      });
      explanationLines.push(
        `Product mismatch: PO requested ${tx.po.itemCode} (${tx.po.itemName}) but supplier billed ${tx.invoice.itemCode} (${tx.invoice.itemName}). Full billed amount (${formatINR(invoicedAmount)}) is disputed.`
      );
    }
  }

  // 4. Quantity & Unit Price Variances (evaluated independently so multi-discrepancy explains both)
  let quantityVarianceAmount = 0;
  let priceVarianceAmount = 0;
  let unreceivedUnits = 0;
  let priceDeltaPerUnit = 0;

  if (tx.po && tx.invoice && tx.grn && !duplicateOfTransactionId) {
    const poQty = tx.po.quantity;
    const invQty = tx.invoice.quantity;
    const grnQty = tx.grn.receivedQuantity;
    const poPrice = tx.po.unitPrice;
    const invPrice = tx.invoice.unitPrice;

    unreceivedUnits = Math.max(0, invQty - grnQty);
    priceDeltaPerUnit = invPrice - poPrice;

    const hasQtyDiff = invQty !== poQty || invQty !== grnQty || grnQty !== poQty;
    const hasPriceDiff = invPrice !== poPrice;

    if (hasQtyDiff) {
      quantityVarianceAmount = unreceivedUnits * poPrice;
      const qtyParts: string[] = [];
      if (invQty !== grnQty) {
        qtyParts.push(
          `${invQty - grnQty > 0 ? "+" : ""}${invQty - grnQty} units vs GRN (${invQty} invoiced vs ${grnQty} received)`
        );
      }
      if (invQty !== poQty) {
        qtyParts.push(
          `${invQty - poQty > 0 ? "+" : ""}${invQty - poQty} units vs PO (${invQty} invoiced vs ${poQty} ordered)`
        );
      }
      if (grnQty !== poQty) {
        qtyParts.push(
          `${grnQty - poQty} units received vs PO (${grnQty} received vs ${poQty} ordered)`
        );
      }

      discrepancies.push({
        type: "quantity_mismatch",
        label: "Quantity Mismatch",
        summary: `Quantity variance across PO (${poQty}), Invoice (${invQty}), and GRN (${grnQty}): ${qtyParts.join("; ")}.`,
        formula:
          unreceivedUnits > 0
            ? `${unreceivedUnits} unreceived units × ${formatINR(poPrice)} PO unit price = ${formatINR(quantityVarianceAmount)}`
            : `Received ${grnQty} units vs PO ${poQty} units (invoiced ${invQty})`,
        amountImpact: quantityVarianceAmount,
      });

      if (unreceivedUnits > 0) {
        explanationLines.push(
          `Quantity variance: Supplier billed ${invQty} units while GRN confirmed ${grnQty} units received (${unreceivedUnits} unreceived units × ${formatINR(poPrice)} PO price = ${formatINR(quantityVarianceAmount)}).`
        );
      }
    }

    if (hasPriceDiff) {
      priceVarianceAmount = invQty * priceDeltaPerUnit;
      const pct = poPrice > 0 ? ((priceDeltaPerUnit / poPrice) * 100).toFixed(1) : "0.0";
      discrepancies.push({
        type: "unit_price_mismatch",
        label: "Unit Price Mismatch",
        summary: `Invoiced unit price (${formatINR(invPrice)}) differs from agreed PO price (${formatINR(poPrice)}) by ${priceDeltaPerUnit > 0 ? "+" : ""}${formatINR(priceDeltaPerUnit)}/unit (${priceDeltaPerUnit > 0 ? "+" : ""}${pct}%).`,
        formula: `${invQty} invoiced units × (${formatINR(invPrice)} − ${formatINR(poPrice)}) = ${formatINR(priceVarianceAmount)}`,
        amountImpact: Math.max(0, priceVarianceAmount),
      });

      explanationLines.push(
        `Price variance: Unit rate billed at ${formatINR(invPrice)} vs agreed PO rate ${formatINR(poPrice)} (+${formatINR(priceDeltaPerUnit)}/unit across ${invQty} invoiced units = ${formatINR(priceVarianceAmount)}).`
      );
    }
  }

  // Deterministic anti-double-counting exposure assignment
  let potentialExposure = 0;
  let exposureCategory: ExposureCategory = "none";

  if (duplicateOfTransactionId) {
    potentialExposure = invoicedAmount;
    exposureCategory = "duplicate_invoice";
  } else if (missingDocs.length > 0) {
    potentialExposure = invoicedAmount > 0 ? invoicedAmount : poAmount;
    exposureCategory = "disputed_unverified";
  } else if (discrepancies.some((d) => d.type === "product_mismatch")) {
    potentialExposure = invoicedAmount;
    exposureCategory = "disputed_unverified";
  } else if (tx.po && tx.invoice && tx.grn) {
    const netVariance = Math.max(0, invoicedAmount - expectedPayableAtPoPrice);
    if (netVariance > 0) {
      potentialExposure = netVariance;
      exposureCategory = "overbilling";
      if (discrepancies.length > 1) {
        explanationLines.push(
          `Combined benchmark check: ${formatINR(invoicedAmount)} invoiced − (${receivedQty} received × ${formatINR(tx.po.unitPrice)} PO price) = ${formatINR(netVariance)} potential exposure (pre-payment, not confirmed loss).`
        );
      }
    }
  }

  const discrepancyTypes = Array.from(
    new Set(discrepancies.map((d) => d.type))
  );

  return {
    isFlagged: discrepancies.length > 0,
    discrepancyTypes,
    discrepancies,
    potentialExposure,
    exposureCategory,
    expectedPayableAtPoPrice,
    invoicedAmount,
    poAmount,
    overbillingBreakdown: {
      quantityVarianceAmount,
      priceVarianceAmount,
      unreceivedUnits,
      priceDeltaPerUnit,
    },
    duplicateOfTransactionId,
    explanationLines,
  };
}

export function enrichTransactions(
  transactions: ProcurementTransaction[],
  suppliers: Supplier[]
): EnrichedTransaction[] {
  const supplierMap = new Map(suppliers.map((s) => [s.id, s]));

  return transactions.map((tx) => {
    const supplier = supplierMap.get(tx.supplierId) ?? suppliers[0];
    const analysis = analyzeThreeWayMatch(tx, transactions);

    const isResolved = tx.resolutionStatus === "Resolved";
    const confirmedLoss =
      isResolved && tx.resolution ? tx.resolution.confirmedLossAmount : 0;
    const activeExposure = isResolved ? 0 : analysis.potentialExposure;

    return {
      ...tx,
      supplier,
      analysis,
      activeExposure,
      confirmedLoss,
    };
  });
}

export function computeSupplierRiskDna(
  suppliers: Supplier[],
  enrichedTransactions: EnrichedTransaction[]
): SupplierRiskDna[] {
  return suppliers.map((supplier) => {
    const supTxns = enrichedTransactions.filter(
      (t) => t.supplierId === supplier.id
    );
    const totalTransactions = supTxns.length;
    const flaggedTxns = supTxns.filter((t) => t.analysis.isFlagged);
    const flaggedTransactions = flaggedTxns.length;
    const matchedTransactions = totalTransactions - flaggedTransactions;
    const openFlaggedTransactions = flaggedTxns.filter(
      (t) => t.resolutionStatus !== "Resolved"
    ).length;

    const discrepancyRate =
      totalTransactions > 0
        ? (flaggedTransactions / totalTransactions) * 100
        : 0;

    const patternCounts = new Map<DiscrepancyType, number>();
    for (const tx of flaggedTxns) {
      for (const dtype of tx.analysis.discrepancyTypes) {
        patternCounts.set(dtype, (patternCounts.get(dtype) ?? 0) + 1);
      }
    }

    const recurringPatterns = Array.from(patternCounts.entries())
      .map(([type, count]) => ({
        type,
        label: DISCREPANCY_LABELS[type],
        count,
      }))
      .sort((a, b) => b.count - a.count);

    const potentialExposure = supTxns.reduce(
      (sum, t) => sum + t.activeExposure,
      0
    );
    const confirmedLoss = supTxns.reduce((sum, t) => sum + t.confirmedLoss, 0);

    let reviewPriority: ReviewPriority = "Routine";
    if (discrepancyRate >= 25 || openFlaggedTransactions >= 3) {
      reviewPriority = "High Priority";
    } else if (discrepancyRate >= 4 || openFlaggedTransactions >= 1) {
      reviewPriority = "Elevated";
    }

    const evidenceSummary: string[] = [];
    if (flaggedTransactions === 0) {
      evidenceSummary.push(
        `All ${totalTransactions} recorded transactions matched 3-way verification rules (PO, Invoice, and GRN) with zero price, quantity, or SKU variances.`
      );
      evidenceSummary.push(
        "No duplicate invoice submissions or missing receipt records observed in current audit history."
      );
    } else {
      evidenceSummary.push(
        `${flaggedTransactions} of ${totalTransactions} transactions (${discrepancyRate.toFixed(1)}%) exhibited verifiable 3-way matching variances.`
      );
      for (const pattern of recurringPatterns) {
        evidenceSummary.push(
          `${pattern.label} documented in ${pattern.count} transaction${pattern.count > 1 ? "s" : ""}.`
        );
      }
      evidenceSummary.push(
        `Active pre-payment exposure under review stands at ${formatINR(potentialExposure)} (potential discrepancy, not confirmed loss).`
      );
    }

    return {
      supplier,
      totalTransactions,
      matchedTransactions,
      flaggedTransactions,
      openFlaggedTransactions,
      discrepancyRate,
      recurringPatterns,
      potentialExposure,
      confirmedLoss,
      reviewPriority,
      evidenceSummary,
    };
  });
}

export type NavSection =
  | "dashboard"
  | "matching"
  | "transactions"
  | "suppliers"
  | "leakage"
  | "copilot"
  | "resolution"
  | "reports";

export type DiscrepancyType =
  | "quantity_mismatch"
  | "unit_price_mismatch"
  | "product_mismatch"
  | "missing_document"
  | "duplicate_invoice";

export type ResolutionStatus =
  | "Matched"
  | "Open"
  | "Under Review"
  | "Awaiting Supplier Clarification"
  | "Resolved";

export type ExposureCategory =
  | "none"
  | "overbilling"
  | "duplicate_invoice"
  | "disputed_unverified";

export type ReviewPriority = "Routine" | "Elevated" | "High Priority";

export interface PurchaseOrderDoc {
  number: string;
  date: string;
  itemCode: string;
  itemName: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
}

export interface InvoiceDoc {
  number: string;
  date: string;
  itemCode: string;
  itemName: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
}

export interface GrnDoc {
  number: string;
  date: string;
  itemCode: string;
  itemName: string;
  receivedQuantity: number;
}

export interface DiscrepancyDetail {
  type: DiscrepancyType;
  label: string;
  summary: string;
  formula: string;
  amountImpact: number;
}

export interface MatchAnalysis {
  isFlagged: boolean;
  discrepancyTypes: DiscrepancyType[];
  discrepancies: DiscrepancyDetail[];
  potentialExposure: number;
  exposureCategory: ExposureCategory;
  expectedPayableAtPoPrice: number;
  invoicedAmount: number;
  poAmount: number;
  overbillingBreakdown: {
    quantityVarianceAmount: number;
    priceVarianceAmount: number;
    unreceivedUnits: number;
    priceDeltaPerUnit: number;
  };
  duplicateOfTransactionId?: string;
  explanationLines: string[];
}

export interface InvestigationNote {
  id: string;
  author: string;
  timestamp: string;
  text: string;
}

export interface ResolutionRecord {
  outcome: string;
  confirmedLossAmount: number;
  preventedExposureAmount: number;
  resolvedBy: string;
  resolvedAt: string;
  summary: string;
}

export type SupplierId = "SUP-A" | "SUP-B" | "SUP-C";

export interface Supplier {
  id: SupplierId;
  code: string;
  name: string;
  category: string;
  city: string;
  gstin: string;
  paymentTerms: string;
  accountManager: string;
}

export interface ProcurementTransaction {
  id: string;
  date: string;
  supplierId: SupplierId;
  department: string;
  po: PurchaseOrderDoc | null;
  invoice: InvoiceDoc | null;
  grn: GrnDoc | null;
  resolutionStatus: ResolutionStatus;
  notes: InvestigationNote[];
  resolution?: ResolutionRecord;
  isFeaturedDemo?: boolean;
  demoScenarioLabel?: string;
}

export interface EnrichedTransaction extends ProcurementTransaction {
  supplier: Supplier;
  analysis: MatchAnalysis;
  activeExposure: number;
  confirmedLoss: number;
}

export interface SupplierRiskDna {
  supplier: Supplier;
  totalTransactions: number;
  matchedTransactions: number;
  flaggedTransactions: number;
  openFlaggedTransactions: number;
  discrepancyRate: number;
  recurringPatterns: Array<{
    type: DiscrepancyType;
    label: string;
    count: number;
  }>;
  potentialExposure: number;
  confirmedLoss: number;
  reviewPriority: ReviewPriority;
  evidenceSummary: string[];
}

export interface CopilotMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  source?: "gemini" | "deterministic-fallback";
  modelLabel?: string;
  scopeLabel?: string;
}

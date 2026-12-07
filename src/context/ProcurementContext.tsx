import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { DEMO_SUPPLIERS, INITIAL_TRANSACTIONS } from "../data/demoData";
import {
  CopilotMessage,
  EnrichedTransaction,
  NavSection,
  ProcurementTransaction,
  ResolutionRecord,
  ResolutionStatus,
  Supplier,
  SupplierId,
  SupplierRiskDna,
} from "../types/procurement";
import {
  computePortfolioSnapshot,
  PortfolioSnapshot,
} from "../utils/copilotFallback";
import {
  computeSupplierRiskDna,
  enrichTransactions,
} from "../utils/matchingEngine";

const STORAGE_KEY = "procureproof_transactions_v1";

interface NavigationOptions {
  transactionId?: string | null;
  supplierId?: SupplierId | null;
}

interface ProcurementContextValue {
  activeSection: NavSection;
  navigateTo: (section: NavSection, options?: NavigationOptions) => void;
  suppliers: Supplier[];
  rawTransactions: ProcurementTransaction[];
  transactions: EnrichedTransaction[];
  supplierRiskDna: SupplierRiskDna[];
  portfolioSnapshot: PortfolioSnapshot;
  selectedTransactionId: string | null;
  setSelectedTransactionId: (id: string | null) => void;
  selectedSupplierId: SupplierId | null;
  setSelectedSupplierId: (id: SupplierId | null) => void;
  addInvestigationNote: (txId: string, text: string, author?: string) => void;
  updateTransactionResolution: (
    txId: string,
    status: ResolutionStatus,
    resolution?: ResolutionRecord
  ) => void;
  addSimulatedTransaction: (tx: ProcurementTransaction) => void;
  resetDemoData: () => void;
  copilotMessages: CopilotMessage[];
  setCopilotMessages: React.Dispatch<React.SetStateAction<CopilotMessage[]>>;
}

const ProcurementContext = createContext<ProcurementContextValue | null>(null);

function loadStoredTransactions(): ProcurementTransaction[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_TRANSACTIONS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as ProcurementTransaction[];
    }
    return INITIAL_TRANSACTIONS;
  } catch {
    return INITIAL_TRANSACTIONS;
  }
}

export const ProcurementProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [activeSection, setActiveSection] = useState<NavSection>("dashboard");
  const [rawTransactions, setRawTransactions] = useState<
    ProcurementTransaction[]
  >(() => loadStoredTransactions());
  const [selectedTransactionId, setSelectedTransactionId] = useState<
    string | null
  >("TXN-2026-1046");
  const [selectedSupplierId, setSelectedSupplierId] =
    useState<SupplierId | null>("SUP-B");
  const [copilotMessages, setCopilotMessages] = useState<CopilotMessage[]>([
    {
      id: "welcome-msg",
      role: "assistant",
      content:
        "Welcome to **ProcureProof AI Investigation Copilot** (DEMO DATA). Ask about any flagged transaction, supplier discrepancy pattern, pre-payment exposure breakdown, or pre-approval verification checklist.",
      timestamp: new Date().toISOString(),
      source: "deterministic-fallback",
      modelLabel: "System Brief",
    },
  ]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(rawTransactions));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [rawTransactions]);

  const transactions = useMemo(
    () => enrichTransactions(rawTransactions, DEMO_SUPPLIERS),
    [rawTransactions]
  );

  const supplierRiskDna = useMemo(
    () => computeSupplierRiskDna(DEMO_SUPPLIERS, transactions),
    [transactions]
  );

  const portfolioSnapshot = useMemo(
    () => computePortfolioSnapshot(transactions),
    [transactions]
  );

  const navigateTo = (section: NavSection, options?: NavigationOptions) => {
    if (options?.transactionId !== undefined) {
      setSelectedTransactionId(options.transactionId);
    }
    if (options?.supplierId !== undefined) {
      setSelectedSupplierId(options.supplierId);
    }
    setActiveSection(section);
  };

  const addInvestigationNote = (
    txId: string,
    text: string,
    author = "Priya Nair"
  ) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    setRawTransactions((prev) =>
      prev.map((tx) => {
        if (tx.id !== txId) return tx;
        const newNote = {
          id: `note-${Date.now()}`,
          author,
          timestamp: new Date().toISOString(),
          text: trimmed,
        };
        return {
          ...tx,
          notes: [...tx.notes, newNote],
        };
      })
    );
  };

  const updateTransactionResolution = (
    txId: string,
    status: ResolutionStatus,
    resolution?: ResolutionRecord
  ) => {
    setRawTransactions((prev) =>
      prev.map((tx) => {
        if (tx.id !== txId) return tx;
        return {
          ...tx,
          resolutionStatus: status,
          resolution:
            status === "Resolved"
              ? resolution ?? tx.resolution
              : undefined,
        };
      })
    );
  };

  const addSimulatedTransaction = (tx: ProcurementTransaction) => {
    setRawTransactions((prev) => [tx, ...prev]);
    setSelectedTransactionId(tx.id);
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setRawTransactions(INITIAL_TRANSACTIONS);
    setSelectedTransactionId("TXN-2026-1046");
    setSelectedSupplierId("SUP-B");
  };

  return (
    <ProcurementContext.Provider
      value={{
        activeSection,
        navigateTo,
        suppliers: DEMO_SUPPLIERS,
        rawTransactions,
        transactions,
        supplierRiskDna,
        portfolioSnapshot,
        selectedTransactionId,
        setSelectedTransactionId,
        selectedSupplierId,
        setSelectedSupplierId,
        addInvestigationNote,
        updateTransactionResolution,
        addSimulatedTransaction,
        resetDemoData,
        copilotMessages,
        setCopilotMessages,
      }}
    >
      {children}
    </ProcurementContext.Provider>
  );
};

export function useProcurement(): ProcurementContextValue {
  const ctx = useContext(ProcurementContext);
  if (!ctx) {
    throw new Error("useProcurement must be used within ProcurementProvider");
  }
  return ctx;
}

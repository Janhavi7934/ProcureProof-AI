import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  GitCompare,
  MessageSquarePlus,
  Send,
} from "lucide-react";
import { useProcurement } from "../../context/ProcurementContext";
import { ResolutionStatus } from "../../types/procurement";
import {
  formatDateShort,
  formatDateTime,
  formatINR,
} from "../../utils/formatters";
import { StatusLabel } from "../Common/StatusIndicator";

const RESOLUTION_OUTCOMES = [
  "Credit Note Issued by Supplier",
  "Revised Invoice Received & Matched",
  "Missing GRN Verified & Recorded",
  "Duplicate Invoice Voided Pre-Payment",
  "Confirmed Financial Loss Recorded",
];

export const ResolutionCentreView: React.FC = () => {
  const {
    transactions,
    selectedTransactionId,
    setSelectedTransactionId,
    addInvestigationNote,
    updateTransactionResolution,
    navigateTo,
  } = useProcurement();

  const [queueFilter, setQueueFilter] = useState<"ACTIVE" | "RESOLVED" | "ALL">(
    "ALL"
  );
  const [noteInput, setNoteInput] = useState("");
  const [outcome, setOutcome] = useState(RESOLUTION_OUTCOMES[0]);
  const [confirmedLossInput, setConfirmedLossInput] = useState<number>(0);
  const [resolutionSummary, setResolutionSummary] = useState("");
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const flaggedList = useMemo(() => {
    return transactions
      .filter((t) => t.analysis.isFlagged)
      .filter((t) => {
        if (queueFilter === "ACTIVE") return t.resolutionStatus !== "Resolved";
        if (queueFilter === "RESOLVED") return t.resolutionStatus === "Resolved";
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, queueFilter]);

  const activeCase = useMemo(() => {
    const matchSelected = flaggedList.find(
      (t) => t.id === selectedTransactionId
    );
    return matchSelected ?? flaggedList[0] ?? null;
  }, [flaggedList, selectedTransactionId]);

  useEffect(() => {
    if (activeCase?.resolution) {
      setOutcome(activeCase.resolution.outcome);
      setConfirmedLossInput(activeCase.resolution.confirmedLossAmount);
      setResolutionSummary(activeCase.resolution.summary);
    } else {
      setOutcome(RESOLUTION_OUTCOMES[0]);
      setConfirmedLossInput(0);
      setResolutionSummary("");
    }
    setFeedbackMessage(null);
  }, [activeCase?.id, activeCase?.resolution]);

  const handleStatusChange = (newStatus: ResolutionStatus) => {
    if (!activeCase) return;
    if (newStatus === "Resolved") {
      const safeLoss = Math.max(
        0,
        Math.min(
          activeCase.analysis.potentialExposure,
          Number(confirmedLossInput) || 0
        )
      );
      const prevented = Math.max(
        0,
        activeCase.analysis.potentialExposure - safeLoss
      );
      updateTransactionResolution(activeCase.id, "Resolved", {
        outcome,
        confirmedLossAmount: safeLoss,
        preventedExposureAmount: prevented,
        resolvedBy: "Priya Nair",
        resolvedAt: new Date().toISOString(),
        summary:
          resolutionSummary.trim() ||
          `${outcome}. Verified pre-payment reconciliation completed.`,
      });
      setFeedbackMessage(
        `Case ${activeCase.id} marked Resolved (Prevented exposure: ${formatINR(prevented)}).`
      );
    } else {
      updateTransactionResolution(activeCase.id, newStatus);
      setFeedbackMessage(`Case ${activeCase.id} status updated to ${newStatus}.`);
    }
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCase || !noteInput.trim()) return;
    addInvestigationNote(activeCase.id, noteInput, "Priya Nair");
    setNoteInput("");
    setFeedbackMessage("Investigation note recorded.");
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Queue */}
      <aside className="lg:col-span-4 bg-white rounded-xl border border-[#BFCFD9] shadow-sm overflow-hidden">
        <div className="p-4 border-b border-[#D2DFE9] space-y-3">
          <div>
            <h2 className="text-[15.5px] font-semibold text-[#172D46]">
              Flagged Discrepancy Queue
            </h2>
            <p className="text-[12px] text-[#5B6F82]">
              Select a case to review evidence and record resolution
            </p>
          </div>
          <div className="grid grid-cols-3 p-1 bg-[#EAF0F4] rounded-lg border border-[#C2D2DF] text-[12px]">
            {(["ALL", "ACTIVE", "RESOLVED"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setQueueFilter(tab)}
                className={`py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                  queueFilter === tab
                    ? "bg-[#345875] text-white shadow-xs"
                    : "text-[#5B6F82] hover:text-[#172D46]"
                }`}
              >
                {tab === "ALL"
                  ? "All Flagged"
                  : tab === "ACTIVE"
                  ? "Open / Active"
                  : "Resolved"}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-[#E7EEF3] max-h-[640px] overflow-y-auto">
          {flaggedList.length === 0 ? (
            <div className="p-6 text-center text-[13px] text-[#5B6F82]">
              No cases in this filter view.
            </div>
          ) : (
            flaggedList.map((tx) => {
              const isSelected = activeCase?.id === tx.id;
              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => setSelectedTransactionId(tx.id)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-[#345875]/10 ring-1 ring-inset ring-[#345875]/45"
                      : "hover:bg-[#EAF0F4]/75"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[13px] font-semibold text-[#172D46]">
                      {tx.id}
                    </span>
                    <span className="font-mono text-[12.5px] font-semibold tabular-nums text-[#964950]">
                      {formatINR(tx.analysis.potentialExposure)}
                    </span>
                  </div>
                  <div className="text-[12.5px] text-[#172D46] mt-0.5 truncate">
                    {tx.supplier.name}
                  </div>
                  <div className="text-[11.5px] text-[#5B6F82] mt-1 truncate">
                    {tx.analysis.discrepancies.map((d) => d.label).join(" · ")}
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <StatusLabel status={tx.resolutionStatus} />
                    <span className="text-[11px] text-[#5B6F82]">
                      {formatDateShort(tx.date)}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Case Workbench */}
      <section className="lg:col-span-8 space-y-5">
        {!activeCase ? (
          <div className="bg-white rounded-xl border border-[#BFCFD9] shadow-sm p-10 text-center">
            <CheckCircle2 className="w-8 h-8 text-[#397F78] mx-auto mb-2" />
            <h3 className="text-[15px] font-semibold text-[#172D46]">
              No Flagged Case Selected
            </h3>
            <p className="text-[13px] text-[#5B6F82] mt-1">
              Switch filter tabs or select a transaction from the queue.
            </p>
          </div>
        ) : (
          <>
            {/* Case Header & Quick Match Link */}
            <div className="bg-white rounded-xl border border-[#BFCFD9] shadow-sm p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-[16px] font-semibold text-[#172D46]">
                      {activeCase.id}
                    </span>
                    <span className="text-[#BDCEDB]" aria-hidden="true">·</span>
                    <StatusLabel status={activeCase.resolutionStatus} />
                  </div>
                  <p className="text-[13px] text-[#5B6F82] mt-1">
                    {activeCase.supplier.name} · PO:{" "}
                    <span className="font-mono text-[#172D46]">
                      {activeCase.po?.number ?? "MISSING"}
                    </span>{" "}
                    · Invoice:{" "}
                    <span className="font-mono text-[#172D46]">
                      {activeCase.invoice?.number ?? "MISSING"}
                    </span>{" "}
                    · GRN:{" "}
                    <span className="font-mono text-[#172D46]">
                      {activeCase.grn?.number ?? "MISSING"}
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    navigateTo("matching", { transactionId: activeCase.id })
                  }
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-[12.5px] font-medium text-[#172D46] bg-[#EAF0F4] border border-[#C2D2DF] hover:bg-[#D4E0E8] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <GitCompare className="w-4 h-4 text-[#345875]" />
                  <span>View 3-Way Documents</span>
                </button>
              </div>

              {feedbackMessage && (
                <div className="mt-4 px-3.5 py-2 rounded-lg bg-[#397F78]/12 text-[#2A635D] text-[12.5px] font-semibold border border-[#397F78]/30">
                  {feedbackMessage}
                </div>
              )}

              {/* Discrepancy Evidence List */}
              <div className="mt-4 pt-4 border-t border-[#E4ECF2] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-[#172D46]">
                    Discrepancy Evidence
                  </span>
                  <span className="font-mono text-[14px] font-semibold text-[#964950] tabular-nums">
                    Exposure: {formatINR(activeCase.analysis.potentialExposure)}
                  </span>
                </div>
                {activeCase.analysis.discrepancies.map((d, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-lg bg-[#EAF0F4] border border-[#C2D2DF] space-y-1"
                  >
                    <div className="flex items-center gap-2 text-[13px] font-semibold text-[#172D46]">
                      <AlertTriangle className="w-4 h-4 text-[#B9656D] shrink-0" />
                      <span>{d.label}</span>
                    </div>
                    <p className="text-[12.5px] text-[#172D46]">{d.summary}</p>
                    <p className="text-[12px] font-mono text-[#5B6F82]">
                      {d.formula}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Workflow Status & Resolution Details */}
            <div className="bg-white rounded-xl border border-[#BFCFD9] shadow-sm p-5 space-y-4">
              <h3 className="text-[15px] font-semibold text-[#172D46]">
                Workflow Status & Resolution Sign-Off
              </h3>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => handleStatusChange("Under Review")}
                  className={`px-3.5 py-2 rounded-lg text-[12.5px] font-medium border transition-colors cursor-pointer ${
                    activeCase.resolutionStatus === "Under Review"
                      ? "bg-[#345875] text-white border-[#345875]"
                      : "bg-white text-[#172D46] border-[#BDCEDB] hover:bg-[#EAF0F4]"
                  }`}
                >
                  Set Under Review
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleStatusChange("Awaiting Supplier Clarification")
                  }
                  className={`px-3.5 py-2 rounded-lg text-[12.5px] font-medium border transition-colors cursor-pointer ${
                    activeCase.resolutionStatus ===
                    "Awaiting Supplier Clarification"
                      ? "bg-[#C39A59] text-white border-[#C39A59]"
                      : "bg-white text-[#172D46] border-[#BDCEDB] hover:bg-[#EAF0F4]"
                  }`}
                >
                  Set Awaiting Supplier Clarification
                </button>
              </div>

              <div className="pt-4 border-t border-[#E4ECF2] space-y-3">
                <div className="text-[13px] font-semibold text-[#172D46]">
                  Record Resolution Details
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11.5px] text-[#5B6F82] mb-1">
                      Resolution Outcome
                    </label>
                    <select
                      value={outcome}
                      onChange={(e) => setOutcome(e.target.value)}
                      className="w-full px-3 py-2 text-[13px] bg-[#EAF0F4] border border-[#C2D2DF] rounded-lg text-[#172D46] focus:outline-none focus:border-[#345875]"
                    >
                      {RESOLUTION_OUTCOMES.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11.5px] text-[#5B6F82] mb-1">
                      Confirmed Financial Loss (₹) — 0 if prevented pre-payment
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={activeCase.analysis.potentialExposure}
                      value={confirmedLossInput}
                      onChange={(e) =>
                        setConfirmedLossInput(Number(e.target.value))
                      }
                      className="w-full px-3 py-2 text-[13px] font-mono bg-[#EAF0F4] border border-[#C2D2DF] rounded-lg text-[#172D46] focus:outline-none focus:border-[#345875]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11.5px] text-[#5B6F82] mb-1">
                    Resolution Audit Summary
                  </label>
                  <textarea
                    rows={2}
                    value={resolutionSummary}
                    onChange={(e) => setResolutionSummary(e.target.value)}
                    placeholder="Document credit note reference, revised invoice number, or warehouse GRN verification..."
                    className="w-full px-3 py-2 text-[13px] bg-[#EAF0F4] border border-[#C2D2DF] rounded-lg text-[#172D46] placeholder-[#5B6F82] focus:outline-none focus:bg-white focus:border-[#345875]"
                  />
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span className="text-[12px] text-[#5B6F82] tabular-nums">
                    Prevented Financial Exposure:{" "}
                    <strong className="font-mono text-[#2A635D]">
                      {formatINR(
                        Math.max(
                          0,
                          activeCase.analysis.potentialExposure -
                            Math.max(0, Number(confirmedLossInput) || 0)
                        )
                      )}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleStatusChange("Resolved")}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-[13px] font-medium text-white bg-[#397F78] hover:bg-[#2D6862] shadow-xs transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Mark Case Resolved</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Investigation Notes */}
            <div className="bg-white rounded-xl border border-[#BFCFD9] shadow-sm p-5 space-y-4">
              <div className="flex items-center gap-2">
                <MessageSquarePlus className="w-4 h-4 text-[#345875]" />
                <h3 className="text-[15px] font-semibold text-[#172D46]">
                  Investigation Notes ({activeCase.notes.length})
                </h3>
              </div>

              <div className="space-y-2.5 max-h-56 overflow-y-auto">
                {activeCase.notes.length === 0 ? (
                  <p className="text-[12.5px] text-[#5B6F82]">
                    No investigation notes recorded yet for {activeCase.id}.
                  </p>
                ) : (
                  activeCase.notes.map((note) => (
                    <div
                      key={note.id}
                      className="p-3 rounded-lg bg-[#EAF0F4] border border-[#C2D2DF]"
                    >
                      <div className="flex items-center justify-between text-[11.5px] text-[#5B6F82]">
                        <span className="font-semibold text-[#172D46]">
                          {note.author}
                        </span>
                        <span>{formatDateTime(note.timestamp)}</span>
                      </div>
                      <p className="text-[13px] text-[#172D46] mt-1">
                        {note.text}
                      </p>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleAddNote} className="flex items-center gap-2.5">
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Add an investigation note or supplier correspondence log..."
                  className="flex-1 px-3 py-2 text-[13px] bg-[#EAF0F4] border border-[#C2D2DF] rounded-lg text-[#172D46] placeholder-[#5B6F82] focus:outline-none focus:bg-white focus:border-[#345875]"
                />
                <button
                  type="submit"
                  disabled={!noteInput.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-[13px] font-medium text-white bg-[#345875] hover:bg-[#294760] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Add Note</span>
                </button>
              </form>
            </div>
          </>
        )}
      </section>
    </div>
  );
};

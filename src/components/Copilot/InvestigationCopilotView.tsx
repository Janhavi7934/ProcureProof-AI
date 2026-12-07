import React, { useMemo, useRef, useState } from "react";
import { Bot, Send, Sparkles, Terminal } from "lucide-react";
import { useProcurement } from "../../context/ProcurementContext";
import { CopilotMessage, SupplierId } from "../../types/procurement";
import {
  buildCopilotContextPayload,
  generateDeterministicCopilotResponse,
} from "../../utils/copilotFallback";
import { formatDateTime, formatINR } from "../../utils/formatters";

const QUICK_PROMPTS = [
  "Why is this supplier flagged?",
  "Which supplier has the highest discrepancy rate?",
  "What amount is under review?",
  "What should I verify before approving this invoice?",
];

function renderFormattedLine(line: string, idx: number): React.ReactNode {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  const renderedParts = parts.map((part, pIdx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={pIdx} className="font-semibold text-[#172D46]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={pIdx}>{part}</React.Fragment>;
  });

  if (line.trim() === "") {
    return <div key={idx} className="h-2" />;
  }
  if (line.trim().startsWith("- ")) {
    const cleanLine = line.trim().slice(2);
    const bulletParts = cleanLine.split(/(\*\*[^*]+\*\*)/g).map((part, pIdx) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return (
          <strong key={pIdx} className="font-semibold text-[#172D46]">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={pIdx}>{part}</React.Fragment>;
    });
    return (
      <div key={idx} className="flex items-start gap-2 pl-2 text-[13.5px] leading-relaxed">
        <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#397F78] shrink-0" />
        <span>{bulletParts}</span>
      </div>
    );
  }
  return (
    <p key={idx} className="text-[13.5px] leading-relaxed">
      {renderedParts}
    </p>
  );
}

export const InvestigationCopilotView: React.FC = () => {
  const {
    transactions,
    supplierRiskDna,
    selectedTransactionId,
    setSelectedTransactionId,
    selectedSupplierId,
    setSelectedSupplierId,
    copilotMessages,
    setCopilotMessages,
  } = useProcurement();

  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const flaggedTransactions = useMemo(
    () => transactions.filter((t) => t.analysis.isFlagged),
    [transactions]
  );

  const focusedTx = useMemo(
    () =>
      transactions.find((t) => t.id === selectedTransactionId) ??
      flaggedTransactions[0] ??
      null,
    [transactions, selectedTransactionId, flaggedTransactions]
  );

  const focusedSupplier = useMemo(
    () =>
      supplierRiskDna.find((s) => s.supplier.id === selectedSupplierId) ??
      supplierRiskDna[1] ??
      supplierRiskDna[0],
    [supplierRiskDna, selectedSupplierId]
  );

  const handleAsk = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || isLoading) return;

    const userMsg: CopilotMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    setCopilotMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    const scopeLabel = `${focusedSupplier.supplier.name} | Focus TXN: ${focusedTx?.id ?? "Portfolio"}`;
    const contextSnapshot = buildCopilotContextPayload(
      transactions,
      supplierRiskDna,
      focusedTx?.id ?? null,
      focusedSupplier.supplier.id
    );

    try {
      const response = await fetch("/api/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          contextSnapshot,
          focusLabel: scopeLabel,
        }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        answer?: string;
        model?: string;
        reason?: string;
      };

      if (response.ok && data.ok && data.answer) {
        const assistantMsg: CopilotMessage = {
          id: `asst-${Date.now()}`,
          role: "assistant",
          content: data.answer,
          timestamp: new Date().toISOString(),
          source: "gemini",
          modelLabel: data.model ?? "Gemini 4 Hydrogen",
          scopeLabel,
        };
        setCopilotMessages((prev) => [...prev, assistantMsg]);
      } else {
        const fallbackText = generateDeterministicCopilotResponse(
          trimmed,
          transactions,
          supplierRiskDna,
          focusedTx?.id ?? null,
          focusedSupplier.supplier.id
        );
        const fallbackMsg: CopilotMessage = {
          id: `asst-${Date.now()}`,
          role: "assistant",
          content: fallbackText,
          timestamp: new Date().toISOString(),
          source: "deterministic-fallback",
          modelLabel: `Deterministic Fallback Engine (${
            data.reason ? "Gemini API unavailable" : "Offline mode"
          })`,
          scopeLabel,
        };
        setCopilotMessages((prev) => [...prev, fallbackMsg]);
      }
    } catch {
      const fallbackText = generateDeterministicCopilotResponse(
        trimmed,
        transactions,
        supplierRiskDna,
        focusedTx?.id ?? null,
        focusedSupplier.supplier.id
      );
      const fallbackMsg: CopilotMessage = {
        id: `asst-${Date.now()}`,
        role: "assistant",
        content: fallbackText,
        timestamp: new Date().toISOString(),
        source: "deterministic-fallback",
        modelLabel: "Deterministic Fallback Engine (Network/API unavailable)",
        scopeLabel,
      };
      setCopilotMessages((prev) => [...prev, fallbackMsg]);
    } finally {
      setIsLoading(false);
      setTimeout(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 60);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Context Panel */}
      <aside className="lg:col-span-4 bg-white rounded-xl border border-[#BFCFD9] shadow-sm p-5 space-y-5">
        <div>
          <h2 className="text-[15.5px] font-semibold text-[#172D46]">
            Investigation Context Scope
          </h2>
          <p className="text-[12.5px] text-[#5B6F82] mt-1">
            Responses are strictly calculated from live DEMO DATA records without fabrication.
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-[11.5px] font-medium text-[#5B6F82] mb-1">
              Focus Supplier
            </label>
            <select
              value={focusedSupplier.supplier.id}
              onChange={(e) =>
                setSelectedSupplierId(e.target.value as SupplierId)
              }
              className="w-full px-3 py-2 text-[13px] bg-[#EAF0F4] border border-[#C2D2DF] rounded-lg text-[#172D46] focus:outline-none focus:border-[#345875]"
            >
              {supplierRiskDna.map((s) => (
                <option key={s.supplier.id} value={s.supplier.id}>
                  {s.supplier.name} ({s.flaggedTransactions}/
                  {s.totalTransactions} flagged)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11.5px] font-medium text-[#5B6F82] mb-1">
              Focus Invoice / Transaction
            </label>
            <select
              value={focusedTx?.id ?? ""}
              onChange={(e) => setSelectedTransactionId(e.target.value)}
              className="w-full px-3 py-2 text-[13px] bg-[#EAF0F4] border border-[#C2D2DF] rounded-lg text-[#172D46] focus:outline-none focus:border-[#345875]"
            >
              {transactions.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.id} · {t.invoice?.number ?? "No Inv"} (
                  {t.analysis.isFlagged
                    ? formatINR(t.activeExposure)
                    : "Matched"}
                  )
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="pt-4 border-t border-[#E4ECF2] space-y-2">
          <div className="text-[12px] font-semibold text-[#172D46]">
            Suggested Investigation Queries
          </div>
          <div className="space-y-2">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={isLoading}
                onClick={() => handleAsk(q)}
                className="w-full text-left px-3 py-2 rounded-lg text-[12.5px] text-[#172D46] bg-[#EAF0F4] border border-[#CEDCE6] hover:bg-[#D4E0E8] hover:border-[#345875]/50 transition-colors cursor-pointer disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Right Chat Stream */}
      <section className="lg:col-span-8 bg-white rounded-xl border border-[#BFCFD9] shadow-sm flex flex-col h-[640px]">
        <div className="px-5 py-3.5 border-b border-[#D2DFE9] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#345875]/12 flex items-center justify-center">
              <Bot className="w-4.5 h-4.5 text-[#345875]" />
            </div>
            <div>
              <h2 className="text-[15px] font-semibold text-[#172D46]">
                Investigation Dialogue
              </h2>
              <p className="text-[11.5px] text-[#5B6F82]">
                Grounded in {transactions.length} transactions ·{" "}
                {focusedTx?.id ?? "Portfolio"}
              </p>
            </div>
          </div>
        </div>

        {/* Message List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {copilotMessages.map((msg) => {
            const isUser = msg.role === "user";
            return (
              <div
                key={msg.id}
                className={`flex ${isUser ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[88%] rounded-xl px-4 py-3 ${
                    isUser
                      ? "bg-[#172D46] text-white shadow-xs"
                      : "bg-[#EAF0F4] border border-[#C2D2DF] text-[#172D46]"
                  }`}
                >
                  {!isUser && (
                    <div className="flex flex-wrap items-center gap-2 pb-2 mb-2 border-b border-[#CDDCE7] text-[11px] text-[#5B6F82]">
                      {msg.source === "gemini" ? (
                        <Sparkles className="w-3.5 h-3.5 text-[#397F78]" />
                      ) : (
                        <Terminal className="w-3.5 h-3.5 text-[#C39A59]" />
                      )}
                      <span className="font-semibold text-[#172D46]">
                        {msg.modelLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDateTime(msg.timestamp)}</span>
                    </div>
                  )}

                  <div className="space-y-1">
                    {isUser ? (
                      <p className="text-[13.5px] leading-relaxed">
                        {msg.content}
                      </p>
                    ) : (
                      msg.content
                        .split("\n")
                        .map((line, i) => renderFormattedLine(line, i))
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-[#EAF0F4] border border-[#C2D2DF] rounded-xl px-4 py-3 text-[13px] text-[#5B6F82]">
                Analyzing live procurement records...
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk(input);
          }}
          className="p-4 border-t border-[#D2DFE9] flex items-center gap-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about flagged suppliers, exposure math, or pre-approval checks..."
            aria-label="Ask AI Investigation Copilot"
            className="flex-1 px-3.5 py-2.5 text-[13.5px] bg-[#EAF0F4] border border-[#C2D2DF] rounded-lg text-[#172D46] placeholder-[#5B6F82] focus:outline-none focus:bg-white focus:border-[#345875]"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-[13px] font-medium text-white bg-[#345875] hover:bg-[#294760] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>Ask</span>
          </button>
        </form>
      </section>
    </div>
  );
};

import React, { useState } from "react";
import { ProcurementProvider, useProcurement } from "./context/ProcurementContext";
import { Sidebar } from "./components/Layout/Sidebar";
import { TopBar } from "./components/Layout/TopBar";
import { DashboardView } from "./components/Dashboard/DashboardView";
import { DocumentMatchingView } from "./components/Matching/DocumentMatchingView";
import { TransactionsView } from "./components/Transactions/TransactionsView";
import { SupplierIntelligenceView } from "./components/Suppliers/SupplierIntelligenceView";
import { FinancialLeakageView } from "./components/Leakage/FinancialLeakageView";
import { InvestigationCopilotView } from "./components/Copilot/InvestigationCopilotView";
import { ResolutionCentreView } from "./components/Resolution/ResolutionCentreView";
import { ReportsView } from "./components/Reports/ReportsView";

const WorkspaceShell: React.FC = () => {
  const { activeSection } = useProcurement();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const renderSection = () => {
    switch (activeSection) {
      case "dashboard":
        return <DashboardView />;
      case "matching":
        return <DocumentMatchingView />;
      case "transactions":
        return <TransactionsView />;
      case "suppliers":
        return <SupplierIntelligenceView />;
      case "leakage":
        return <FinancialLeakageView />;
      case "copilot":
        return <InvestigationCopilotView />;
      case "resolution":
        return <ResolutionCentreView />;
      case "reports":
        return <ReportsView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <div className="min-h-screen flex bg-[#D4E0E8] text-[#172D46]">
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {renderSection()}
        </main>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <ProcurementProvider>
      <WorkspaceShell />
    </ProcurementProvider>
  );
}

import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  ShieldAlert,
} from "lucide-react";
import { ResolutionStatus, ReviewPriority } from "../../types/procurement";

export const StatusLabel: React.FC<{ status: ResolutionStatus }> = ({
  status,
}) => {
  switch (status) {
    case "Matched":
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2A635D] whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#397F78] shrink-0" />
          <span>Matched</span>
        </span>
      );
    case "Resolved":
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2A635D] whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#397F78] shrink-0" />
          <span>Resolved</span>
        </span>
      );
    case "Under Review":
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#345875] whitespace-nowrap">
          <Eye className="w-3.5 h-3.5 text-[#345875] shrink-0" />
          <span>Under Review</span>
        </span>
      );
    case "Awaiting Supplier Clarification":
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8C6A34] whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 text-[#C39A59] shrink-0" />
          <span>Awaiting Clarification</span>
        </span>
      );
    case "Open":
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#964950] whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 text-[#B9656D] shrink-0" />
          <span>Flagged · Open</span>
        </span>
      );
  }
};

export const PriorityLabel: React.FC<{ priority: ReviewPriority }> = ({
  priority,
}) => {
  if (priority === "High Priority") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#964950] whitespace-nowrap">
        <ShieldAlert className="w-3.5 h-3.5 text-[#B9656D] shrink-0" />
        <span>High Priority</span>
      </span>
    );
  }
  if (priority === "Elevated") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8C6A34] whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 text-[#C39A59] shrink-0" />
        <span>Elevated</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2A635D] whitespace-nowrap">
      <CheckCircle2 className="w-3.5 h-3.5 text-[#397F78] shrink-0" />
      <span>Routine</span>
    </span>
  );
};

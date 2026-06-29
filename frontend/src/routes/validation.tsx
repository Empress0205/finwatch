import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/finwatch/AppLayout";
import { ThumbsUp, ThumbsDown, Pencil, Cpu, Check } from "lucide-react";

export const Route = createFileRoute("/validation")({
  component: ValidationPage,
  head: () => ({ meta: [{ title: "Validation Panel - Bank of Tanzania" }] }),
});

const insights = [
  {
    category: "FX RISK",
    confidence: 78,
    body: "AI detects 78% probability of TZS depreciation exceeding 5% within next 90 days based on capital flow patterns and USD index trajectory.",
  },
  {
    category: "BANKING",
    confidence: 64,
    body: "Banking sector stress index elevated to HIGH. Correlation between regional bank distress and local NPL ratio suggests 2-quarter lag contagion effect.",
  },
  {
    category: "INFLATION",
    confidence: 71,
    body: "Inflation trajectory models suggest CPI will exceed 6% by Q2 2025 if oil prices remain above $90/barrel.",
    approved: true,
  },
];

function ValidationPage() {
  return (
    <AppLayout title="Human Validation Panel">
      <div className="flex flex-col h-full w-full pb-10">

        {/* Page Header */}
        <div className="mb-6 mt-2">
          <h1 className="text-[18px] font-bold text-foreground">
            Human Validation Panel
          </h1>
          <p className="text-[13px] text-muted-foreground mt-1">
            Review, approve or reject AI-generated risk insights
          </p>
        </div>

        <div className="space-y-5 flex-1 flex flex-col justify-stretch">
          {insights.map((i) => (
            <div key={i.category} className="bg-card border border-border rounded-3xl p-6">

              {/* Header */}
              <div className="flex items-center gap-3 mb-4">
                <div className="size-5 rounded flex items-center justify-center bg-[#22c55e]/10 border border-[#22c55e]/20 shrink-0">
                  <Cpu className="size-3 text-[#22c55e]" />
                </div>
                <div className="text-[10px] font-mono font-bold uppercase tracking-widest text-muted-foreground mr-2">
                  AI INSIGHT - {i.category}
                </div>

                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-[#f97316] bg-[#f97316]/10 border border-[#f97316]/30 text-[9px] font-mono font-bold tracking-wider">
                    {i.confidence}% confidence
                  </span>

                  {i.approved && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[#22c55e] bg-[#22c55e]/10 border border-[#22c55e]/30 text-[9px] font-mono font-bold tracking-wider">
                      <Check className="size-2.5" /> Approved
                    </span>
                  )}
                </div>
              </div>

              {/* Body */}
              <p className="text-[13px] text-foreground leading-relaxed font-medium pl-8">
                {i.body}
              </p>

              {/* Separator */}
              <div className="relative mt-8 mb-5 pl-8">
                <div className="absolute inset-0 flex items-center pl-8">
                  <div className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-card px-3 text-[9px] uppercase tracking-[0.2em] font-mono text-muted-foreground/60 font-bold">
                    Analyst Decision
                  </span>
                </div>
              </div>

              {/* Input Area */}
              <div className="pl-8">
                <textarea
                  className="w-full text-[13px] rounded-xl border border-border bg-muted/60 px-4 py-3 min-h-[100px] focus:outline-none focus:ring-1 focus:ring-primary/30 text-foreground placeholder:text-muted-foreground/50 resize-none"
                  placeholder="Add analyst comment or annotation..."
                />

                {/* Action Buttons */}
                <div className="mt-4 flex items-center gap-3">
                  <button className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-[11px] font-semibold text-[#22c55e] bg-[#22c55e]/10 border border-[#22c55e]/30 hover:bg-[#22c55e]/20 transition-colors">
                    <ThumbsUp className="size-3" />
                    Approve
                  </button>
                  <button className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-[11px] font-semibold text-[#ef4444] bg-[#ef4444]/10 border border-[#ef4444]/30 hover:bg-[#ef4444]/20 transition-colors">
                    <ThumbsDown className="size-3" />
                    Reject
                  </button>
                  <button className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-[11px] font-semibold text-muted-foreground bg-transparent border border-border hover:bg-muted transition-colors">
                    <Pencil className="size-3" />
                    Edit
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}

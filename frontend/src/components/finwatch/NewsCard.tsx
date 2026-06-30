import { useState } from "react";
import { ExternalLink, Copy } from "lucide-react";
import { NewsArticle } from "@/types/news";
import { SeverityBadge } from "./AppLayout";
import { Modal } from "./Modal";

interface NewsCardProps {
  article: NewsArticle;
}

export const NewsCard = ({ article }: NewsCardProps) => {
  const [showSummary, setShowSummary] = useState(false);

  return (
    <>
      <article className="bg-card border border-border hover:border-primary/30 transition-colors overflow-hidden flex rounded-3xl">
        {/* Severity stripe */}
        <div className="w-0.5 shrink-0" style={{ background: article.border }} />

        {/* Content */}
        <div className="flex-1 px-5 py-4">
          <div className="flex items-start gap-4">
            <div className="flex-1 min-w-0">
              {/* Meta */}
              <div className="flex items-center gap-2 mb-2">
                <SeverityBadge level={article.badgeLevel}>{article.badge}</SeverityBadge>
                <span className="text-[10px] font-mono font-semibold text-muted-foreground uppercase tracking-wider">
                  {article.src}
                </span>
                <span className="text-border">·</span>
                <span className="text-[10px] font-mono text-muted-foreground">{article.time}</span>
              </div>

              {/* Title */}
              <h3 className="text-[13px] font-semibold text-foreground leading-snug">
                {article.title}
              </h3>
              {article.body ? (
                <p className="mt-1.5 text-[11.5px] text-muted-foreground leading-relaxed line-clamp-2">
                  {article.body}
                </p>
              ) : (
                <p className="mt-1.5 text-[11.5px] text-muted-foreground/40 leading-relaxed italic line-clamp-2">
                  Summary pending — article content could not be retrieved from this source.
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-1.5 shrink-0 mt-0.5">
              <button
                onClick={() => setShowSummary(true)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[9.5px] font-mono uppercase tracking-wide border border-border text-muted-foreground hover:text-foreground hover:border-foreground/20 hover:bg-muted/40 transition-colors"
                title="View summary"
              >
                <Copy className="size-2.5" />
                Summary
              </button>
<a
                href={article.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[9.5px] font-mono uppercase tracking-wide border border-primary text-primary hover:bg-primary/5 transition-colors"
                title="Source"
              >
                <ExternalLink className="size-2.5" />
                Source
              </a>
            </div>
          </div>
        </div>
      </article>

      <Modal
        isOpen={showSummary}
        onClose={() => setShowSummary(false)}
        title={article.title}
        maxWidth="max-w-2xl"
      >
        {article.body ? (
          <>
            <p className="text-[12px] text-muted-foreground leading-relaxed mb-3">
              {/[.!?…]$/.test(article.body.trim()) ? article.body : article.body + "…"}
            </p>
            {!/[.!?]$/.test(article.body.trim()) && (
              <a
                href={article.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10.5px] font-mono text-primary hover:underline"
              >
                Read full article →
              </a>
            )}
          </>
        ) : (
          <p className="text-[12px] text-muted-foreground/50 leading-relaxed italic mb-4">
            No summary available. The article source could not be retrieved — this is common with paywalled or consent-gated pages. Click Source to read the original.
          </p>
        )}
        <p className="text-[10.5px] font-mono text-muted-foreground border-t border-border pt-3">
          Source: <strong>{article.src}</strong> · {article.time}
        </p>
      </Modal>
    </>
  );
};

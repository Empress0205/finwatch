import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { api, type ArticlesParams, type SentimentParams, type ArticleStatsParams, type ReportScope, type ReportPeriodType, type FeedConfig } from "@/lib/api";

export function useArticles(params?: ArticlesParams) {
  return useQuery({
    queryKey: ["articles", params],
    queryFn: () => api.getArticles(params),
    staleTime: 30_000,
    retry: 1,
    // Show the previous page while the next one loads (pagination/filters)
    placeholderData: keepPreviousData,
  });
}

export function useArticleStats(params?: ArticleStatsParams) {
  return useQuery({
    queryKey: ["article-stats", params],
    queryFn: () => api.getArticleStats(params),
    staleTime: 30_000,
    retry: 1,
    placeholderData: keepPreviousData,
  });
}

export function useArticle(id: number) {
  return useQuery({
    queryKey: ["article", id],
    queryFn: () => api.getArticle(id),
    staleTime: 60_000,
    retry: 1,
    enabled: id > 0,
  });
}

export function useAlerts(limit = 20, offset = 0, search = "", reviewed?: number, severity?: string, dateFrom?: string) {
  return useQuery({
    queryKey: ["alerts", limit, offset, search, reviewed, severity, dateFrom],
    queryFn: () => api.getAlerts(limit, offset, search, reviewed, severity, dateFrom),
    staleTime: 30_000,
    retry: 1,
  });
}

export function useAlertsCounts() {
  return useQuery({
    queryKey: ["alerts-counts"],
    queryFn: () => api.getAlertsCounts(),
    staleTime: 30_000,
    retry: 1,
  });
}

export function useSentimentSummary(params?: SentimentParams) {
  return useQuery({
    queryKey: ["sentiment-summary", params],
    queryFn: () => api.getSentimentSummary(params),
    staleTime: 60_000,
    retry: 1,
    placeholderData: keepPreviousData,
  });
}

export function useSentimentDrivers(params?: SentimentParams) {
  return useQuery({
    queryKey: ["sentiment-drivers", params],
    queryFn: () => api.getSentimentDrivers(params),
    staleTime: 60_000,
    retry: 1,
    placeholderData: keepPreviousData,
  });
}

export function useRiskScores() {
  return useQuery({
    queryKey: ["risk-scores"],
    queryFn: () => api.getRiskScores(),
    staleTime: 60_000,
    retry: 1,
  });
}

export function useRiskHistory(weeks = 12) {
  return useQuery({
    queryKey: ["risk-history", weeks],
    queryFn: () => api.getRiskHistory(weeks),
    staleTime: 300_000, // completed weeks only change when a week rolls over
    retry: 1,
  });
}

export function useAffectedSectors(days = 7) {
  return useQuery({
    queryKey: ["affected-sectors", days],
    queryFn: () => api.getAffectedSectors(days),
    staleTime: 60_000,
    retry: 1,
  });
}

export function useDashboardStats() {
  return useQuery({
    queryKey: ["dashboard-stats"],
    queryFn: () => api.getDashboardStats(),
    staleTime: 60_000,
    retry: 1,
    refetchInterval: 120_000,
  });
}

export function useLiveNews(limit = 10) {
  return useQuery({
    queryKey: ["live-news", limit],
    queryFn: () => api.getLiveNews(limit),
    staleTime: 30_000,
    retry: 1,
    refetchInterval: 60_000,
  });
}

export function useReports(
  limit = 10,
  offset = 0,
  scope?: ReportScope | null,
  periodType?: ReportPeriodType,
) {
  return useQuery({
    queryKey: ["reports", limit, offset, scope, periodType],
    queryFn: () => api.getReports(limit, offset, scope ?? undefined, periodType),
    staleTime: 60_000,
    retry: 1,
    enabled: scope !== null,
  });
}

export function useReport(id: number) {
  return useQuery({
    queryKey: ["report", id],
    queryFn: () => api.getReport(id),
    staleTime: 300_000,
    retry: 1,
    enabled: id > 0,
  });
}

export function useMarkReviewed() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.markReviewed(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["alerts"] });
      qc.invalidateQueries({ queryKey: ["alerts-counts"] });
      qc.invalidateQueries({ queryKey: ["dashboard-stats"] });
      qc.invalidateQueries({ queryKey: ["articles"] });
    },
  });
}

export function useReviewBacklog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (hours: number) => api.reviewBacklog(hours),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["alerts"] });
      qc.invalidateQueries({ queryKey: ["alerts-counts"] });
      qc.invalidateQueries({ queryKey: ["dashboard-stats"] });
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: ({ current, next }: { current: string; next: string }) =>
      api.changePassword(current, next),
  });
}

export function useUsers(enabled = true) {
  return useQuery({
    queryKey: ["users"],
    queryFn: () => api.getUsers(),
    staleTime: 30_000,
    retry: 1,
    enabled,
  });
}

export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ username, password, role }: { username: string; password: string; role: string }) =>
      api.createUser(username, password, role),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["users"] }),
  });
}

export function useRevokeUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.revokeUser(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["users"] }),
  });
}

export function useRestoreUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.restoreUser(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["users"] }),
  });
}

export function useSourceScorecard(days = 90) {
  return useQuery({
    queryKey: ["source-scorecard", days],
    queryFn: () => api.getSourceScorecard(days),
    staleTime: 300_000,
    retry: 1,
  });
}

export function useFeeds() {
  return useQuery({
    queryKey: ["feeds"],
    queryFn: () => api.getFeeds(),
    staleTime: 30_000,
    retry: 1,
  });
}

export function useToggleFeed() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.toggleFeed(id),
    onMutate: async (id: number) => {
      await qc.cancelQueries({ queryKey: ["feeds"] });
      const prev = qc.getQueryData<{ feeds: FeedConfig[] }>(["feeds"]);
      qc.setQueryData<{ feeds: FeedConfig[] }>(["feeds"], (old) =>
        old
          ? { feeds: old.feeds.map((f) => (f.id === id ? { ...f, enabled: !f.enabled } : f)) }
          : old,
      );
      return { prev };
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.prev) qc.setQueryData(["feeds"], ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["feeds"] }),
  });
}

export function useAddFeed() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ url, label, group }: { url: string; label: string; group: string }) =>
      api.addFeed(url, label, group),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["feeds"] }),
  });
}

export function useDeleteFeed() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.deleteFeed(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["feeds"] }),
  });
}

export function useTriggerReport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ scope, periodType }: { scope: ReportScope; periodType: ReportPeriodType }) =>
      api.triggerReport(scope, periodType),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["reports"] }),
  });
}

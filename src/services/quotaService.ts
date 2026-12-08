import { PLAN_QUOTAS } from "../config/constants";
import type { DomainRepositories, UsageMetricField } from "../repositories";
import { formatUsageMonthKey } from "../repositories";
import type { PlanTier, UsageDoc } from "../types/domain";
import { QuotaExceededError } from "../types/errors";

export interface QuotaSummary {
  plan: PlanTier;
  monthKey: string;
  usage: UsageDoc;
  limits: {
    aiCallsPerMonth: number;
    imageGenerationsPerMonth: number;
  };
  remaining: {
    aiCalls: number;
    imageGenerations: number;
  };
}

/**
 * Enforces monthly per-plan AI call and poster generation limits using
 * `users/{uid}.plan` and server-managed `usage/{uid}_{yyyymm}`.
 */
export class QuotaService {
  constructor(private readonly repos: DomainRepositories) {}

  private async resolvePlan(ownerId: string): Promise<PlanTier> {
    const user = await this.repos.users.getByUid(ownerId);
    return user?.plan ?? "free";
  }

  async getSummary(ownerId: string, date: Date = new Date()): Promise<QuotaSummary> {
    const monthKey = formatUsageMonthKey(date);
    const [plan, usage] = await Promise.all([
      this.resolvePlan(ownerId),
      this.repos.usage.getMonthlyUsage(ownerId, monthKey),
    ]);
    const limits = PLAN_QUOTAS[plan];
    const totalAiCalls =
      usage.textCalls + usage.visionExtractions + usage.voiceCommands;

    return {
      plan,
      monthKey,
      usage,
      limits: {
        aiCallsPerMonth: limits.aiCallsPerMonth,
        imageGenerationsPerMonth: limits.imageGenerationsPerMonth,
      },
      remaining: {
        aiCalls: Math.max(0, limits.aiCallsPerMonth - totalAiCalls),
        imageGenerations: Math.max(
          0,
          limits.imageGenerationsPerMonth - usage.posterGenerations
        ),
      },
    };
  }

  async consume(
    ownerId: string,
    metric: UsageMetricField,
    date: Date = new Date()
  ): Promise<UsageDoc> {
    const summary = await this.getSummary(ownerId, date);

    if (metric === "posterGenerations") {
      if (summary.remaining.imageGenerations <= 0) {
        throw new QuotaExceededError(
          `Monthly poster generation limit (${summary.limits.imageGenerationsPerMonth}) reached for your ${summary.plan} plan.`
        );
      }
    } else if (summary.remaining.aiCalls <= 0) {
      throw new QuotaExceededError(
        `Monthly AI call limit (${summary.limits.aiCallsPerMonth}) reached for your ${summary.plan} plan.`
      );
    }

    return this.repos.usage.incrementMetric(ownerId, metric, 1, summary.monthKey);
  }
}

import "server-only";
import { workerSecret } from "@/lib/webhooks/secret";
import { DEFAULT_MODEL, isAiModel, type AiModel } from "./photo-suggestion";

const DEFAULT_BUDGET_USD = 5;

/** Sin ANTHROPIC_API_KEY o CRON_SECRET no hay botón ni llamadas, y el resto funciona igual. */
export function aiConfig(): { apiKey: string; secret: string; model: AiModel; budget: number } | null {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  const secret = workerSecret();
  if (!apiKey || !secret) return null;
  const model = process.env.AI_MODEL?.trim();
  const budget = Number(process.env.AI_MONTHLY_BUDGET_USD?.trim() || DEFAULT_BUDGET_USD);
  return {
    apiKey,
    secret,
    model: isAiModel(model) ? model : DEFAULT_MODEL,
    // Un tope mal escrito no puede volverse "sin tope".
    budget: Number.isFinite(budget) && budget >= 0 ? budget : DEFAULT_BUDGET_USD,
  };
}

export const aiReady = () => aiConfig() !== null;

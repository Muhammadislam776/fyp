import { authenticatedFetch } from "@/lib/auth";

export interface ScoringWeights {
  resume_weight: number;
  interview_weight: number;
}

export const DEFAULT_SCORING_WEIGHTS: ScoringWeights = {
  resume_weight: 40,
  interview_weight: 60,
};

export async function fetchScoringWeights(): Promise<ScoringWeights> {
  try {
    const res = await authenticatedFetch("/api/auth/scoring-weights/");
    if (res.ok) {
      const data = await res.json();
      const r = Number(data.resume_weight);
      const i = Number(data.interview_weight);
      if (Number.isFinite(r) && Number.isFinite(i) && r + i === 100) {
        return { resume_weight: r, interview_weight: i };
      }
    }
  } catch {
    // fallback to default weights
  }
  return DEFAULT_SCORING_WEIGHTS;
}

export function computeOverallPerformanceScore(
  matchScore: number,
  interviewScore: number,
  weights: ScoringWeights = DEFAULT_SCORING_WEIGHTS
): number {
  return Math.round(
    (weights.resume_weight / 100) * matchScore +
      (weights.interview_weight / 100) * interviewScore
  );
}

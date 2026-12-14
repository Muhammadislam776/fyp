type InterviewEligibilityInput = {
  recruiterApprovedInterview?: boolean;
  canScheduleInterview?: boolean;
  status?: string;
  matchScore?: number;
};

const blockedStatuses = new Set([
  "Interview Declined",
  "Rejected",
  "Interview In Progress",
  "Interview Completed",
]);

export function canCandidateScheduleInterview(application: InterviewEligibilityInput): boolean {
  if (typeof application.matchScore === "number" && application.matchScore <= 50) return false;
  if (blockedStatuses.has(application.status || "")) return false;
  if (!application.recruiterApprovedInterview) return false;
  if (typeof application.canScheduleInterview === "boolean") {
    return application.canScheduleInterview;
  }
  return true;
}

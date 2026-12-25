type InterviewEligibilityInput = {
  recruiterApprovedInterview?: boolean;
  canScheduleInterview?: boolean;
  status?: string;
  matchScore?: number;
};

const blockedStatuses = new Set([
  "Not Eligible",
  "Interview Declined",
  "Rejected",
  "Interview In Progress",
  "Interview Completed",
]);

export function canCandidateScheduleInterview(application: InterviewEligibilityInput): boolean {
  if (typeof application.matchScore === "number" && application.matchScore <= 50) return false;
  if (blockedStatuses.has(application.status || "")) return false;
  if (typeof application.matchScore === "number" && application.matchScore >= 66) {
    return typeof application.canScheduleInterview === "boolean" ? application.canScheduleInterview : true;
  }
  if (!application.recruiterApprovedInterview) return false;
  if (typeof application.canScheduleInterview === "boolean") {
    return application.canScheduleInterview;
  }
  return true;
}

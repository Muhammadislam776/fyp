// Runtime validation coverage for recruiter-controlled candidate interview access.
import { describe, expect, it } from "vitest";
import { canCandidateScheduleInterview } from "./interviewEligibility";

describe("candidate interview eligibility", () => {
  it("does not allow scheduling before recruiter approval", () => {
    expect(canCandidateScheduleInterview({ status: "Pending Interview Approval" })).toBe(false);
  });

  it("allows scheduling when the recruiter approved and the API permits it", () => {
    expect(canCandidateScheduleInterview({
      recruiterApprovedInterview: true,
      canScheduleInterview: true,
      status: "Interview Scheduled",
    })).toBe(true);
  });

  it("respects the API scheduling restriction after approval", () => {
    expect(canCandidateScheduleInterview({
      recruiterApprovedInterview: true,
      canScheduleInterview: false,
      status: "Interview Completed",
    })).toBe(false);
  });

  it("blocks declined and terminal interviews when the API field is absent", () => {
    expect(canCandidateScheduleInterview({
      recruiterApprovedInterview: true,
      status: "Interview Declined",
    })).toBe(false);
    expect(canCandidateScheduleInterview({
      recruiterApprovedInterview: true,
      status: "Interview Completed",
    })).toBe(false);
  });

  it("never enables a terminal interview even if the API response is inconsistent", () => {
    expect(canCandidateScheduleInterview({
      recruiterApprovedInterview: true,
      canScheduleInterview: true,
      status: "Interview Completed",
    })).toBe(false);
  });
});

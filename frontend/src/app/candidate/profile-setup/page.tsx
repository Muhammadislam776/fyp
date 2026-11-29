import AuthGuard from "@/components/AuthGuard";
import ProfileSetupForm from "@/components/ProfileSetupForm";

const fields = [
  { key: "phone", label: "Phone Number", maxLength: 20 },
  { key: "location", label: "City / Location", maxLength: 150 },
  { key: "education", label: "Education", maxLength: 200 },
  {
    key: "skills",
    label: "Skills",
    multiline: true,
    placeholder: "Example: Python, React, Django, SQL",
  },
  {
    key: "experience",
    label: "Experience",
    multiline: true,
    placeholder: "Describe your work experience, internships, or projects.",
  },
];

export default function CandidateProfileSetupPage() {
  return (
    <AuthGuard requiredRole="candidate">
      <ProfileSetupForm
        endpoint="/api/auth/profile/candidate/"
        title="Complete Your Candidate Profile"
        description="Add your details to help recruiters understand your background."
        fields={fields}
        successMessage="Profile saved successfully."
      />
    </AuthGuard>
  );
}

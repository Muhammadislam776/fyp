import AuthGuard from "@/components/AuthGuard";
import ProfileSetupForm from "@/components/ProfileSetupForm";

const fields = [
  { key: "company_name", label: "Company Name", maxLength: 200 },
  {
    key: "designation",
    label: "Job Designation",
    maxLength: 150,
    placeholder: "Example: HR Manager",
  },
  {
    key: "company_website",
    label: "Company Website",
    type: "url" as const,
    placeholder: "https://example.com",
  },
  { key: "contact_number", label: "Contact Number", maxLength: 20 },
];

export default function RecruiterProfileSetupPage() {
  return (
    <AuthGuard requiredRole="recruiter">
      <ProfileSetupForm
        endpoint="/api/auth/profile/recruiter/"
        title="Complete Your Recruiter Profile"
        description="Add your company information to manage recruitment."
        fields={fields}
        successMessage="Recruiter profile saved successfully."
      />
    </AuthGuard>
  );
}

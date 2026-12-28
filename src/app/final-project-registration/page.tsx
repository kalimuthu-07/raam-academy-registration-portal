import type { Metadata } from "next";
import { StudentRegistrationPortal } from "@/components/StudentRegistrationPortal";

export const metadata: Metadata = {
  title: "Final Project Registration | RAAM Academy",
  description:
    "Select your pre-assigned RAAM Academy team and reserve one of the 19 n8n AI and Workflow Automation capstone problem statements.",
};

export default function FinalProjectRegistrationPage() {
  return <StudentRegistrationPortal />;
}

import { redirect } from "next/navigation";

export default function OnboardingDoneRedirect() {
  redirect("/account/brand-kit");
}

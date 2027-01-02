import { redirect } from "next/navigation";

/** The brand page moved to /brand; old links still land there. */
export default function BrandKitRedirect() {
  redirect("/brand");
}

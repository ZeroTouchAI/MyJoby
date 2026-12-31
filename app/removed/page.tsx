import { redirect } from "next/navigation";

// Removed was merged into Passed. Old links land there.
export default function RemovedRedirect() {
  redirect("/passed");
}

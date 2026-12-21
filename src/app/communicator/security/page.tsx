import { redirect } from "next/navigation";

// The authenticator settings now live on the Profile page.
export default function SecurityPage() {
  redirect("/communicator/profile#authenticator");
}

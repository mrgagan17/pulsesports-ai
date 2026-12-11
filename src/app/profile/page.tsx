import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { ProfileSettings } from "@/components/profile/profile-settings";

export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login?callbackUrl=/profile");
  }

  return <ProfileSettings />;
}

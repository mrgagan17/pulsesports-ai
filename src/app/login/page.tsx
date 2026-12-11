import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { LoginForm } from "@/components/auth/login-form";
import { Skeleton } from "@/components/ui/primitives";

export default async function LoginPage() {
  const session = await auth();
  if (session?.user) {
    redirect("/");
  }

  return (
    <Suspense fallback={<Skeleton className="mx-auto my-10 h-96 max-w-md" />}>
      <LoginForm />
    </Suspense>
  );
}

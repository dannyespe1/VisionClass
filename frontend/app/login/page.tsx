import styles from "@/app/components/landing/PublicSite.module.css";
import { Suspense } from "react";
import { LoginContent } from "@/app/login/LoginContent";

export const dynamic = "force-dynamic";

function LoginPageSkeleton() {
  return (
    <div className="min-h-screen flex">
      <div className="flex-1 flex items-center justify-center p-6 sm:p-8 bg-background">
        <div className="w-full max-w-md space-y-4">
          <div className="h-6 bg-muted rounded animate-pulse" />
          <div className="h-12 bg-muted rounded animate-pulse" />
          <div className="space-y-2">
            <div className="h-4 bg-muted rounded animate-pulse" />
            <div className="h-4 bg-muted rounded animate-pulse w-2/3" />
          </div>
        </div>
      </div>
      <div className="hidden lg:flex flex-1 bg-aten-bg-dark" />
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className={styles.site}>
      <Suspense fallback={<LoginPageSkeleton />}>
        <LoginContent />
      </Suspense>
    </div>
  );
}

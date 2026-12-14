import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { GoogleButton, LoginForm } from "../auth-forms";

export const metadata: Metadata = { title: "Log in" };

const ERRORS: Record<string, string> = {
  link_expired: "That link has expired or was already used. Please try again.",
  oauth: "Google sign-in didn't complete. Please try again.",
  not_configured: "Sign-in is not set up yet. Add your Supabase keys (see README).",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;
  const error = typeof params.error === "string" ? ERRORS[params.error] : undefined;
  return (
    <Card className="border-0 bg-transparent">
      <CardHeader className="px-0">
        <CardTitle className="display text-4xl font-normal">Welcome back</CardTitle>
        <CardDescription>Log in to your BUILD360 workspace.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5 px-0">
        {error && <Alert tone="error">{error}</Alert>}
        <GoogleButton next={next} />
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
        </div>
        <LoginForm next={next} />
        <p className="text-center text-sm text-muted-foreground">
          New to BUILD360? <Link href="/register" className="font-medium text-foreground underline">Create a free account</Link>
        </p>
      </CardContent>
    </Card>
  );
}

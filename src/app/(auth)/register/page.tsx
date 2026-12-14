import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GoogleButton, RegisterForm } from "../auth-forms";

export const metadata: Metadata = { title: "Create your account" };

export default function RegisterPage() {
  return (
    <Card className="border-0 bg-transparent">
      <CardHeader className="px-0">
        <CardTitle className="display text-4xl font-normal">Start your free business assessment</CardTitle>
        <CardDescription>Create an account, describe your business and get a personalized plan. No credit card needed.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5 px-0">
        <GoogleButton next="/onboarding" />
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
        </div>
        <RegisterForm />
        <p className="text-center text-sm text-muted-foreground">
          Already have an account? <Link href="/login" className="font-medium text-foreground underline">Log in</Link>
        </p>
      </CardContent>
    </Card>
  );
}

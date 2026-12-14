import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ForgotPasswordForm } from "../auth-forms";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <Card className="border-0 bg-transparent">
      <CardHeader className="px-0">
        <CardTitle className="display text-4xl font-normal">Reset your password</CardTitle>
        <CardDescription>Enter your email and we&apos;ll send you a secure reset link.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5 px-0">
        <ForgotPasswordForm />
        <p className="text-center text-sm"><Link href="/login" className="underline">Back to log in</Link></p>
      </CardContent>
    </Card>
  );
}

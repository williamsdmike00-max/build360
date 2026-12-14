import type { Metadata } from "next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ResetPasswordForm } from "../auth-forms";

export const metadata: Metadata = { title: "Choose a new password" };

export default function ResetPasswordPage() {
  return (
    <Card className="border-0 bg-transparent">
      <CardHeader className="px-0">
        <CardTitle className="display text-4xl font-normal">Choose a new password</CardTitle>
      </CardHeader>
      <CardContent className="px-0">
        <ResetPasswordForm />
      </CardContent>
    </Card>
  );
}

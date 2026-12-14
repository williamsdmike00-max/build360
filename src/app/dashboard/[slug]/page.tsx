import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MODULES } from "@/lib/navigation";

export async function generateMetadata({ params }: PageProps<"/dashboard/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return { title: MODULES.find((m) => m.slug === slug)?.label ?? "Not found" };
}

export default async function ModulePage({ params }: PageProps<"/dashboard/[slug]">) {
  const { slug } = await params;
  const item = MODULES.find((m) => m.slug === slug && m.slug !== "");
  if (!item) notFound();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="kicker mb-3">Module</p>
        <h1 className="display text-5xl leading-none">{item.label}</h1>
      </div>
      <Card>
        <CardHeader>
          <Badge variant="gold" className="w-fit">Coming in build phase {item.phase}</Badge>
          <CardTitle className="pt-2">This module is on the way</CardTitle>
          <CardDescription>{item.summary}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {item.slug === "settings" ? (
            <Button asChild variant="gold">
              <Link href="/onboarding">Edit business profile</Link>
            </Button>
          ) : (
            <Button asChild variant="outline">
              <Link href="/dashboard/financial-center">Open the Financial Center</Link>
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

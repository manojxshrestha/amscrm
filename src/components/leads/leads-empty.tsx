import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function LeadsEmptyState() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>No leads yet</CardTitle>
        <CardDescription>
          Create your first lead or wait for website enquiries to arrive.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Link href="/leads/new" className={cn(buttonVariants())}>
          Create lead
        </Link>
      </CardContent>
    </Card>
  );
}

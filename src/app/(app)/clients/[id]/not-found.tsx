import Link from "next/link";
import { Users } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function ClientNotFound() {
  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Users className="size-5" />
        </div>
        <CardTitle>Client not found</CardTitle>
        <CardDescription>
          This client may have been permanently deleted or the link is invalid.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Link href="/clients" className={buttonVariants({ className: "h-11" })}>
          Back to clients
        </Link>
      </CardContent>
    </Card>
  );
}

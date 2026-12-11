import Link from "next/link";
import { FileText } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function InvoiceNotFound() {
  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <FileText className="size-5" />
        </div>
        <CardTitle>Invoice not found</CardTitle>
        <CardDescription>
          This draft may have been deleted or the invoice link is invalid.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Link href="/money" className={buttonVariants({ className: "h-11" })}>
          Back to Money
        </Link>
      </CardContent>
    </Card>
  );
}

import type { LucideIcon } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type PlaceholderScreenProps = {
  title: string;
  subtitle: string;
  emptyTitle: string;
  emptyDescription: string;
  nextStepHint: string;
  icon: LucideIcon;
};

export function PlaceholderScreen({
  title,
  subtitle,
  emptyTitle,
  emptyDescription,
  nextStepHint,
  icon: Icon,
}: PlaceholderScreenProps) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
      </div>

      <Card>
        <CardHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon className="size-5" />
          </div>
          <CardTitle>{emptyTitle}</CardTitle>
          <CardDescription>{emptyDescription}</CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          {nextStepHint}
        </CardContent>
      </Card>
    </div>
  );
}

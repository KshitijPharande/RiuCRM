"use client";

import {
  CheckSquare,
  FileText,
  Layers,
  Plus,
  Sparkles,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

type QuickAddMenuProps = {
  variant: "mobile-fab" | "sidebar";
  onAddAi: () => void;
  onAddContent: () => void;
  onAddTask: () => void;
  onAddInvoice: () => void;
};

export function QuickAddMenu({
  variant,
  onAddAi,
  onAddContent,
  onAddTask,
  onAddInvoice,
}: QuickAddMenuProps) {
  const isFab = variant === "mobile-fab";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Quick add"
        className={cn(
          buttonVariants({
            variant: "default",
            size: isFab ? "icon" : "default",
          }),
          isFab
            ? "fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 size-14 rounded-full shadow-lg md:hidden"
            : "h-11 w-full justify-start gap-2 rounded-lg font-medium"
        )}
      >
        <Plus className={isFab ? "size-6" : "size-4"} />
        {!isFab ? <span>Quick add</span> : null}
      </DropdownMenuTrigger>

      <DropdownMenuContent
        side={isFab ? "top" : "bottom"}
        align={isFab ? "end" : "start"}
        sideOffset={8}
        className="w-48"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>Quick add</DropdownMenuLabel>
          <DropdownMenuItem
            className="min-h-11 cursor-pointer gap-2.5 px-2.5 text-sm font-medium"
            onClick={onAddAi}
          >
            <Sparkles className="size-4 text-primary" />
            <span>AI Quick Add</span>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="min-h-11 cursor-pointer gap-2.5 px-2.5 text-sm"
            onClick={onAddContent}
          >
            <Layers className="size-4 text-primary" />
            <span>Content</span>
          </DropdownMenuItem>
          <DropdownMenuItem
            className="min-h-11 cursor-pointer gap-2.5 px-2.5 text-sm"
            onClick={onAddTask}
          >
            <CheckSquare className="size-4 text-primary" />
            <span>Task</span>
          </DropdownMenuItem>
          <DropdownMenuItem
            className="min-h-11 cursor-pointer gap-2.5 px-2.5 text-sm"
            onClick={onAddInvoice}
          >
            <FileText className="size-4 text-primary" />
            <span>Invoice</span>
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

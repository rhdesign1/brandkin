"use client";

import type { ReactNode } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger, buttonVariants } from "@/components/primitives";
import { cn } from "@/lib/utils";

export function FilterDrawer({ children }: { children: ReactNode }) {
  return (
    <Sheet>
      <SheetTrigger className={cn(buttonVariants({ variant: "outline", size: "sm" }), "lg:hidden")}>
        Filters
      </SheetTrigger>
      <SheetContent side="left" className="w-80 p-0 sm:max-w-xs">
        <SheetHeader className="border-b border-border px-4 py-3">
          <SheetTitle>Filters</SheetTitle>
        </SheetHeader>
        <div className="h-[calc(100vh-4rem)] overflow-auto">{children}</div>
      </SheetContent>
    </Sheet>
  );
}

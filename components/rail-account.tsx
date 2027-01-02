"use client";

import { OrganizationSwitcher, UserButton } from "@clerk/nextjs";

export function RailAccount() {
  return (
    <div className="flex flex-col items-center gap-2">
      <OrganizationSwitcher
        hidePersonal={false}
        appearance={{
          elements: {
            rootBox: "flex justify-center",
            organizationSwitcherTrigger: "size-8 justify-center rounded-lg p-0",
          },
        }}
      />
      <UserButton />
    </div>
  );
}

import { AppShell, Crumb } from "@/components/app-shell";
import { BrandsBrowser } from "@/components/brands-browser";
import type { AccountProfile } from "@/components/account-menu";
import type { Brand } from "@/lib/brands";

export function BrandsView({
  brands,
  serveMedia,
  admin = false,
  pending = null,
  clerk = false,
  profile,
}: {
  brands: Brand[];
  serveMedia: boolean;
  admin?: boolean;
  pending?: number | null;
  clerk?: boolean;
  profile?: AccountProfile | null;
}) {
  return (
    <AppShell active="library" admin={admin} pending={admin ? pending : null} clerk={clerk} profile={profile} crumb={<Crumb items={[{ label: "Library", href: "/" }, "Brands"]} />}>
      <BrandsBrowser brands={brands} serveMedia={serveMedia} />
    </AppShell>
  );
}

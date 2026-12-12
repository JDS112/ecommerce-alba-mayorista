import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { listLibrary } from "@/lib/media";
import { PageHeader } from "@/components/admin/ui";
import { LibraryManager } from "./LibraryManager";

export const metadata: Metadata = { title: "Imágenes" };

export default async function ImagenesPage() {
  await requireAdmin();
  const images = await listLibrary();
  const bytes = images.reduce((n, i) => n + i.size, 0);
  return (
    <div>
      <PageHeader title="Imágenes" sub={`${images.length} fotos · ${(bytes / 1024 / 1024).toFixed(1)} MB en total. Las fotos se comparten: elegilas desde cualquier producto o categoría.`} />
      <LibraryManager images={images} />
    </div>
  );
}

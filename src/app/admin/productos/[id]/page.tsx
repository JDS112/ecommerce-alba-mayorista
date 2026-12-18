import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sortSizes } from "@/lib/sizes";
import { PageHeader } from "@/components/admin/ui";
import { getBranches } from "@/lib/branches";
import { ProductEditor, type EditorProduct } from "./ProductEditor";

export const metadata: Metadata = { title: "Producto" };

export default async function ProductoAdminPage({ params, searchParams }: PageProps<"/admin/productos/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const isNew = id === "nuevo";
  if (!isNew && !z.uuid().safeParse(id).success) notFound();
  const db = supabaseAdmin();
  const [{ data: categories }, productRes, branches] = await Promise.all([
    db.from("categories").select("id, name").order("sort"),
    isNew ? Promise.resolve({ data: null }) : db.from("products").select("*, variants(id, color, size, stock)").eq("id", id).maybeSingle(),
    getBranches(),
  ]);
  if (!isNew && !productRes.data) notFound();
  const row = productRes.data as (Omit<EditorProduct, "isNew"> & { slug: string }) | null;

  const product: EditorProduct = row
    ? { ...row, isNew: false, variants: [...row.variants].sort((a, b) => a.color.localeCompare(b.color) || sortSizes(a.size, b.size)) }
    : {
        // The id exists before saving so photos can upload while the rest is filled in.
        id: randomUUID(),
        isNew: true,
        name: "",
        slug: "",
        description: "",
        category_id: null,
        price_retail: null,
        price_wholesale: null,
        cost: null,
        featured: false,
        active: true,
        images: [],
        variants: [],
      };
  // Remount after each save so the editor starts from what the database now holds.
  const version = row ? `${row.name}|${row.images.join()}|${row.variants.map((v) => `${v.id}:${v.stock}`).join()}` : product.id;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        back={{ href: "/admin/productos", label: "Productos" }}
        title={row?.name ?? "Nuevo producto"}
        sub={row ? (row.active ? "Visible en la tienda" : "Oculto en la tienda") : "Completá los datos, subí las fotos y cargá las unidades por talle."}
        action={
          row?.active ? (
            <Link href={`/producto/${row.slug}`} target="_blank" className="inline-flex items-center gap-1 text-sm text-tinta-2 underline hover:text-tinta">
              Ver en la tienda <ArrowUpRight size={14} aria-hidden />
            </Link>
          ) : undefined
        }
      />
      <ProductEditor key={version} product={product} categories={categories ?? []} created={sp.creado === "1"} branches={branches.filter((b) => b.active)} />
    </div>
  );
}

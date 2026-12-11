import { requireAdmin } from "@/lib/auth";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sortSizes } from "@/lib/catalog";
import { ProductForm, UploadImagesForm, AddVariantsForm } from "./forms";
import { deleteVariantAction, moveImageAction, removeImageAction } from "../actions";

type Product = {
  id: string;
  name: string;
  slug: string;
  description: string;
  category_id: string | null;
  price_retail: number;
  price_wholesale: number;
  featured: boolean;
  active: boolean;
  images: string[];
  variants: { id: string; color: string; size: string; sku: string | null; stock: number }[];
};

export default async function ProductoAdminPage({ params }: PageProps<"/admin/productos/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const isNew = id === "nuevo";
  if (!isNew && !z.uuid().safeParse(id).success) notFound();
  const db = supabaseAdmin();
  const [{ data: categories }, productRes] = await Promise.all([
    db.from("categories").select("id, name").order("sort"),
    isNew ? Promise.resolve({ data: null }) : db.from("products").select("*, variants(id, color, size, sku, stock)").eq("id", id).maybeSingle(),
  ]);
  const product = productRes.data as Product | null;
  if (!isNew && !product) notFound();
  const variants = [...(product?.variants ?? [])].sort((a, b) => a.color.localeCompare(b.color) || sortSizes(a.size, b.size));
  const box = "space-y-4 rounded-2xl bg-white p-5";

  return (
    <div className="max-w-3xl space-y-6">
      <Link href="/admin/productos" className="inline-flex items-center gap-1 text-sm text-tinta-2 hover:text-tinta">
        <ArrowLeft size={15} aria-hidden /> Productos
      </Link>
      <h1 className="text-[28px] font-bold tracking-tight">{product?.name ?? "Nuevo producto"}</h1>
      <section className={box}>
        <ProductForm product={product} categories={categories ?? []} />
      </section>
      {product && (
        <>
          <section className={box}>
            <h2 className="font-semibold">Fotos</h2>
            <p className="text-sm text-tinta-2">La primera es la portada.</p>
            <div className="flex flex-wrap gap-3">
              {product.images.map((src, i) => (
                <div key={src} className="w-28 space-y-1">
                  <div className="relative aspect-[4/5] overflow-hidden rounded-md bg-niebla">
                    <Image src={src} alt={`Foto ${i + 1}`} fill sizes="112px" className="object-cover" />
                  </div>
                  <div className="flex justify-between text-xs">
                    <form action={moveImageAction.bind(null, product.id, i, -1)}>
                      <button disabled={i === 0} aria-label="Mover a la izquierda" className="rounded p-1 disabled:opacity-30">
                        <ChevronLeft size={16} aria-hidden />
                      </button>
                    </form>
                    <form action={removeImageAction.bind(null, product.id, src)}>
                      <button className="text-error underline">Quitar</button>
                    </form>
                    <form action={moveImageAction.bind(null, product.id, i, 1)}>
                      <button disabled={i === product.images.length - 1} aria-label="Mover a la derecha" className="rounded p-1 disabled:opacity-30">
                        <ChevronRight size={16} aria-hidden />
                      </button>
                    </form>
                  </div>
                </div>
              ))}
            </div>
            <UploadImagesForm productId={product.id} />
          </section>
          <section className={box}>
            <h2 className="font-semibold">Variantes (color × talle)</h2>
            <table className="w-full text-left text-sm">
              <thead className="text-tinta-2">
                <tr>
                  <th className="py-1">Color</th>
                  <th>Talle</th>
                  <th>SKU</th>
                  <th>Stock</th>
                  <th />
                </tr>
              </thead>
              <tbody className="divide-y divide-linea">
                {variants.map((v) => (
                  <tr key={v.id}>
                    <td className="py-1.5">{v.color}</td>
                    <td>{v.size}</td>
                    <td className="text-xs text-tinta-2">{v.sku}</td>
                    <td>{v.stock}</td>
                    <td className="text-right">
                      {v.stock === 0 ? (
                        <form action={deleteVariantAction.bind(null, product.id, v.id)}>
                          <button className="text-xs text-error underline">Borrar</button>
                        </form>
                      ) : (
                        <span className="text-xs text-apagado" title="Para borrar, dejá el stock en 0">
                          —
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-sm text-tinta-2">
              El stock se carga en <Link href="/admin/stock" className="underline">Stock</Link>, así queda registrado cada movimiento.
            </p>
            <AddVariantsForm productId={product.id} />
          </section>
        </>
      )}
    </div>
  );
}

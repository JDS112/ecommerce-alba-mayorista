"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { addVariantsAction, attachImagesAction, createImageUploadsAction, saveProductAction, type ActionState } from "../actions";
import { Feedback, Field, inputClass, primaryButton, secondaryButton } from "@/components/admin/ui";

type ProductInput = {
  id: string;
  name: string;
  slug: string;
  description: string;
  category_id: string | null;
  price_retail: number;
  price_wholesale: number;
  featured: boolean;
  active: boolean;
} | null;

export function ProductForm({ product, categories }: { product: ProductInput; categories: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(saveProductAction, undefined);
  return (
    <form action={action} className="space-y-4">
      {product && <input type="hidden" name="id" value={product.id} />}
      <Field label="Nombre" name="name" required maxLength={120} defaultValue={product?.name} />
      <Field label="URL (slug) — se genera sola si la dejás vacía" name="slug" maxLength={140} defaultValue={product?.slug} />
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Descripción</span>
        <textarea name="description" rows={4} maxLength={4000} defaultValue={product?.description} className={inputClass} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Categoría</span>
        <select name="categoryId" defaultValue={product?.category_id ?? ""} className={inputClass}>
          <option value="">Sin categoría</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Precio minorista ($)" name="priceRetail" type="number" min={1} step={1} required defaultValue={product?.price_retail} />
        <Field label="Precio mayorista ($)" name="priceWholesale" type="number" min={1} step={1} required defaultValue={product?.price_wholesale} />
      </div>
      <div className="flex gap-6">
        <label className="inline-flex items-center gap-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={product?.active ?? true} /> Visible en la tienda
        </label>
        <label className="inline-flex items-center gap-2 text-sm">
          <input type="checkbox" name="featured" defaultChecked={product?.featured ?? false} /> Destacado en el inicio
        </label>
      </div>
      <Feedback state={state} />
      <button disabled={pending} className={primaryButton}>
        {pending ? "Guardando…" : product ? "Guardar cambios" : "Crear producto"}
      </button>
    </form>
  );
}

export function UploadImagesForm({ productId }: { productId: string }) {
  const [state, setState] = useState<ActionState>();
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function upload(form: FormData) {
    const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
    if (files.length === 0) return setState({ error: "Elegí al menos una foto." });
    startTransition(async () => {
      const prep = await createImageUploadsAction(
        productId,
        files.map((f) => ({ name: f.name, type: f.type, size: f.size })),
      );
      if (!prep.ok) return setState({ error: prep.error });
      const storage = createBrowserSupabase().storage.from("products");
      const done: string[] = [];
      for (const [i, { path, token }] of prep.uploads.entries()) {
        const { error } = await storage.uploadToSignedUrl(path, token, files[i], { contentType: files[i].type });
        if (!error) done.push(path);
      }
      if (done.length === 0) return setState({ error: "No se pudo subir ninguna foto." });
      const res = await attachImagesAction(productId, done);
      setState(done.length < files.length ? { error: `Se subieron ${done.length} de ${files.length} fotos.` } : res);
      router.refresh();
    });
  }

  return (
    <form action={upload} className="space-y-2">
      <input type="file" name="files" accept="image/jpeg,image/png,image/webp" multiple aria-label="Fotos" className="text-sm" />
      <button disabled={pending} className={secondaryButton}>
        {pending ? "Subiendo…" : "Subir fotos"}
      </button>
      <Feedback state={state} />
    </form>
  );
}

export function AddVariantsForm({ productId }: { productId: string }) {
  const [state, action, pending] = useActionState(addVariantsAction, undefined);
  return (
    <form action={action} className="space-y-3 border-t border-neutral-100 pt-4">
      <input type="hidden" name="productId" value={productId} />
      <p className="text-sm font-medium">Agregar variantes</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Colores (separados por coma)" name="colors" placeholder="Negro, Blanco" required />
        <Field label="Talles (separados por coma)" name="sizes" placeholder="S, M, L, XL" required />
      </div>
      <button disabled={pending} className={secondaryButton}>
        Crear combinaciones
      </button>
      <Feedback state={state} />
    </form>
  );
}

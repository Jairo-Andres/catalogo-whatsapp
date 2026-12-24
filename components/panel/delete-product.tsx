"use client";

import { deleteProduct } from "@/lib/actions/products";
import { Button } from "@/components/ui/button";

export function DeleteProduct({ id, name }: { id: string; name: string }) {
  return (
    <form
      action={deleteProduct}
      onSubmit={(e) => {
        if (!confirm(`¿Eliminar “${name}”? Las ventas registradas se conservan en el historial.`)) e.preventDefault();
      }}
      className="justify-self-start"
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="secondary" className="text-status-bad">
        Eliminar producto
      </Button>
    </form>
  );
}

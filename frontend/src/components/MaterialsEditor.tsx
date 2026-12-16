import { Plus, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { eur } from "@/lib/format";
import type { MaterialLine } from "@/lib/types";

const UNITS = ["ud", "m", "h", "kit", "rollo", "caja"];

export function MaterialsEditor({ value, onChange, prefix = "material" }: { value: MaterialLine[]; onChange: (m: MaterialLine[]) => void; prefix?: string }) {
  const set = (i: number, patch: Partial<MaterialLine>) => onChange(value.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  const num = (v: string) => (v === "" ? 0 : Number(v.replace(",", ".")));

  return (
    <div className="space-y-2">
      {value.map((m, i) => (
        <div key={i} className="grid grid-cols-12 gap-2 rounded-xl border border-line bg-page/60 p-2.5" data-testid={`${prefix}-row-${i}`}>
          <Input
            className="col-span-12 bg-white sm:col-span-5"
            placeholder="Material o pieza"
            value={m.description}
            onChange={(e) => set(i, { description: e.target.value })}
            data-testid={`${prefix}-description-${i}`}
          />
          <Input
            className="col-span-3 bg-white sm:col-span-2"
            inputMode="decimal"
            aria-label="Cantidad"
            value={String(m.quantity)}
            onChange={(e) => set(i, { quantity: num(e.target.value) })}
            data-testid={`${prefix}-quantity-${i}`}
          />
          <select
            aria-label="Unidad"
            className="col-span-3 h-8 rounded-lg border border-input bg-white px-2 text-sm sm:col-span-1"
            value={m.unit}
            onChange={(e) => set(i, { unit: e.target.value })}
            data-testid={`${prefix}-unit-${i}`}
          >
            {[...new Set([m.unit, ...UNITS])].map((u) => (
              <option key={u} value={u}>{u}</option>
            ))}
          </select>
          <Input
            className="col-span-4 bg-white sm:col-span-2"
            inputMode="decimal"
            aria-label="Precio unitario (€)"
            placeholder="€/ud"
            value={String(m.unit_price)}
            onChange={(e) => set(i, { unit_price: num(e.target.value) })}
            data-testid={`${prefix}-price-${i}`}
          />
          <div className="col-span-2 flex items-center justify-end gap-1 sm:col-span-2">
            <span className="tabular hidden text-sm font-semibold text-ink sm:inline">{eur(m.quantity * m.unit_price)}</span>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Eliminar material" onClick={() => onChange(value.filter((_, j) => j !== i))} data-testid={`${prefix}-remove-${i}`}>
              <Trash2 className="size-4 text-red-600" />
            </Button>
          </div>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...value, { description: "", quantity: 1, unit: "ud", unit_price: 0 }])} data-testid={`${prefix}-add-button`}>
        <Plus className="size-4" /> Añadir material
      </Button>
    </div>
  );
}

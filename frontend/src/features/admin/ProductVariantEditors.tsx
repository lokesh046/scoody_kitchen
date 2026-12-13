import React from 'react';
import { Plus, Trash2 } from 'lucide-react';

export interface WeightVariantRow {
  weight: string;
  price: string;
  stock: string;
  mrp: string;
}

export interface IngredientRow {
  name: string;
  percentage: string;
}

export interface CustomSectionRow {
  title: string;
  content: string;
}

export const emptyWeightRow = (): WeightVariantRow => ({ weight: '', price: '', stock: '', mrp: '' });
export const emptyIngredientRow = (): IngredientRow => ({ name: '', percentage: '' });
export const emptyCustomSectionRow = (): CustomSectionRow => ({ title: '', content: '' });

// Builds rows from the shape stored on a product (weight_options), falling
// back to one blank row so the editor always has something to type into.
export const weightOptionsToRows = (options: any[] | null | undefined): WeightVariantRow[] => {
  if (!options || options.length === 0) return [emptyWeightRow()];
  return options.map((opt) => ({
    weight: opt.weight !== undefined ? String(opt.weight) : '',
    price: opt.price !== undefined ? String(opt.price) : '',
    stock: opt.stock !== undefined ? String(opt.stock) : '',
    mrp: opt.compare_at_price !== undefined && opt.compare_at_price !== null ? String(opt.compare_at_price) : '',
  }));
};

export const ingredientsToRows = (ingredients: any[] | null | undefined): IngredientRow[] => {
  if (!ingredients || ingredients.length === 0) return [emptyIngredientRow()];
  return ingredients.map((ing) => ({
    name: ing.name !== undefined ? String(ing.name) : '',
    percentage: ing.percentage !== undefined ? String(ing.percentage) : '',
  }));
};

// Converts rows back into the {weight, price, stock?, compare_at_price?}[]
// shape the backend expects, dropping blank rows.
export const rowsToWeightOptions = (rows: WeightVariantRow[]) => {
  return rows
    .filter((r) => r.weight.trim() !== '')
    .map((r) => {
      const price = r.price ? parseFloat(r.price) : 0;
      const stock = r.stock !== '' ? parseInt(r.stock, 10) : undefined;
      const mrp = r.mrp !== '' ? parseFloat(r.mrp) : undefined;
      return {
        weight: r.weight.trim(),
        price,
        ...(stock !== undefined && !isNaN(stock) ? { stock, reserved: 0 } : {}),
        ...(mrp !== undefined && !isNaN(mrp) && mrp > price ? { compare_at_price: mrp } : {}),
      };
    });
};

export const rowsToIngredients = (rows: IngredientRow[]) => {
  return rows
    .filter((r) => r.name.trim() !== '')
    .map((r) => ({
      name: r.name.trim(),
      percentage: r.percentage ? parseFloat(r.percentage) : 0,
    }));
};

export const customSectionsToRows = (sections: any[] | null | undefined): CustomSectionRow[] => {
  if (!sections || sections.length === 0) return [];
  return sections.map((s) => ({
    title: s.title !== undefined ? String(s.title) : '',
    content: s.content !== undefined ? String(s.content) : '',
  }));
};

export const rowsToCustomSections = (rows: CustomSectionRow[]) => {
  return rows
    .filter((r) => r.title.trim() !== '')
    .map((r) => ({ title: r.title.trim(), content: r.content }));
};

const fieldClass =
  'w-full px-2 py-1.5 border border-cardboard rounded-sm bg-paper font-body text-xs text-ink focus:outline-none focus:border-turmeric focus:ring-1 focus:ring-turmeric transition-colors';

interface WeightVariantsEditorProps {
  rows: WeightVariantRow[];
  onChange: (rows: WeightVariantRow[]) => void;
}

export const WeightVariantsEditor: React.FC<WeightVariantsEditorProps> = ({ rows, onChange }) => {
  const updateRow = (idx: number, patch: Partial<WeightVariantRow>) => {
    onChange(rows.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };
  const removeRow = (idx: number) => {
    const next = rows.filter((_, i) => i !== idx);
    onChange(next.length > 0 ? next : [emptyWeightRow()]);
  };

  return (
    <div className="space-y-2">
      <div className="hidden sm:grid grid-cols-[1fr_1fr_1fr_1fr_auto] gap-2 px-0.5">
        {['Weight', 'Price', 'Stock', 'MRP (optional)', ''].map((label) => (
          <span key={label} className="font-mono text-[8px] uppercase tracking-wider text-ink/50 font-bold">
            {label}
          </span>
        ))}
      </div>
      {rows.map((row, idx) => (
        <div key={idx} className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_1fr_1fr_auto] gap-2 items-center">
          <input
            placeholder="e.g. 1kg"
            value={row.weight}
            onChange={(e) => updateRow(idx, { weight: e.target.value })}
            className={fieldClass}
          />
          <input
            type="number"
            step="0.01"
            placeholder="Price"
            value={row.price}
            onChange={(e) => updateRow(idx, { price: e.target.value })}
            className={fieldClass}
          />
          <input
            type="number"
            placeholder="Stock"
            value={row.stock}
            onChange={(e) => updateRow(idx, { stock: e.target.value })}
            className={fieldClass}
          />
          <input
            type="number"
            step="0.01"
            placeholder="MRP"
            value={row.mrp}
            onChange={(e) => updateRow(idx, { mrp: e.target.value })}
            className={fieldClass}
          />
          <button
            type="button"
            onClick={() => removeRow(idx)}
            aria-label="Remove size"
            className="p-1.5 text-paprika hover:bg-paprika/10 rounded-sm cursor-pointer justify-self-end sm:justify-self-auto"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...rows, emptyWeightRow()])}
        className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase font-bold text-herb hover:underline cursor-pointer"
      >
        <Plus className="w-3 h-3" /> Add Pack Size
      </button>
    </div>
  );
};

interface IngredientRowsEditorProps {
  rows: IngredientRow[];
  onChange: (rows: IngredientRow[]) => void;
}

export const IngredientRowsEditor: React.FC<IngredientRowsEditorProps> = ({ rows, onChange }) => {
  const updateRow = (idx: number, patch: Partial<IngredientRow>) => {
    onChange(rows.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };
  const removeRow = (idx: number) => {
    const next = rows.filter((_, i) => i !== idx);
    onChange(next.length > 0 ? next : [emptyIngredientRow()]);
  };

  return (
    <div className="space-y-2">
      <div className="hidden sm:grid grid-cols-[2fr_1fr_auto] gap-2 px-0.5">
        {['Ingredient Name', '%', ''].map((label) => (
          <span key={label} className="font-mono text-[8px] uppercase tracking-wider text-ink/50 font-bold">
            {label}
          </span>
        ))}
      </div>
      {rows.map((row, idx) => (
        <div key={idx} className="grid grid-cols-[2fr_1fr_auto] gap-2 items-center">
          <input
            placeholder="e.g. Human-Grade Chicken"
            value={row.name}
            onChange={(e) => updateRow(idx, { name: e.target.value })}
            className={fieldClass}
          />
          <input
            type="number"
            step="0.1"
            placeholder="65"
            value={row.percentage}
            onChange={(e) => updateRow(idx, { percentage: e.target.value })}
            className={fieldClass}
          />
          <button
            type="button"
            onClick={() => removeRow(idx)}
            aria-label="Remove ingredient"
            className="p-1.5 text-paprika hover:bg-paprika/10 rounded-sm cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...rows, emptyIngredientRow()])}
        className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase font-bold text-herb hover:underline cursor-pointer"
      >
        <Plus className="w-3 h-3" /> Add Ingredient
      </button>
    </div>
  );
};

interface CustomInfoSectionsEditorProps {
  rows: CustomSectionRow[];
  onChange: (rows: CustomSectionRow[]) => void;
}

// Admin-authored extra accordion rows -- appended on the product page after
// the built-in Overview/Description/Ingredients/Additional Information rows.
export const CustomInfoSectionsEditor: React.FC<CustomInfoSectionsEditorProps> = ({ rows, onChange }) => {
  const updateRow = (idx: number, patch: Partial<CustomSectionRow>) => {
    onChange(rows.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };
  const removeRow = (idx: number) => {
    onChange(rows.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-3">
      {rows.map((row, idx) => (
        <div key={idx} className="p-2.5 border border-cardboard rounded-sm bg-paperLight space-y-1.5">
          <div className="flex items-center gap-2">
            <input
              placeholder="Section title, e.g. Feeding Guide"
              value={row.title}
              onChange={(e) => updateRow(idx, { title: e.target.value })}
              className={`${fieldClass} font-bold`}
            />
            <button
              type="button"
              onClick={() => removeRow(idx)}
              aria-label="Remove section"
              className="p-1.5 text-paprika hover:bg-paprika/10 rounded-sm cursor-pointer shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
          <textarea
            placeholder="Section content shown when this row is expanded..."
            value={row.content}
            onChange={(e) => updateRow(idx, { content: e.target.value })}
            rows={3}
            className={fieldClass}
          />
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...rows, emptyCustomSectionRow()])}
        className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase font-bold text-herb hover:underline cursor-pointer"
      >
        <Plus className="w-3 h-3" /> Add Custom Section
      </button>
    </div>
  );
};

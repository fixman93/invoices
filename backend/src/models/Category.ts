import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';

/** Colour names – the frontend maps each one to its swatch. */
export const CATEGORY_COLORS = ['slate', 'red', 'orange', 'amber', 'green', 'teal', 'blue', 'indigo', 'violet', 'pink'] as const;

/** Case-insensitive comparison of names ("Usluge" = "usluge"), also for č/ć/š… */
export const CATEGORY_COLLATION = { locale: 'sr', strength: 2 } as const;

const categorySchema = new Schema(
  {
    company: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    color: { type: String, enum: CATEGORY_COLORS, default: 'slate' },
  },
  { timestamps: true },
);

categorySchema.index({ company: 1, name: 1 }, { unique: true, collation: CATEGORY_COLLATION });

export type Category = InferSchemaType<typeof categorySchema>;
export type CategoryDocument = HydratedDocument<Category>;

export const CategoryModel = model('Category', categorySchema);

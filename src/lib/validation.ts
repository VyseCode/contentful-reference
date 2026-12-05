import { z } from "zod";

export const fieldSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(80),
  kind: z.enum(["text", "richText", "number", "boolean", "date", "reference"]),
  required: z.boolean().default(false),
  localized: z.boolean().default(true),
  helpText: z.string().max(240).optional().default(""),
  referenceType: z.string().optional().default(""),
});

export const contentTypeInputSchema = z.object({
  name: z.string().trim().min(2, "Type name must be at least 2 characters.").max(60),
  description: z.string().max(240).optional().default(""),
  fields: z.array(fieldSchema).min(1, "Add at least one field.").max(30),
}).superRefine((value, context) => {
  const ids = value.fields.map((field) => field.id);
  if (new Set(ids).size !== ids.length) {
    context.addIssue({ code: "custom", message: "Field IDs must be unique.", path: ["fields"] });
  }
});

export const entryInputSchema = z.object({
  typeId: z.string().min(1),
  title: z.string().trim().min(1, "Entry title is required.").max(160),
  fields: z.record(z.string(), z.record(z.string(), z.unknown())).default({}),
});

export const assetInputSchema = z.object({
  title: z.string().trim().min(1).max(100),
  description: z.string().max(240).optional().default(""),
  fileName: z.string().trim().min(1).max(120),
  mimeType: z.string().optional().default("image/svg+xml"),
  dimensions: z.string().optional().default("1200 × 800"),
  color: z.string().regex(/^#[0-9a-f]{6}$/i).optional().default("#dce8f3"),
});

export const releaseInputSchema = z.object({
  name: z.string().trim().min(2).max(100),
  entryIds: z.array(z.string()).min(1, "Choose at least one entry."),
  scheduledAt: z.string().datetime({ offset: true }),
}).superRefine((value, context) => {
  if (new Date(value.scheduledAt).getTime() <= Date.now()) {
    context.addIssue({ code: "custom", message: "Choose a release time in the future.", path: ["scheduledAt"] });
  }
});

export function validateRequiredFields(
  contentType: { fields: Array<{ id: string; name: string; required: boolean; localized: boolean }> },
  fields: Record<string, Record<string, unknown>>,
  locale: string,
) {
  const missing = contentType.fields
    .filter((field) => field.required)
    .filter((field) => {
      const target = fields[field.id] ?? {};
      const value = field.localized
        ? target[locale]
        : target["en-US"] ?? target[locale] ?? target.en ?? Object.values(target)[0];
      return value === undefined || value === null || (typeof value === "string" && value.trim() === "");
    })
    .map((field) => field.name);
  return missing;
}

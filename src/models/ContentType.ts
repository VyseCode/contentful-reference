import mongoose, { Schema } from "mongoose";
import type { ContentField, ContentTypeRecord } from "@/lib/types";

const fieldSchema = new Schema<ContentField>(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    kind: { type: String, enum: ["text", "richText", "number", "boolean", "date", "reference"], required: true },
    required: { type: Boolean, default: false },
    localized: { type: Boolean, default: true },
    helpText: { type: String, default: "" },
    referenceType: { type: String, default: "" },
  },
  { _id: false },
);

const contentTypeSchema = new Schema<ContentTypeRecord>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true },
    description: { type: String, default: "" },
    fields: { type: [fieldSchema], default: [] },
    updatedAt: { type: String, default: () => new Date().toISOString() },
  },
  { versionKey: false },
);

export const ContentType = mongoose.models.ContentType ?? mongoose.model("ContentType", contentTypeSchema);

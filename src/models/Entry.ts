import mongoose, { Schema } from "mongoose";
import type { EntryRecord } from "@/lib/types";

const entrySchema = new Schema<EntryRecord>(
  {
    _id: { type: String, required: true },
    typeId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true },
    fields: { type: Schema.Types.Mixed, default: {} },
    status: { type: String, enum: ["draft", "published"], default: "draft", index: true },
    publishedAt: { type: String },
    updatedAt: { type: String, default: () => new Date().toISOString() },
    createdAt: { type: String, default: () => new Date().toISOString() },
    version: { type: Number, default: 1 },
  },
  { versionKey: false },
);

entrySchema.index({ title: "text" });
export const Entry = mongoose.models.Entry ?? mongoose.model("Entry", entrySchema);

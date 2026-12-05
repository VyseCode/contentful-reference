import mongoose, { Schema } from "mongoose";
import type { ReleaseRecord } from "@/lib/types";

const releaseSchema = new Schema<ReleaseRecord>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true },
    entryIds: { type: [String], default: [] },
    scheduledAt: { type: String, required: true },
    status: { type: String, enum: ["scheduled", "published"], default: "scheduled" },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  { versionKey: false },
);

export const Release = mongoose.models.Release ?? mongoose.model("Release", releaseSchema);

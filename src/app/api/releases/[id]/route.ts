import { NextResponse } from "next/server";
import { apiError, jsonNotFound } from "@/lib/api";
import { connectToDatabase } from "@/lib/db";
import { ContentType } from "@/models/ContentType";
import { Entry } from "@/models/Entry";
import { Release } from "@/models/Release";
import { validateRequiredFields } from "@/lib/validation";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    await connectToDatabase();
    const release = await Release.findById(id);
    if (!release) return jsonNotFound("Release not found.");
    const entries = await Entry.find({ _id: { $in: release.entryIds } });
    const missingEntries: string[] = [];
    for (const entry of entries) {
      const type = await ContentType.findById(entry.typeId).lean();
      if (!type) continue;
      const missing = validateRequiredFields(type, entry.fields as Record<string, Record<string, unknown>>, "en-US");
      if (missing.length) missingEntries.push(`${entry.title}: ${missing.join(", ")}`);
    }
    if (missingEntries.length) {
      return NextResponse.json({ error: `Complete required fields before publishing: ${missingEntries.join("; ")}.` }, { status: 422 });
    }
    const now = new Date().toISOString();
    await Entry.updateMany({ _id: { $in: release.entryIds } }, { $set: { status: "published", publishedAt: now, updatedAt: now }, $inc: { version: 1 } });
    release.status = "published";
    await release.save();
    return NextResponse.json(release.toObject());
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    await connectToDatabase();
    const release = await Release.findByIdAndDelete(id);
    if (!release) return jsonNotFound("Release not found.");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}

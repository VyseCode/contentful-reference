import { NextResponse } from "next/server";
import { apiError, jsonNotFound } from "@/lib/api";
import { connectToDatabase } from "@/lib/db";
import { ContentType } from "@/models/ContentType";
import { Entry } from "@/models/Entry";
import { validateRequiredFields } from "@/lib/validation";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const locale = typeof body.locale === "string" ? body.locale : "en-US";
    await connectToDatabase();
    const entry = await Entry.findById(id);
    if (!entry) return jsonNotFound("Entry not found.");
    const contentType = await ContentType.findById(entry.typeId).lean();
    if (!contentType) return NextResponse.json({ error: "Entry content type no longer exists." }, { status: 409 });
    const missing = validateRequiredFields(contentType, entry.fields as Record<string, Record<string, unknown>>, locale);
    if (missing.length) {
      return NextResponse.json({ error: `Complete required fields before publishing: ${missing.join(", ")}.`, missing }, { status: 422 });
    }
    entry.status = "published";
    entry.publishedAt = new Date().toISOString();
    entry.updatedAt = entry.publishedAt;
    entry.version += 1;
    await entry.save();
    return NextResponse.json(entry.toObject());
  } catch (error) {
    return apiError(error);
  }
}

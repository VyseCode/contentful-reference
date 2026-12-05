import { z } from "zod";
import { NextResponse } from "next/server";
import { apiError, jsonNotFound } from "@/lib/api";
import { connectToDatabase } from "@/lib/db";
import { Entry } from "@/models/Entry";

type RouteContext = { params: Promise<{ id: string }> };
const updateSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  fields: z.record(z.string(), z.record(z.string(), z.unknown())).optional(),
});

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    await connectToDatabase();
    const entry = await Entry.findById(id).lean();
    if (!entry) return jsonNotFound("Entry not found.");
    return NextResponse.json(entry);
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const input = updateSchema.parse(await request.json());
    await connectToDatabase();
    const entry = await Entry.findById(id);
    if (!entry) return jsonNotFound("Entry not found.");
    if (input.title !== undefined) entry.title = input.title;
    if (input.fields !== undefined) entry.fields = input.fields;
    entry.status = "draft";
    entry.publishedAt = undefined;
    entry.updatedAt = new Date().toISOString();
    entry.version += 1;
    await entry.save();
    return NextResponse.json(entry.toObject());
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    await connectToDatabase();
    const entry = await Entry.findByIdAndDelete(id);
    if (!entry) return jsonNotFound("Entry not found.");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}

import { NextResponse } from "next/server";
import { apiError, jsonNotFound } from "@/lib/api";
import { connectToDatabase } from "@/lib/db";
import { Entry } from "@/models/Entry";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    await connectToDatabase();
    const entry = await Entry.findById(id);
    if (!entry) return jsonNotFound("Entry not found.");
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

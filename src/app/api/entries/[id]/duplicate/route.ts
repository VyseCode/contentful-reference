import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { apiError, jsonNotFound } from "@/lib/api";
import { connectToDatabase } from "@/lib/db";
import { Entry } from "@/models/Entry";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    await connectToDatabase();
    const source = await Entry.findById(id).lean();
    if (!source) return jsonNotFound("Entry not found.");
    const now = new Date().toISOString();
    const duplicate = await Entry.create({
      ...source,
      _id: `entry-${randomUUID().slice(0, 12)}`,
      title: `${source.title} (copy)`,
      status: "draft",
      publishedAt: undefined,
      createdAt: now,
      updatedAt: now,
      version: 1,
    });
    return NextResponse.json(duplicate.toObject(), { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}

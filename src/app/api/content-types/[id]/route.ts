import { NextResponse } from "next/server";
import { apiError, jsonNotFound } from "@/lib/api";
import { connectToDatabase } from "@/lib/db";
import { ContentType } from "@/models/ContentType";
import { Entry } from "@/models/Entry";
import { contentTypeInputSchema } from "@/lib/validation";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const input = contentTypeInputSchema.parse(await request.json());
    await connectToDatabase();
    const type = await ContentType.findByIdAndUpdate(id, { ...input, updatedAt: new Date().toISOString() }, { new: true, runValidators: true });
    if (!type) return jsonNotFound("Content type not found.");
    return NextResponse.json(type.toObject());
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    await connectToDatabase();
    if (await Entry.exists({ typeId: id })) {
      return NextResponse.json({ error: "This content type still has entries. Move or delete those entries first." }, { status: 409 });
    }
    const type = await ContentType.findByIdAndDelete(id);
    if (!type) return jsonNotFound("Content type not found.");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}

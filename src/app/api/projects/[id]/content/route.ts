// src/app/api/projects/[id]/content/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/projects/[id]/content - List content for project
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const supabase = createServerClient();
    const { searchParams } = new URL(request.url);

    const limit = parseInt(searchParams.get("limit") || "50");
    const offset = parseInt(searchParams.get("offset") || "0");
    const sourceType = searchParams.get("source_type"); // 'account' or 'search'
    const minScore = searchParams.get("min_score"); // filter by minimum relevance

    let query = supabase
      .from("content")
      .select("*")
      .eq("project_id", id)
      .order("ai_relevance_score", { ascending: false, nullsFirst: false })
      .order("fetched_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (sourceType) {
      query = query.eq("source_type", sourceType);
    }
    if (minScore) {
      query = query.gte("ai_relevance_score", parseInt(minScore));
    }

    const { data: content, error } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ content });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch content" },
      { status: 500 }
    );
  }
}

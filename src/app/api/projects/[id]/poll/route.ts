// src/app/api/projects/[id]/poll/route.ts
import { NextRequest, NextResponse } from "next/server";
import { pollProject } from "@/lib/polling/project-poller";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// POST /api/projects/[id]/poll - Trigger manual poll
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const projectId = parseInt(id);

    if (isNaN(projectId)) {
      return NextResponse.json({ error: "Invalid project ID" }, { status: 400 });
    }

    const result = await pollProject(projectId);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to poll project" },
      { status: 500 }
    );
  }
}

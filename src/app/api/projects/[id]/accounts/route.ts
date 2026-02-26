// src/app/api/projects/[id]/accounts/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/projects/[id]/accounts - List accounts for project
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const supabase = createServerClient();

    const { data: accounts, error } = await supabase
      .from("project_accounts")
      .select("*")
      .eq("project_id", id)
      .order("created_at");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ accounts });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch accounts" },
      { status: 500 }
    );
  }
}

// POST /api/projects/[id]/accounts - Add account to project
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const supabase = createServerClient();
    const body = await request.json();

    const { username, account_type, display_name } = body;

    if (!username || typeof username !== "string") {
      return NextResponse.json({ error: "Username is required" }, { status: 400 });
    }
    if (!account_type || !["subject", "analyst"].includes(account_type)) {
      return NextResponse.json({ error: "Account type must be 'subject' or 'analyst'" }, { status: 400 });
    }

    const cleanUsername = username.replace(/^@/, "").toLowerCase();

    const { data: account, error } = await supabase
      .from("project_accounts")
      .insert({
        project_id: parseInt(id),
        username: cleanUsername,
        account_type,
        display_name: display_name?.trim() || null,
      })
      .select()
      .single();

    if (error) {
      if (error.message.includes("unique")) {
        return NextResponse.json({ error: "Account already added to this project" }, { status: 409 });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ account }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to add account" },
      { status: 500 }
    );
  }
}

// DELETE /api/projects/[id]/accounts - Remove account from project
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const supabase = createServerClient();
    const { searchParams } = new URL(request.url);
    const accountId = searchParams.get("accountId");

    if (!accountId) {
      return NextResponse.json({ error: "accountId is required" }, { status: 400 });
    }

    const { error } = await supabase
      .from("project_accounts")
      .delete()
      .eq("id", accountId)
      .eq("project_id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to remove account" },
      { status: 500 }
    );
  }
}

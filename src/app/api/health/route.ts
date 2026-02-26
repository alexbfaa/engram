import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = createServerClient();

    // Test database connectivity by inserting and reading from health_check
    const { error: insertError } = await supabase
      .from("health_check")
      .insert({ checked_at: new Date().toISOString() });

    if (insertError) {
      console.error("Health check insert error:", insertError);
      return NextResponse.json(
        { status: "error", db: "disconnected", error: insertError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ status: "ok", db: "connected" });
  } catch (error) {
    console.error("Health check error:", error);
    return NextResponse.json(
      {
        status: "error",
        db: "disconnected",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

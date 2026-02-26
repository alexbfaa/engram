// src/lib/polling/project-poller.ts
import { createServerClient } from "@/lib/supabase/server";
import { fetchUserTweets, searchTweets, ParsedTweet } from "@/lib/twitter/rapidapi-client";
import { scoreTweets } from "@/lib/ai/scorer";
import { synthesizeMemory, generateSearchQueries } from "@/lib/ai/synthesizer";
import { ProjectMemory } from "@/lib/types";

export async function pollProject(projectId: number): Promise<{ success: boolean; error?: string }> {
  const supabase = createServerClient();

  try {
    // 1. Fetch project data
    const { data: project, error: projectError } = await supabase
      .from("projects")
      .select("*")
      .eq("id", projectId)
      .single();

    if (projectError || !project) {
      return { success: false, error: "Project not found" };
    }

    const { data: accounts } = await supabase
      .from("project_accounts")
      .select("*")
      .eq("project_id", projectId);

    const { data: currentMemory } = await supabase
      .from("project_memory")
      .select("*")
      .eq("project_id", projectId);

    // 2. Fetch tweets from tracked accounts
    const allTweets: (ParsedTweet & { source_type: string; source_identifier: string })[] = [];

    for (const account of accounts || []) {
      try {
        const tweets = await fetchUserTweets(account.username, 10);
        allTweets.push(
          ...tweets.map((t) => ({
            ...t,
            source_type: "account" as const,
            source_identifier: account.username,
          }))
        );
      } catch (err) {
        console.error(`Failed to fetch tweets for @${account.username}:`, err);
      }
    }

    // 3. Generate and run AI-driven searches
    const openQuestionsDoc = (currentMemory || []).find((m) => m.document_type === "open_questions");
    const searchQueries = await generateSearchQueries(
      project.name,
      project.thesis,
      openQuestionsDoc?.content || ""
    );

    for (const query of searchQueries) {
      try {
        const tweets = await searchTweets(query, 10);
        allTweets.push(
          ...tweets.map((t) => ({
            ...t,
            source_type: "search" as const,
            source_identifier: query,
          }))
        );
      } catch (err) {
        console.error(`Failed to search for "${query}":`, err);
      }
    }

    // 4. Dedupe by twitter_id
    const uniqueTweets = Array.from(
      new Map(allTweets.map((t) => [t.twitter_id, t])).values()
    );

    // 5. Filter out already-stored tweets
    const { data: existingContent } = await supabase
      .from("content")
      .select("twitter_id")
      .eq("project_id", projectId)
      .in("twitter_id", uniqueTweets.map((t) => t.twitter_id));

    const existingIds = new Set((existingContent || []).map((c) => c.twitter_id));
    const newTweets = uniqueTweets.filter((t) => !existingIds.has(t.twitter_id));

    if (newTweets.length === 0) {
      // No new content, still update last_polled_at
      await supabase
        .from("projects")
        .update({ last_polled_at: new Date().toISOString() })
        .eq("id", projectId);

      return { success: true };
    }

    // 6. Score new tweets
    const scored = await scoreTweets(
      newTweets.map((t) => ({
        twitter_id: t.twitter_id,
        text: t.text,
        author_username: t.author_username,
      })),
      project.thesis,
      project.name
    );

    const scoreMap = new Map(scored.map((s) => [s.twitter_id, s]));

    // 7. Store new content
    const contentToInsert = newTweets.map((t) => ({
      project_id: projectId,
      source_type: t.source_type,
      source_identifier: t.source_identifier,
      twitter_id: t.twitter_id,
      author_username: t.author_username,
      author_display_name: t.author_display_name,
      text: t.text,
      tweet_created_at: t.tweet_created_at,
      ai_relevance_score: scoreMap.get(t.twitter_id)?.score || null,
      ai_summary: scoreMap.get(t.twitter_id)?.summary || null,
      engagement_metrics: t.engagement_metrics,
    }));

    await supabase.from("content").insert(contentToInsert);

    // 8. Fetch all recent content for memory synthesis
    const { data: recentContent } = await supabase
      .from("content")
      .select("*")
      .eq("project_id", projectId)
      .order("fetched_at", { ascending: false })
      .limit(50);

    // 9. Synthesize memory
    const memoryUpdates = await synthesizeMemory(
      project.name,
      project.thesis,
      recentContent || [],
      (currentMemory || []) as ProjectMemory[]
    );

    // 10. Upsert memory documents
    for (const update of memoryUpdates) {
      const existing = (currentMemory || []).find((m) => m.document_type === update.document_type);

      if (existing) {
        await supabase
          .from("project_memory")
          .update({
            content: update.content,
            version: existing.version + 1,
            synced_at: new Date().toISOString(),
          })
          .eq("id", existing.id);
      } else {
        await supabase.from("project_memory").insert({
          project_id: projectId,
          document_type: update.document_type,
          content: update.content,
        });
      }
    }

    // 11. Update last_polled_at
    await supabase
      .from("projects")
      .update({ last_polled_at: new Date().toISOString() })
      .eq("id", projectId);

    return { success: true };
  } catch (error) {
    console.error("Polling error:", error);
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}

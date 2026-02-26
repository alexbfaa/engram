// src/app/projects/[id]/page.tsx
"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Project, ProjectMemory, Content, MEMORY_DOCUMENT_TYPES } from "@/lib/types";

export default function ProjectDashboardPage() {
  const params = useParams();
  const projectId = params?.id as string;

  const [project, setProject] = useState<Project | null>(null);
  const [memory, setMemory] = useState<ProjectMemory[]>([]);
  const [content, setContent] = useState<Content[]>([]);
  const [loading, setLoading] = useState(true);
  const [polling, setPolling] = useState(false);
  const [expandedMemory, setExpandedMemory] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const [projectRes, contentRes] = await Promise.all([
        fetch(`/api/projects/${projectId}`),
        fetch(`/api/projects/${projectId}/content?limit=30`),
      ]);

      const projectData = await projectRes.json();
      const contentData = await contentRes.json();

      if (projectData.project) {
        setProject(projectData.project);
        setMemory(projectData.memory || []);
      }
      setContent(contentData.content || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handlePoll = async () => {
    setPolling(true);
    try {
      await fetch(`/api/projects/${projectId}/poll`, { method: "POST" });
      await fetchData();
    } catch (err) {
      console.error(err);
    } finally {
      setPolling(false);
    }
  };

  const formatTimeAgo = (dateStr: string | null) => {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHrs = Math.floor(diffMins / 60);
    if (diffHrs < 24) return `${diffHrs}h ago`;
    const diffDays = Math.floor(diffHrs / 24);
    return `${diffDays}d ago`;
  };

  const getMemoryContent = (docType: string) => {
    return memory.find((m) => m.document_type === docType);
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-[var(--background)] flex items-center justify-center">
        <div className="text-[var(--text-muted)]">Loading...</div>
      </main>
    );
  }

  if (!project) {
    return (
      <main className="min-h-screen bg-[var(--background)] flex items-center justify-center">
        <div className="text-[var(--text-muted)]">Project not found</div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[var(--background)]">
      <header className="sticky top-0 z-10 bg-[var(--background)]/80 backdrop-blur-sm border-b border-[var(--border)]">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              ← Back
            </Link>
            <h1 className="text-lg font-semibold text-[var(--text-primary)]">
              {project.name}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={`/projects/${projectId}/settings`}
              className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-sm text-[var(--text-secondary)] hover:bg-[var(--surface)]"
            >
              Settings
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto p-6 space-y-6">
        {/* Thesis */}
        <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--surface)]">
          <p className="text-[var(--text-secondary)]">{project.thesis}</p>
        </div>

        {/* Memory Cards */}
        <section className="space-y-3">
          <h2 className="text-sm font-medium text-[var(--text-muted)] uppercase tracking-wide">
            Intelligence
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {MEMORY_DOCUMENT_TYPES.map(({ type, label }) => {
              const doc = getMemoryContent(type);
              const isExpanded = expandedMemory === type;

              return (
                <div
                  key={type}
                  className={`rounded-xl border bg-[var(--surface)] overflow-hidden transition-all ${
                    doc
                      ? "border-[var(--border)] cursor-pointer hover:border-[var(--accent)]"
                      : "border-dashed border-[var(--border)] opacity-50"
                  } ${isExpanded ? "col-span-2 md:col-span-3" : ""}`}
                  onClick={() => doc && setExpandedMemory(isExpanded ? null : type)}
                >
                  <div className="p-3 flex items-center justify-between">
                    <span className="font-medium text-sm text-[var(--text-primary)]">
                      {label}
                    </span>
                    {doc && (
                      <span className="text-xs text-[var(--text-muted)]">
                        v{doc.version}
                      </span>
                    )}
                  </div>
                  {isExpanded && doc && (
                    <div className="px-3 pb-3 border-t border-[var(--border)]">
                      <div className="pt-3 text-sm text-[var(--text-secondary)] whitespace-pre-wrap">
                        {doc.content}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Content Feed */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-[var(--text-muted)] uppercase tracking-wide">
              Recent Activity
            </h2>
            <button
              onClick={handlePoll}
              disabled={polling}
              className="px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-sm font-medium hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {polling ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          {content.length === 0 ? (
            <div className="text-center py-8 border border-dashed border-[var(--border)] rounded-xl">
              <p className="text-[var(--text-muted)]">No content yet</p>
              <button
                onClick={handlePoll}
                disabled={polling}
                className="mt-2 text-[var(--accent)] hover:underline text-sm"
              >
                Run first poll
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {content.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl border border-[var(--border)] bg-[var(--surface)]"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium text-[var(--text-primary)]">
                          @{item.author_username}
                        </span>
                        <span className="text-xs text-[var(--text-muted)]">
                          {formatTimeAgo(item.tweet_created_at)}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 text-xs rounded ${
                            item.source_type === "account"
                              ? "bg-blue-500/10 text-blue-500"
                              : "bg-green-500/10 text-green-500"
                          }`}
                        >
                          {item.source_type}
                        </span>
                      </div>
                      <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap">
                        {item.text}
                      </p>
                      {item.ai_summary && (
                        <p className="mt-2 text-xs text-[var(--accent)]">
                          AI: {item.ai_summary}
                        </p>
                      )}
                    </div>
                    {item.ai_relevance_score !== null && (
                      <div
                        className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold ${
                          item.ai_relevance_score >= 80
                            ? "bg-green-500/20 text-green-500"
                            : item.ai_relevance_score >= 60
                            ? "bg-yellow-500/20 text-yellow-500"
                            : item.ai_relevance_score >= 40
                            ? "bg-orange-500/20 text-orange-500"
                            : "bg-gray-500/20 text-gray-500"
                        }`}
                      >
                        {item.ai_relevance_score}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

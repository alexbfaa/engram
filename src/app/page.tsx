// src/app/page.tsx
"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Project } from "@/lib/types";

export default function Home() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/projects")
      .then((res) => res.json())
      .then((data) => {
        setProjects(data.projects || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const formatTimeAgo = (dateStr: string | null) => {
    if (!dateStr) return "Never";
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffHrs = Math.floor(diffMs / (1000 * 60 * 60));
    if (diffHrs < 1) return "Just now";
    if (diffHrs < 24) return `${diffHrs}h ago`;
    const diffDays = Math.floor(diffHrs / 24);
    return `${diffDays}d ago`;
  };

  return (
    <main className="min-h-screen bg-[var(--background)]">
      <header className="sticky top-0 z-10 bg-[var(--background)]/80 backdrop-blur-sm border-b border-[var(--border)]">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <h1 className="text-xl font-bold text-[var(--text-primary)]">Engram</h1>
          <ThemeToggle />
        </div>
      </header>

      <div className="max-w-4xl mx-auto p-6 space-y-6">
        <div className="flex items-center justify-between">
          <p className="text-[var(--text-secondary)]">
            Investment intelligence tracking
          </p>
          <Link
            href="/projects/new"
            className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white font-medium hover:bg-[var(--accent-hover)] transition-colors"
          >
            + New Project
          </Link>
        </div>

        {loading ? (
          <div className="text-center py-12 text-[var(--text-muted)]">Loading...</div>
        ) : projects.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-[var(--border)] rounded-xl">
            <p className="text-[var(--text-muted)] mb-4">No projects yet</p>
            <Link
              href="/projects/new"
              className="text-[var(--accent)] hover:underline"
            >
              Create your first project
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {projects.map((project) => (
              <Link
                key={project.id}
                href={`/projects/${project.id}`}
                className="block p-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)] transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="font-semibold text-[var(--text-primary)]">
                      {project.name}
                    </h2>
                    <p className="text-sm text-[var(--text-muted)] mt-1 line-clamp-2">
                      {project.thesis}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-xs rounded-full ${
                      project.status === "active"
                        ? "bg-green-500/10 text-green-500"
                        : project.status === "paused"
                        ? "bg-yellow-500/10 text-yellow-500"
                        : "bg-gray-500/10 text-gray-500"
                    }`}
                  >
                    {project.status}
                  </span>
                </div>
                <div className="flex items-center gap-4 mt-3 text-xs text-[var(--text-muted)]">
                  <span>Last polled: {formatTimeAgo(project.last_polled_at)}</span>
                  <span>Every {project.polling_interval_hours}h</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

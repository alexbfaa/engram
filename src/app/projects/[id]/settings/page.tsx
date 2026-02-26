// src/app/projects/[id]/settings/page.tsx
"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Project, ProjectAccount } from "@/lib/types";

export default function ProjectSettingsPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params?.id as string;

  const [project, setProject] = useState<Project | null>(null);
  const [accounts, setAccounts] = useState<ProjectAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form state
  const [name, setName] = useState("");
  const [thesis, setThesis] = useState("");
  const [description, setDescription] = useState("");
  const [pollingInterval, setPollingInterval] = useState(4);
  const [status, setStatus] = useState<string>("active");

  // Add account state
  const [newUsername, setNewUsername] = useState("");
  const [newAccountType, setNewAccountType] = useState<"subject" | "analyst">("subject");
  const [addingAccount, setAddingAccount] = useState(false);

  const fetchProject = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}`);
      const data = await res.json();
      if (data.project) {
        setProject(data.project);
        setAccounts(data.accounts || []);
        setName(data.project.name);
        setThesis(data.project.thesis);
        setDescription(data.project.description || "");
        setPollingInterval(data.project.polling_interval_hours);
        setStatus(data.project.status);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchProject();
  }, [fetchProject]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          thesis,
          description: description || null,
          polling_interval_hours: pollingInterval,
          status,
        }),
      });
      await fetchProject();
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername.trim()) return;

    setAddingAccount(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/accounts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: newUsername,
          account_type: newAccountType,
        }),
      });
      const data = await res.json();
      if (data.error) {
        alert(data.error);
      } else {
        setNewUsername("");
        await fetchProject();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setAddingAccount(false);
    }
  };

  const handleRemoveAccount = async (accountId: number) => {
    if (!confirm("Remove this account?")) return;

    try {
      await fetch(`/api/projects/${projectId}/accounts?accountId=${accountId}`, {
        method: "DELETE",
      });
      await fetchProject();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async () => {
    if (!confirm("Delete this project? This cannot be undone.")) return;

    try {
      await fetch(`/api/projects/${projectId}`, { method: "DELETE" });
      router.push("/");
    } catch (err) {
      console.error(err);
    }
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
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href={`/projects/${projectId}`}
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              ← Back
            </Link>
            <h1 className="text-lg font-semibold text-[var(--text-primary)]">
              Settings
            </h1>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <div className="max-w-2xl mx-auto p-6 space-y-8">
        {/* Project Details */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">Project Details</h2>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
              Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
              Thesis
            </label>
            <textarea
              value={thesis}
              onChange={(e) => setThesis(e.target.value)}
              rows={3}
              className="w-full px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="w-full px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
                Polling Interval
              </label>
              <select
                value={pollingInterval}
                onChange={(e) => setPollingInterval(parseInt(e.target.value))}
                className="w-full px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)]"
              >
                <option value={1}>Every hour</option>
                <option value={2}>Every 2 hours</option>
                <option value={4}>Every 4 hours</option>
                <option value={8}>Every 8 hours</option>
                <option value={12}>Every 12 hours</option>
                <option value={24}>Daily</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)]"
              >
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white font-medium hover:bg-[var(--accent-hover)] disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </section>

        {/* Tracked Accounts */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">Tracked Accounts</h2>

          <form onSubmit={handleAddAccount} className="flex gap-2">
            <input
              type="text"
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value.replace(/^@/, ""))}
              placeholder="Username"
              className="flex-1 px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)]"
            />
            <select
              value={newAccountType}
              onChange={(e) => setNewAccountType(e.target.value as "subject" | "analyst")}
              className="px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)]"
            >
              <option value="subject">Subject</option>
              <option value="analyst">Analyst</option>
            </select>
            <button
              type="submit"
              disabled={addingAccount || !newUsername.trim()}
              className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white font-medium hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {addingAccount ? "..." : "Add"}
            </button>
          </form>

          {accounts.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No accounts tracked yet.</p>
          ) : (
            <div className="space-y-2">
              {accounts.map((account) => (
                <div
                  key={account.id}
                  className="flex items-center justify-between p-3 rounded-lg border border-[var(--border)] bg-[var(--surface)]"
                >
                  <div>
                    <span className="font-medium text-[var(--text-primary)]">
                      @{account.username}
                    </span>
                    <span
                      className={`ml-2 px-2 py-0.5 text-xs rounded-full ${
                        account.account_type === "subject"
                          ? "bg-blue-500/10 text-blue-500"
                          : "bg-purple-500/10 text-purple-500"
                      }`}
                    >
                      {account.account_type}
                    </span>
                  </div>
                  <button
                    onClick={() => handleRemoveAccount(account.id)}
                    className="text-red-500 hover:text-red-400 text-sm"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Danger Zone */}
        <section className="space-y-4 pt-4 border-t border-[var(--border)]">
          <h2 className="text-lg font-semibold text-red-500">Danger Zone</h2>
          <button
            onClick={handleDelete}
            className="px-4 py-2 rounded-lg border border-red-500 text-red-500 hover:bg-red-500/10"
          >
            Delete Project
          </button>
        </section>
      </div>
    </main>
  );
}

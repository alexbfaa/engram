import { ThemeToggle } from "@/components/ThemeToggle";

export default function Home() {
  return (
    <main className="min-h-screen bg-[var(--background)]">
      <header className="fixed top-0 right-0 p-4">
        <ThemeToggle />
      </header>
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-[var(--text-primary)] mb-4">
            Engram
          </h1>
          <p className="text-[var(--text-secondary)] mb-8">
            Persistent intelligence gathering system
          </p>
          <div className="text-sm text-[var(--text-muted)]">
            Scaffold deployed successfully
          </div>
        </div>
      </div>
    </main>
  );
}

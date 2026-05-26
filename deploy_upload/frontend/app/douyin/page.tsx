import { AdminShell } from '@/components/AdminShell';
import { RankingDashboard } from '@/components/RankingDashboard';

export default function DouyinPage({ searchParams }: { searchParams: { title?: string } }) {
  return (
    <AdminShell>
      <main className="p-5">
        <div className="overflow-hidden rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] glow-border">
          <RankingDashboard initialTitle={searchParams.title ?? ''} initialPlatform="douyin" />
        </div>
      </main>
    </AdminShell>
  );
}

import { AdminShell } from '@/components/AdminShell';
import { TrendOverview } from '@/components/TrendOverview';

export default function HomePage() {
  return (
    <AdminShell>
      <main className="p-5">
        <TrendOverview />
      </main>
    </AdminShell>
  );
}

import { prisma } from '@/lib/prisma';
import DashboardClient from '@/components/DashboardClient';

export const dynamic = 'force-dynamic'; // Ensure we always fetch fresh DB data

export default async function Home() {
  // 仅由于 MVP 数据量较小，直接全量拉取，生产环境可按需分页或做服务端聚合
  const costRecords = await prisma.costRecord.findMany({
    orderBy: { date: 'desc' }
  });

  return (
    <main className="min-h-screen bg-[#0A0A0B] text-white selection:bg-indigo-500/30">
      <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 pointer-events-none mix-blend-overlay"></div>
      <div className="absolute top-0 -translate-y-12 inset-x-0 h-[500px] bg-gradient-to-b from-indigo-500/20 to-transparent blur-3xl pointer-events-none"></div>
      
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <header className="mb-8 flex items-center justify-between border-b border-white/10 pb-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white/90">AWS FinOps Dashboard</h1>
            <p className="mt-2 text-sm text-gray-400">AWS 云成本自动化分摊管理平台 (MVP v1.0)</p>
          </div>
        </header>

        <DashboardClient initialData={costRecords} />
      </div>
    </main>
  );
}

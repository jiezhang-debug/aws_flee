import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { generateMockAWSData } from '@/lib/mockGenerator';
import { runAllocationEngine } from '@/lib/allocationEngine';
import { subMonths, format } from 'date-fns';

export async function POST() {
  try {
    // 模拟数据拉取逻辑：拉取过去 3 个月的数据（含本月）
    const monthsToSync = [
      format(new Date(), 'yyyy-MM'), // 当月
      format(subMonths(new Date(), 1), 'yyyy-MM'), // 上月 M-1
      format(subMonths(new Date(), 2), 'yyyy-MM'), // M-2
    ];

    let totalRecordsInserted = 0;

    // 为了 MVP 简单起见，每次拉取前清理所有旧数据 (全量刷新)
    await prisma.costRecord.deleteMany();

    for (const monthStr of monthsToSync) {
      const isCurrentMonth = monthStr === format(new Date(), 'yyyy-MM');
      
      // 1. 生成 Mock 的原始账单数据 (替代真实 AWS API)
      const rawRecords = generateMockAWSData(monthStr, isCurrentMonth);

      // 2. 核心分摊引擎清洗数据
      const allocatedRecords = runAllocationEngine(rawRecords);

      // 3. 将清洗后数据按天拆分入库 (简化逻辑：将月度总费用平均分摊到每天，或直接记在当月最后一天/第一天。
      // 因为 PRD 要求按天看趋势，我们将每条分摊记录分配到该月的随机某几天，或者直接简化为每天一份)
      // 为展示天级趋势，我们将每一条记录除以28天，生成28条天级记录
      
      const dailyRecords = [];
      for (const record of allocatedRecords) {
        const dailyCost = record.allocatedCost / 28;
        for (let day = 1; day <= 28; day++) {
          const dateStr = `${monthStr}-${String(day).padStart(2, '0')}`;
          dailyRecords.push({
            date: dateStr,
            department: record.department,
            module: record.module,
            tag: record.tag,
            service: record.service,
            allocatedCost: dailyCost
          });
        }
      }

      // 批量插入数据库
      const created = await prisma.costRecord.createMany({
        data: dailyRecords
      });
      totalRecordsInserted += created.count;
    }

    // 记录同步日志
    await prisma.syncLog.create({
      data: {
        status: 'SUCCESS',
        recordsRows: totalRecordsInserted
      }
    });

    return NextResponse.json({ 
      success: true, 
      message: `Successfully synchronized and allocated ${totalRecordsInserted} daily records across ${monthsToSync.length} months.` 
    });
  } catch (error: any) {
    console.error('Sync Error:', error);
    await prisma.syncLog.create({
      data: {
        status: 'FAILED',
        recordsRows: 0
      }
    });
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

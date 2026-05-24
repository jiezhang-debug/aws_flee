'use client';
import { useState, useMemo } from 'react';
import CostMatrixTable, { MatrixRow } from './CostMatrixTable';
import DailyTrendChart from './DailyTrendChart';
import ExportExcelButton from './ExportExcelButton';
import { AlertCircle, RefreshCw, BarChart2, Table } from 'lucide-react';
import { format, subMonths } from 'date-fns';

interface DashboardClientProps {
  initialData: any[];
}

/** 部门固定排序 */
const DEPARTMENT_ORDER = ['共用', 'SmartProduct', 'Community', 'AI', 'Phone', 'IT'];

function deptSortIndex(dept: string): number {
  const i = DEPARTMENT_ORDER.indexOf(dept);
  return i === -1 ? 999 : i;
}

export default function DashboardClient({ initialData }: DashboardClientProps) {
  const [data, setData] = useState(initialData);
  const [isSyncing, setIsSyncing] = useState(false);
  const [viewMode, setViewMode] = useState<'monthly' | 'daily'>('monthly');

  const currentMonthStr = format(new Date(), 'yyyy-MM');
  const lastMonthStr = format(subMonths(new Date(), 1), 'yyyy-MM');
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      await fetch('/api/sync', { method: 'POST' });
      window.location.reload();
    } catch (e) {
      console.error(e);
      setIsSyncing(false);
    }
  };

  // 聚合矩阵数据 (含合并行与子行处理)
  const matrixData = useMemo(() => {
    const prevMonth = format(subMonths(new Date(selectedMonth + '-01'), 1), 'yyyy-MM');

    // 第一步：按 (department, module, tag) 聚合
    const aggMap = new Map<string, {
      department: string;
      module: string;
      tag: string;
      m1Cost: number;
      mCost: number;
    }>();

    data.forEach(record => {
      const isM = record.date.startsWith(selectedMonth);
      const isM1 = record.date.startsWith(prevMonth);
      if (!isM && !isM1) return;

      const groupKey = `${record.department}|${record.module}|${record.tag}`;
      if (!aggMap.has(groupKey)) {
        aggMap.set(groupKey, {
          department: record.department,
          module: record.module,
          tag: record.tag,
          m1Cost: 0,
          mCost: 0,
        });
      }
      const entry = aggMap.get(groupKey)!;
      if (isM) entry.mCost += record.allocatedCost;
      if (isM1) entry.m1Cost += record.allocatedCost;
    });

    const allEntries = Array.from(aggMap.values());

    // 第二步：构建行列表，识别 Public 行作为子行
    // 对于每个 (department, module)，如果有 Public 标签行，则将其作为该模块下同标签（非 Public）行的子行
    // 如果模块只有一个 Public 行（例如公共分摊模块），则保留为独立行

    // 先按 department + module 分组
    const moduleMap = new Map<string, typeof allEntries>();
    allEntries.forEach(entry => {
      const modKey = `${entry.department}|${entry.module}`;
      if (!moduleMap.has(modKey)) {
        moduleMap.set(modKey, []);
      }
      moduleMap.get(modKey)!.push(entry);
    });

    const rows: MatrixRow[] = [];

    moduleMap.forEach((entries, modKey) => {
      // 分离 Public 行和普通行
      const publicEntries = entries.filter(e => e.tag === 'Public' || e.tag.includes('Public'));
      const normalEntries = entries.filter(e => e.tag !== 'Public' && !e.tag.includes('Public'));

      if (normalEntries.length === 0 && publicEntries.length > 0) {
        // 只有 Public 行（如 Public分摊 模块），直接展示
        publicEntries.forEach(entry => {
          rows.push({
            key: `row-${modKey}-${entry.tag}`,
            account: '主业务账号',
            department: entry.department,
            module: entry.module,
            tag: entry.tag,
            m1Cost: entry.m1Cost,
            mCost: entry.mCost,
            mom: entry.mCost - entry.m1Cost,
            accountRowSpan: 0,
            departmentRowSpan: 0,
            moduleRowSpan: 0,
            isSubRow: false,
            parentKey: null,
          });
        });
        return;
      }

      // 有普通行，将 Public 行合并到同名模块的非 Public 行中
      normalEntries.forEach(entry => {
        const parentKey = `row-${modKey}-${entry.tag}`;
        
        // 找对应的 Public 行（匹配同一模块）
        const matchingPublic = publicEntries.length > 0 ? publicEntries[0] : null;
        
        if (matchingPublic) {
          // 父行：显示标签名称，费用仅包含直标费用
          rows.push({
            key: parentKey,
            account: '主业务账号',
            department: entry.department,
            module: entry.module,
            tag: entry.tag,
            m1Cost: entry.m1Cost,
            mCost: entry.mCost,
            mom: entry.mCost - entry.m1Cost,
            accountRowSpan: 0,
            departmentRowSpan: 0,
            moduleRowSpan: 0,
            isSubRow: false,
            parentKey: null,
          });
          
          // 子行：显示 Public 分摊到该模块的费用
          rows.push({
            key: `${parentKey}-public`,
            account: '',
            department: entry.department,
            module: entry.module,
            tag: 'Public',
            m1Cost: matchingPublic.m1Cost,
            mCost: matchingPublic.mCost,
            mom: matchingPublic.mCost - matchingPublic.m1Cost,
            accountRowSpan: 0,
            departmentRowSpan: 0,
            moduleRowSpan: 0,
            isSubRow: true,
            parentKey,
          });
          
          // 从 publicEntries 中移除已处理的
          publicEntries.shift();
        } else {
          // 无 Public 行，独立显示
          rows.push({
            key: parentKey,
            account: '主业务账号',
            department: entry.department,
            module: entry.module,
            tag: entry.tag,
            m1Cost: entry.m1Cost,
            mCost: entry.mCost,
            mom: entry.mCost - entry.m1Cost,
            accountRowSpan: 0,
            departmentRowSpan: 0,
            moduleRowSpan: 0,
            isSubRow: false,
            parentKey: null,
          });
        }
      });

      // 剩余的 Public 行（如果有多个 Public 或没有匹配到）
      publicEntries.forEach(entry => {
        rows.push({
          key: `row-${modKey}-${entry.tag}-extra`,
          account: '主业务账号',
          department: entry.department,
          module: entry.module,
          tag: entry.tag,
          m1Cost: entry.m1Cost,
          mCost: entry.mCost,
          mom: entry.mCost - entry.m1Cost,
          accountRowSpan: 0,
          departmentRowSpan: 0,
          moduleRowSpan: 0,
          isSubRow: false,
          parentKey: null,
        });
      });
    });

    // 第三步：排序 — 先按部门固定顺序，再按模块名，同模块下父行在前子行在后
    rows.sort((a, b) => {
      const deptCmp = deptSortIndex(a.department) - deptSortIndex(b.department);
      if (deptCmp !== 0) return deptCmp;
      const modCmp = a.module.localeCompare(b.module);
      if (modCmp !== 0) return modCmp;
      // 父行在前，子行在后
      if (a.isSubRow !== b.isSubRow) return a.isSubRow ? 1 : -1;
      return a.tag.localeCompare(b.tag);
    });

    // 第四步：计算 rowSpan（账号列、部门列、模块列合并）
    const totalRows = rows.length;
    if (totalRows > 0) {
      rows[0].accountRowSpan = totalRows;
    }

    let i = 0;
    while (i < rows.length) {
      // 计算部门 rowSpan
      const dept = rows[i].department;
      let deptSpanEnd = i;
      while (deptSpanEnd < rows.length && rows[deptSpanEnd].department === dept) {
        deptSpanEnd++;
      }
      const deptSpan = deptSpanEnd - i;
      rows[i].departmentRowSpan = deptSpan;

      // 在部门范围内计算模块 rowSpan
      let j = i;
      while (j < deptSpanEnd) {
        const mod = rows[j].module;
        let modSpanEnd = j;
        while (modSpanEnd < deptSpanEnd && rows[modSpanEnd].module === mod) {
          modSpanEnd++;
        }
        const modSpan = modSpanEnd - j;
        rows[j].moduleRowSpan = modSpan;
        j = modSpanEnd;
      }

      i = deptSpanEnd;
    }

    return rows;
  }, [data, selectedMonth]);

  // 为 Excel 导出生成为扁平数据（展开所有子行）
  const flatExportData = useMemo(() => {
    return matrixData.map(row => ({
      key: row.key,
      account: row.account || '主业务账号',
      department: row.department,
      module: row.module,
      tag: row.tag,
      m1Cost: row.m1Cost,
      mCost: row.mCost,
      mom: row.mom,
    }));
  }, [matrixData]);

  return (
    <div className="space-y-6">
      {/* 24-48小时延迟提示警告 (PRD要求醒目位置) */}
      <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-200 shadow-[0_0_20px_rgba(245,158,11,0.05)]">
        <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
        <div className="text-sm">
          <strong className="font-semibold block mb-1">数据延迟告知 (非常重要)</strong>
          当前天级账单存在24-48小时技术延迟，数据以AWS官方实际出账为准。
        </div>
      </div>

      {/* 控制栏 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-2 bg-white/5 border border-white/10 rounded-xl backdrop-blur-md">
        <div className="flex items-center gap-2 p-1 bg-black/20 rounded-lg">
          <button
            onClick={() => setViewMode('monthly')}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
              viewMode === 'monthly' ? 'bg-white/10 text-white shadow-sm' : 'text-white/50 hover:text-white/80'
            }`}
          >
            <Table className="w-4 h-4" />
            按月看历史
          </button>
          <button
            onClick={() => setViewMode('daily')}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
              viewMode === 'daily' ? 'bg-white/10 text-white shadow-sm' : 'text-white/50 hover:text-white/80'
            }`}
          >
            <BarChart2 className="w-4 h-4" />
            按天看趋势
          </button>
        </div>

        <div className="flex items-center gap-3 px-2">
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="bg-black/20 border border-white/10 text-white text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block px-3 py-2 outline-none"
          >
            <option value={currentMonthStr}>{currentMonthStr} (当月)</option>
            <option value={lastMonthStr}>{lastMonthStr} (上月)</option>
            <option value={format(subMonths(new Date(), 2), 'yyyy-MM')}>{format(subMonths(new Date(), 2), 'yyyy-MM')}</option>
          </select>

          <button
            onClick={handleSync}
            disabled={isSyncing}
            className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 text-white rounded-lg text-sm font-medium transition-colors border border-white/10 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            同步最新数据
          </button>

          {viewMode === 'monthly' && <ExportExcelButton data={flatExportData} />}
        </div>
      </div>

      {/* 主视图区 */}
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
        {viewMode === 'monthly' ? (
          <CostMatrixTable data={matrixData} />
        ) : (
          <DailyTrendChart data={data} month={selectedMonth} />
        )}
      </div>
    </div>
  );
}
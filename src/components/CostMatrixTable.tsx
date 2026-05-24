'use client';

import { useState, useMemo } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

export interface MatrixRow {
  key: string;
  account: string;
  department: string;
  module: string;
  tag: string;
  m1Cost: number;
  mCost: number;
  mom: number;
  accountRowSpan: number;
  departmentRowSpan: number;
  moduleRowSpan: number;
  isSubRow: boolean;
  parentKey: string | null;
}

interface CostMatrixTableProps {
  data: MatrixRow[];
}

export default function CostMatrixTable({ data }: CostMatrixTableProps) {
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());

  const toggleExpand = (key: string) => {
    setExpandedKeys(prev => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  // 预计算每个行的有效 rowSpan（考虑展开/折叠状态）
  const effectiveSpans = useMemo(() => {
    const moduleVisibleAfter = new Map<string, number>();
    const deptVisibleAfter = new Map<string, { firstIdx: number; count: number }>();

    // 计算部门可见行数
    let deptStart = 0;
    while (deptStart < data.length) {
      const dept = data[deptStart].department;
      let deptEnd = deptStart;
      while (deptEnd < data.length && data[deptEnd].department === dept) {
        deptEnd++;
      }
      // 统计可见行（排除隐藏子行）
      let visibleCount = 0;
      for (let k = deptStart; k < deptEnd; k++) {
        const r = data[k];
        if (r.isSubRow) {
          const parentExpanded = expandedKeys.has(r.parentKey ?? '');
          if (!parentExpanded) continue;
        }
        visibleCount++;
      }
      deptVisibleAfter.set(data[deptStart].key, { firstIdx: deptStart, count: visibleCount });
      deptStart = deptEnd;
    }

    // 计算模块可见行数（仅在部门范围内）
    let i = 0;
    while (i < data.length) {
      const dept = data[i].department;
      let deptEnd = i;
      while (deptEnd < data.length && data[deptEnd].department === dept) deptEnd++;

      let j = i;
      while (j < deptEnd) {
        if (data[j].isSubRow) { j++; continue; }
        const mod = data[j].module;
        let modEnd = j;
        while (modEnd < deptEnd && data[modEnd].module === mod) modEnd++;

        let visibleCount = 0;
        for (let k = j; k < modEnd; k++) {
          const r = data[k];
          if (r.isSubRow) {
            const parentExpanded = expandedKeys.has(r.parentKey ?? '');
            if (!parentExpanded) continue;
          }
          visibleCount++;
        }
        moduleVisibleAfter.set(data[j].key, visibleCount);
        j = modEnd;
      }
      i = deptEnd;
    }

    return { moduleVisibleAfter, deptVisibleAfter };
  }, [data, expandedKeys]);

  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md shadow-2xl">
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left text-white/80">
          <thead className="text-xs text-white/60 uppercase bg-white/5 border-b border-white/10">
            <tr>
              <th scope="col" className="px-4 py-2.5 font-semibold">账号</th>
              <th scope="col" className="px-4 py-2.5 font-semibold">业务归属 (部门)</th>
              <th scope="col" className="px-4 py-2.5 font-semibold">业务模块 (Module)</th>
              <th scope="col" className="px-4 py-2.5 font-semibold">标签信息 (Tag)</th>
              <th scope="col" className="px-4 py-2.5 font-semibold text-right">M-1月费用</th>
              <th scope="col" className="px-4 py-2.5 font-semibold text-right">M月费用</th>
              <th scope="col" className="px-4 py-2.5 font-semibold text-right">较上月增加 (MoM)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {data.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-12 text-center text-white/40">暂无数据</td>
              </tr>
            ) : (
              data.map((row) => {
                const isMoMPositive = row.mom > 0;
                const isExpanded = expandedKeys.has(row.parentKey ?? row.key);
                const isHidden = row.isSubRow && !isExpanded;
                const hasExpandablePublic = !row.isSubRow && data.some(r => r.parentKey === row.key);

                // 有效 moduleRowSpan
                const effectiveModuleSpan = row.moduleRowSpan > 0 && !row.isSubRow
                  ? (effectiveSpans.moduleVisibleAfter.get(row.key) ?? row.moduleRowSpan)
                  : row.moduleRowSpan;

                // 有效 departmentRowSpan
                const effectiveDeptSpan = row.departmentRowSpan > 0
                  ? (effectiveSpans.deptVisibleAfter.get(row.key)?.count ?? row.departmentRowSpan)
                  : row.departmentRowSpan;

                return (
                  <tr
                    key={row.key}
                    className={`hover:bg-white/[0.02] transition-colors ${isHidden ? 'hidden' : ''} ${row.isSubRow ? 'bg-white/[0.01]' : ''}`}
                  >
                    {/* 账号 - 合并单元格 */}
                    {row.accountRowSpan > 0 ? (
                      <td
                        rowSpan={row.accountRowSpan}
                        className="px-4 py-2.5 font-medium text-white/90 text-center align-middle"
                      >
                        {row.account}
                      </td>
                    ) : null}

                    {/* 业务归属 (部门) - 合并单元格 */}
                    {row.departmentRowSpan > 0 ? (
                      <td
                        rowSpan={effectiveDeptSpan}
                        className="px-4 py-2.5 align-middle"
                      >
                        <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                          {row.department}
                        </span>
                      </td>
                    ) : null}

                    {/* 业务模块 (Module) - 合并单元格 */}
                    {row.moduleRowSpan > 0 ? (
                      <td
                        rowSpan={effectiveModuleSpan}
                        className={`px-4 py-2.5 ${hasExpandablePublic && isExpanded ? 'align-middle' : 'align-top'} ${row.isSubRow ? 'text-white/40 text-xs' : ''}`}
                      >
                        {row.isSubRow ? '└ Public 分摊' : row.module}
                      </td>
                    ) : null}

                    {/* 标签信息 (Tag) */}
                    <td className="px-4 py-2.5 text-white/60">
                      {hasExpandablePublic ? (
                        <button
                          onClick={() => toggleExpand(row.key)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer"
                          title="点击查看 Public 分摊明细"
                        >
                          {isExpanded ? (
                            <ChevronDown className="w-3 h-3" />
                          ) : (
                            <ChevronRight className="w-3 h-3" />
                          )}
                          {row.tag}
                        </button>
                      ) : row.isSubRow ? (
                        <span className="text-white/40 text-xs pl-4">Public</span>
                      ) : (
                        <span>{row.tag}</span>
                      )}
                    </td>

                    {/* M-1月费用 */}
                    <td className="px-4 py-2.5 text-right font-mono">
                      ${row.m1Cost.toFixed(2)}
                    </td>

                    {/* M月费用 */}
                    <td className="px-4 py-2.5 text-right font-mono">
                      ${row.mCost.toFixed(2)}
                    </td>

                    {/* 较上月增加 (MoM) */}
                    <td className="px-4 py-2.5 text-right">
                      {row.mom === 0 ? (
                        <span className="font-mono text-gray-400">$0.00</span>
                      ) : (
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold font-mono border ${
                          isMoMPositive
                            ? 'bg-red-500/10 text-red-400 border-red-500/20'
                            : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        }`}>
                          {isMoMPositive ? '+' : ''}${row.mom.toFixed(2)}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
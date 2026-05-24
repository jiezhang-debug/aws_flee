'use client';
import { Download } from 'lucide-react';
import * as XLSX from 'xlsx';

export default function ExportExcelButton({ data }: { data: any[] }) {
  const exportToExcel = () => {
    // 按照财务要求，保留 2 位小数
    const formattedData = data.map(row => ({
      '账号': row.account,
      '业务归属 (部门)': row.department,
      '业务模块 (Module)': row.module,
      '标签信息 (Tag)': row.tag,
      'M-1月费用 ($)': Number(row.m1Cost.toFixed(2)),
      'M月费用 ($)': Number(row.mCost.toFixed(2)),
      '较上月增加 (MoM $)': Number(row.mom.toFixed(2))
    }));
    
    const ws = XLSX.utils.json_to_sheet(formattedData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Cost Matrix");
    XLSX.writeFile(wb, "AWS_Cost_Allocation.xlsx");
  };

  return (
    <button 
      onClick={exportToExcel} 
      className="flex items-center gap-2 px-4 py-2 bg-indigo-600/90 hover:bg-indigo-500 text-white rounded-lg text-sm font-semibold shadow-[0_0_15px_rgba(79,70,229,0.3)] transition-all hover:scale-105 active:scale-95 border border-indigo-500/50"
    >
      <Download className="w-4 h-4" />
      导出为 Excel
    </button>
  );
}

'use client';
import { useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

interface DailyTrendChartProps {
  data: any[];
  month: string;
}

export default function DailyTrendChart({ data, month }: DailyTrendChartProps) {
  // 数据格式转换：按 date 聚合各 department 的 allocatedCost
  const chartData = useMemo(() => {
    const dailyMap: Record<string, any> = {};
    const filteredData = data.filter(d => d.date.startsWith(month));

    filteredData.forEach(record => {
      if (!dailyMap[record.date]) {
        dailyMap[record.date] = { date: record.date };
      }
      const dept = record.department;
      dailyMap[record.date][dept] = (dailyMap[record.date][dept] || 0) + record.allocatedCost;
    });

    return Object.values(dailyMap).sort((a: any, b: any) => a.date.localeCompare(b.date));
  }, [data, month]);

  const departments = ['共用', 'SmartProduct', 'Phone', 'Community', 'AI', 'IT'];
  const colors = ['#818cf8', '#34d399', '#f87171', '#fbbf24', '#c084fc', '#9ca3af'];

  return (
    <div className="h-[400px] w-full p-6 bg-white/5 border border-white/10 rounded-2xl shadow-xl backdrop-blur-sm">
      <h3 className="text-lg font-medium text-white/90 mb-6">按天看趋势 ({month})</h3>
      <ResponsiveContainer width="100%" height="85%">
        <BarChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#ffffff1a" vertical={false} />
          <XAxis 
            dataKey="date" 
            stroke="#9ca3af" 
            fontSize={12} 
            tickFormatter={(val) => val.split('-')[2]} 
            axisLine={false} 
            tickLine={false} 
          />
          <YAxis 
            stroke="#9ca3af" 
            fontSize={12} 
            tickFormatter={(val) => `$${val}`} 
            axisLine={false} 
            tickLine={false} 
          />
          <Tooltip 
            contentStyle={{ backgroundColor: '#1f2937', borderColor: '#374151', color: '#f3f4f6', borderRadius: '8px' }}
            itemStyle={{ color: '#e5e7eb' }}
          />
          <Legend wrapperStyle={{ paddingTop: '20px' }} />
          {departments.map((dept, index) => (
            <Bar key={dept} dataKey={dept} stackId="a" fill={colors[index % colors.length]} radius={[index === departments.length-1 ? 4 : 0, index === departments.length-1 ? 4 : 0, 0, 0]} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

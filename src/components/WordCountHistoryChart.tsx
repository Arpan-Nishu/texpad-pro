import React from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { WordCountHistory } from '../types';
import { TrendingUp, Calendar } from 'lucide-react';

interface WordCountHistoryProps {
  history: WordCountHistory;
}

export const WordCountHistoryChart: React.FC<WordCountHistoryProps> = ({ history }) => {
  // Sort history by date and take last 7 days
  const chartData = [...history]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-7)
    .map((item) => ({
      ...item,
      // Format date for display (e.g., "Oct 29")
      displayDate: new Date(item.date).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC' // Use UTC to avoid shift
      }),
    }));

  if (chartData.length < 2) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-slate-500 bg-slate-900/50 rounded-xl border border-slate-800 p-6 text-center">
        <Calendar className="w-8 h-8 mb-3 opacity-20" />
        <p className="text-xs font-medium">Writing History</p>
        <p className="text-[10px] mt-1 opacity-60">Complete more sessions to see your 7-day progress.</p>
      </div>
    );
  }

  const latestCount = chartData[chartData.length - 1].count;
  const previousCount = chartData[chartData.length - 2].count;
  const growth = latestCount - previousCount;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-xs font-bold text-slate-100 uppercase tracking-wider flex items-center gap-2">
            <TrendingUp className="w-3.5 h-3.5 text-indigo-400" />
            Writing Consistency
          </h3>
          <p className="text-[10px] text-slate-500 mt-0.5">Last 7 days word count progress</p>
        </div>
        {growth !== 0 && (
          <div className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
            growth > 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'
          }`}>
            {growth > 0 ? '+' : ''}{growth} today
          </div>
        )}
      </div>

      <div className="flex-1 min-h-[120px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
            <XAxis
              dataKey="displayDate"
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#64748b', fontSize: 10 }}
              dy={10}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#64748b', fontSize: 10 }}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0f172a',
                border: '1px solid #1e293b',
                borderRadius: '8px',
                fontSize: '11px',
                color: '#f1f5f9',
              }}
              itemStyle={{ color: '#818cf8' }}
              cursor={{ stroke: '#475569', strokeWidth: 1 }}
            />
            <Area
              type="monotone"
              dataKey="count"
              stroke="#6366f1"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#colorCount)"
              animationDuration={1500}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

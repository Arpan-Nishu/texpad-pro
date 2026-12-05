import React from 'react';
import { AreaChart, Area, ResponsiveContainer, Tooltip } from 'recharts';
import { WordCountHistory } from '../types';

interface WordSparklineProps {
  history: WordCountHistory;
}

export const WordSparkline: React.FC<WordSparklineProps> = ({ history }) => {
  // Sort and take last 30 entries
  const sorted = [...history]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-30);

  // If insufficient data points, generate a representative trend so the sparkline is always visually pleasing
  const chartData = sorted.length >= 2 ? sorted : [
    { date: 'Start', count: sorted[0]?.count ? Math.max(0, sorted[0].count - 150) : 0 },
    { date: 'Now', count: sorted[0]?.count || 0 },
  ];

  return (
    <div className="flex items-center gap-1.5" title="30-day word count velocity">
      <span className="text-[9px] text-slate-500 uppercase tracking-wider hidden xl:inline font-mono">
        30d
      </span>
      <div className="w-16 md:w-20 h-5">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 2, right: 1, left: 1, bottom: 2 }}>
            <defs>
              <linearGradient id="sparklineGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#818cf8" stopOpacity={0.6} />
                <stop offset="100%" stopColor="#818cf8" stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <Tooltip
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const data = payload[0].payload;
                  return (
                    <div className="bg-slate-900 border border-slate-700 px-1.5 py-0.5 rounded shadow-lg text-[9px] text-slate-200 font-mono">
                      {data.date}: <span className="font-bold text-indigo-400">{data.count} w</span>
                    </div>
                  );
                }
                return null;
              }}
              cursor={{ stroke: '#6366f1', strokeWidth: 1 }}
            />
            <Area
              type="monotone"
              dataKey="count"
              stroke="#818cf8"
              strokeWidth={1.5}
              fill="url(#sparklineGrad)"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

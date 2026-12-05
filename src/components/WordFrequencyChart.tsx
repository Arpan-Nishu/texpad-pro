import React from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

interface WordFrequencyChartProps {
  data: { name: string; value: number }[];
}

export const WordFrequencyChart: React.FC<WordFrequencyChartProps> = ({ data }) => {
  if (!data || data.length === 0) return null;

  return (
    <div className="w-48 h-10 flex items-center">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
          <XAxis dataKey="name" hide />
          <YAxis hide />
          <Tooltip
            content={({ active, payload }) => {
              if (active && payload && payload.length) {
                return (
                  <div className="bg-slate-900 border border-slate-700 px-2 py-1 rounded shadow-lg text-[10px]">
                    <span className="text-indigo-400 font-bold">{payload[0].payload.name}:</span>
                    <span className="text-slate-200 ml-1">{payload[0].value}</span>
                  </div>
                );
              }
              return null;
            }}
          />
          <Bar dataKey="value" radius={[2, 2, 0, 0]}>
            {data.map((entry, index) => (
              <Cell 
                key={`cell-${index}`} 
                fill={index === 0 ? '#6366f1' : index === 1 ? '#818cf8' : '#4f46e5'} 
                fillOpacity={0.8 - index * 0.1}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

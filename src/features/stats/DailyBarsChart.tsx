import React, { useState } from 'react';
import type { DayStatItem } from './statsUtils';
import { formatBs } from '../../utils/logic';

interface DailyBarsChartProps {
  days: DayStatItem[];
}

export const DailyBarsChart: React.FC<DailyBarsChartProps> = ({ days }) => {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  if (days.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-sm text-[#7A6A58]">
        No hay datos para mostrar en este periodo.
      </div>
    );
  }

  const maxVal = Math.max(
    10,
    ...days.map((d) => Math.max(d.incomeBs, d.expenseBs))
  );

  const chartHeight = 220;
  const barWidth = Math.max(16, Math.floor(480 / Math.max(1, days.length)));
  const groupWidth = barWidth * 2 + 12;
  const totalWidth = Math.max(600, days.length * groupWidth + 60);

  const activeDay = selectedIndex !== null ? days[selectedIndex] : days[days.length - 1];

  return (
    <div className="space-y-4">
      {/* Active summary card on hover / tap */}
      {activeDay && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FAF6F1] border border-[#E8DCCE] px-4 py-3 rounded-xl text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[#3E3228]">{activeDay.label}</span>
            <span className="text-[#7A6A58]">({activeDay.date})</span>
          </div>
          <div className="flex items-center gap-4 tabular-nums">
            <span className="text-[#8C6239] font-medium">
              Ingresos: <strong>{formatBs(activeDay.incomeBs)}</strong>
            </span>
            <span className="text-[#D97757] font-medium">
              Gastos: <strong>{formatBs(activeDay.expenseBs)}</strong>
            </span>
            <span className="text-[#3E3228] font-bold">
              Neto: {formatBs(activeDay.netBs)}
            </span>
          </div>
        </div>
      )}

      {/* SVG Bar Chart with Horizontal Scroll */}
      <div className="overflow-x-auto no-scrollbar pb-2">
        <svg
          viewBox={`0 0 ${totalWidth} ${chartHeight + 40}`}
          className="w-full min-w-[580px] h-[260px] select-none"
        >
          <defs>
            <linearGradient id="dulzaIncomeGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8C6239" />
              <stop offset="100%" stopColor="#C8A98A" />
            </linearGradient>
            <linearGradient id="dulzaExpenseGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#D97757" />
              <stop offset="100%" stopColor="#F0B6A3" />
            </linearGradient>
          </defs>

          {/* Background grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = 20 + chartHeight * (1 - ratio);
            const val = Math.round(maxVal * ratio);
            return (
              <g key={ratio}>
                <line
                  x1="40"
                  y1={y}
                  x2={totalWidth - 20}
                  y2={y}
                  stroke="#E8DCCE"
                  strokeDasharray="4 4"
                  strokeWidth="1"
                />
                <text
                  x="32"
                  y={y + 4}
                  fontSize="10"
                  fill="#7A6A58"
                  textAnchor="end"
                  className="tabular-nums"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {/* Bars */}
          {days.map((day, idx) => {
            const x = 60 + idx * groupWidth;
            const incomeH = (day.incomeBs / maxVal) * chartHeight;
            const expenseH = (day.expenseBs / maxVal) * chartHeight;
            const incomeY = chartHeight + 20 - incomeH;
            const expenseY = chartHeight + 20 - expenseH;
            const isSelected = selectedIndex === idx;

            return (
              <g
                key={day.date}
                className="cursor-pointer transition-opacity hover:opacity-85"
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={() => setSelectedIndex(idx)}
              >
                {/* Highlight background on selected */}
                {isSelected && (
                  <rect
                    x={x - 4}
                    y="15"
                    width={groupWidth}
                    height={chartHeight + 15}
                    rx="8"
                    fill="#FAF6F1"
                    stroke="#C8A98A"
                    strokeWidth="1"
                    opacity="0.8"
                  />
                )}

                {/* Income Bar */}
                <rect
                  x={x}
                  y={incomeY}
                  width={barWidth}
                  height={Math.max(2, incomeH)}
                  rx="6"
                  fill="url(#dulzaIncomeGrad)"
                  className="transition-all duration-300 origin-bottom"
                />

                {/* Expense Bar */}
                <rect
                  x={x + barWidth + 4}
                  y={expenseY}
                  width={barWidth}
                  height={Math.max(2, expenseH)}
                  rx="6"
                  fill="url(#dulzaExpenseGrad)"
                  className="transition-all duration-300 origin-bottom"
                />

                {/* X-axis label */}
                <text
                  x={x + barWidth + 2}
                  y={chartHeight + 35}
                  fontSize="10"
                  fill="#3E3228"
                  textAnchor="middle"
                  fontWeight={isSelected ? '600' : '400'}
                >
                  {day.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex items-center justify-center gap-6 text-xs text-[#7A6A58]">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-sm bg-[#8C6239]" />
          <span>Ingresos cobrados</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-sm bg-[#D97757]" />
          <span>Gastos registrados</span>
        </div>
      </div>
    </div>
  );
};

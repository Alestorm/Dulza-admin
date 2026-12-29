import React from 'react';
import { formatBs } from '../../utils/logic';

interface PaymentSplitDonutProps {
  cashBs: number;
  qrBs: number;
}

export const PaymentSplitDonut: React.FC<PaymentSplitDonutProps> = ({
  cashBs,
  qrBs,
}) => {
  const total = cashBs + qrBs;
  if (total <= 0) {
    return (
      <div className="h-48 flex items-center justify-center text-sm text-[#7A6A58]">
        Sin cobros registrados en este periodo.
      </div>
    );
  }

  const cashPercent = (cashBs / total) * 100;
  const qrPercent = (qrBs / total) * 100;

  const size = 180;
  const strokeWidth = 26;
  const center = size / 2;
  const radius = center - strokeWidth;
  const circ = 2 * Math.PI * radius;

  const cashLen = (cashPercent / 100) * circ;
  const qrLen = (qrPercent / 100) * circ;

  const cashOffset = 0;
  const qrOffset = -cashLen;

  return (
    <div className="flex flex-col sm:flex-row items-center justify-center gap-6 py-4">
      {/* Donut SVG */}
      <div className="relative w-[180px] h-[180px] shrink-0">
        <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full -rotate-90">
          {/* Background circle */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="#E8DCCE"
            strokeWidth={strokeWidth}
          />

          {/* Cash Arc */}
          {cashBs > 0 && (
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke="#6B8E6B"
              strokeWidth={strokeWidth}
              strokeDasharray={`${cashLen} ${circ}`}
              strokeDashoffset={cashOffset}
              className="transition-all duration-700 ease-out"
            />
          )}

          {/* QR Arc */}
          {qrBs > 0 && (
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke="#8C6239"
              strokeWidth={strokeWidth}
              strokeDasharray={`${qrLen} ${circ}`}
              strokeDashoffset={qrOffset}
              className="transition-all duration-700 ease-out"
            />
          )}
        </svg>

        {/* Center label */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[11px] font-medium text-[#7A6A58]">Total cobrado</span>
          <span className="font-display text-xl font-bold text-[#3E3228] tabular-nums">
            {formatBs(total)}
          </span>
        </div>
      </div>

      {/* Legend */}
      <div className="space-y-3 w-full sm:w-auto">
        <div className="flex items-center justify-between gap-6 p-3 rounded-xl bg-[#FAF6F1] border border-[#E8DCCE]">
          <div className="flex items-center gap-2.5">
            <span className="w-3.5 h-3.5 rounded-full bg-[#6B8E6B] shrink-0" />
            <span className="text-sm font-medium text-[#3E3228]">Efectivo</span>
          </div>
          <div className="text-right tabular-nums">
            <p className="text-sm font-bold text-[#3E3228]">{formatBs(cashBs)}</p>
            <p className="text-xs text-[#7A6A58]">{cashPercent.toFixed(1)}%</p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-6 p-3 rounded-xl bg-[#FAF6F1] border border-[#E8DCCE]">
          <div className="flex items-center gap-2.5">
            <span className="w-3.5 h-3.5 rounded-full bg-[#8C6239] shrink-0" />
            <span className="text-sm font-medium text-[#3E3228]">QR Simple</span>
          </div>
          <div className="text-right tabular-nums">
            <p className="text-sm font-bold text-[#3E3228]">{formatBs(qrBs)}</p>
            <p className="text-xs text-[#7A6A58]">{qrPercent.toFixed(1)}%</p>
          </div>
        </div>
      </div>
    </div>
  );
};

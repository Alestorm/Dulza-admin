import React from 'react';
import { formatBs } from '../../utils/logic';

interface TopProductsChartProps {
  products: {
    id: string;
    name: string;
    quantity: number;
    revenueBs: number;
  }[];
}

export const TopProductsChart: React.FC<TopProductsChartProps> = ({ products }) => {
  const top5 = products.slice(0, 5);
  const maxQty = Math.max(1, ...top5.map((p) => p.quantity));

  if (top5.length === 0 || top5.every((p) => p.quantity === 0)) {
    return (
      <div className="h-48 flex items-center justify-center text-sm text-[#7A6A58]">
        Aún no hay suficientes ventas para generar el ranking Top 5.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {top5.map((item, idx) => {
        const pct = Math.max(8, (item.quantity / maxQty) * 100);
        return (
          <div key={item.id} className="space-y-1">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-[#3E3228] truncate">
                <span className="font-mono text-xs text-[#8C6239] mr-2">#{idx + 1}</span>
                {item.name}
              </span>
              <span className="text-xs text-[#7A6A58] tabular-nums shrink-0">
                <strong className="text-[#3E3228]">{item.quantity} u.</strong> · {formatBs(item.revenueBs)}
              </span>
            </div>

            <div className="w-full h-3 rounded-full bg-[#FAF6F1] border border-[#E8DCCE] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#8C6239] to-[#C8A98A] transition-all duration-700 ease-out"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

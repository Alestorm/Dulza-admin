import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg';
  sheetOnMobile?: boolean;
  children: React.ReactNode;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'sm:max-w-sm',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
};

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  size = 'md',
  sheetOnMobile = true,
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-center bg-[#3A291C]/45 backdrop-blur-[2px] ${
        sheetOnMobile ? 'items-end sm:items-center sm:p-4' : 'items-center p-4'
      }`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full ${SIZE_CLASSES[size]} max-h-[92dvh] flex flex-col bg-[#FFFBF8] text-[#3A291C] border border-[#E5D2C4] shadow-xl ${
          sheetOnMobile ? 'rounded-t-2xl sm:rounded-2xl' : 'rounded-2xl'
        }`}
      >
        {sheetOnMobile && (
          <div className="sm:hidden pt-2.5 pb-1 flex justify-center">
            <div className="w-10 h-1 rounded-full bg-[#D6BFA9]" />
          </div>
        )}
        <div className="flex items-start justify-between gap-4 px-5 pt-3 sm:pt-5 pb-3 border-b border-[#EFE1D5]">
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-semibold leading-tight text-[#593D26] truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[#6E5847] mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="min-w-[40px] min-h-[40px] -mr-2 -mt-1 flex items-center justify-center rounded-lg text-[#6E5847] hover:bg-[#F9EBE1] hover:text-[#3A291C] transition-colors shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4 pb-safe">{children}</div>
      </div>
    </div>
  );
};

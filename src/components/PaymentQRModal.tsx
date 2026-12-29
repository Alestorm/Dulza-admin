import React, { useEffect, useState } from 'react';
import { QrCode, Upload, Trash2, ZoomIn, X } from 'lucide-react';
import { Modal } from './Modal';

interface QRModalProps {
  open: boolean;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

const STORAGE_KEY = 'dulza_payment_qr_image';

export const PaymentQRModal: React.FC<QRModalProps> = ({ open, onClose, onNotify }) => {
  const [qrImage, setQrImage] = useState<string | null>(null);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setQrImage(saved);
    }
  }, [open]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      localStorage.setItem(STORAGE_KEY, base64);
      setQrImage(base64);
      onNotify('QR de cobro guardado correctamente.');
    };
    reader.readAsDataURL(file);
  };

  const handleRemove = () => {
    localStorage.removeItem(STORAGE_KEY);
    setQrImage(null);
    setZoomed(false);
    onNotify('QR de cobro eliminado.');
  };

  return (
    <>
      <Modal open={open} onClose={() => { setZoomed(false); onClose(); }} title="QR de Cobro Simple" size="sm">
        <div className="space-y-4 text-center">
          {qrImage ? (
            <div className="space-y-3">
              <div
                onClick={() => setZoomed(true)}
                className="group relative mx-auto w-64 h-64 rounded-2xl border-2 border-[#D6BFA9] bg-white p-2 shadow-sm flex items-center justify-center overflow-hidden cursor-zoom-in"
                title="Haz clic para ampliar zoom"
              >
                <img
                  src={qrImage}
                  alt="QR de cobro"
                  className="max-h-full max-w-full object-contain transition-transform group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                  <ZoomIn className="w-8 h-8 drop-shadow" />
                </div>
              </div>
              <p className="text-xs text-[#8E7766]">Haz clic sobre la imagen para ampliar el QR</p>

              <div className="flex gap-2">
                <label className="flex-1 min-h-[44px] px-4 rounded-xl border border-[#D6BFA9] bg-[#FFFBF8] text-xs font-medium text-[#593D26] hover:bg-[#FDF5EE] flex items-center justify-center gap-1.5 cursor-pointer">
                  <Upload className="w-4 h-4" aria-hidden="true" />
                  <span>Cambiar imagen</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleRemove}
                  className="min-h-[44px] px-4 rounded-xl border border-[#9D2F2E]/40 text-xs font-medium text-[#9D2F2E] hover:bg-[#9D2F2E]/10 flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>Quitar</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4 py-4">
              <div className="w-16 h-16 mx-auto rounded-full bg-[#FDF5EE] border border-[#E5D2C4] flex items-center justify-center text-[#B8522A]">
                <QrCode className="w-8 h-8" aria-hidden="true" />
              </div>
              <p className="text-sm text-[#6E5847] leading-relaxed">
                Sube la imagen del QR de tu banco (desde galería, archivo o captura) para mostrarla al cobrar con QR Simple.
              </p>
              <label className="w-full min-h-[48px] px-4 rounded-xl bg-[#B8522A] text-white text-sm font-semibold hover:bg-[#9A411F] flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-sm">
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>Seleccionar imagen QR</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          )}
        </div>
      </Modal>

      {/* Fullscreen Zoom Lightbox Modal */}
      {zoomed && qrImage && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm cursor-zoom-out"
          onClick={() => setZoomed(false)}
        >
          <div className="relative max-w-2xl max-h-[90dvh] bg-white rounded-3xl p-4 shadow-2xl flex items-center justify-center overflow-hidden">
            <button
              type="button"
              onClick={() => setZoomed(false)}
              className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black"
              aria-label="Cerrar zoom"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={qrImage}
              alt="QR de cobro ampliado"
              className="max-h-[82dvh] max-w-full object-contain rounded-2xl"
            />
          </div>
        </div>
      )}
    </>
  );
};

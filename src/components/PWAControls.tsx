import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  Laptop,
  PlusSquare,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { Modal } from './Modal';

export const PWAInstallGuideModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { isInstallable, isIOS, isInIframe, install } = usePWAInstall();
  const [installing, setInstalling] = useState(false);

  const handleDirectInstall = async () => {
    setInstalling(true);
    try {
      const ok = await install();
      if (ok) onClose();
    } finally {
      setInstalling(false);
    }
  };

  const handleOpenDirect = () => {
    window.open(window.location.href, '_blank', 'noopener,noreferrer');
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Instalar Dulza Ops en tu dispositivo"
      subtitle="Acceso directo rápido y funcionamiento 100% sin internet"
      size="md"
    >
      <div className="space-y-4 text-sm text-[#3A291C]">
        {/* Beneficios */}
        <div className="p-3 rounded-xl bg-[#FDF5EE] border border-[#E5D2C4] grid grid-cols-3 gap-2 text-center text-xs">
          <div className="space-y-1">
            <span className="text-base block">⚡</span>
            <span className="font-semibold text-[#593D26] block">Sin internet</span>
            <span className="text-[10px] text-[#8E7766]">Funciona offline</span>
          </div>
          <div className="space-y-1">
            <span className="text-base block">📱</span>
            <span className="font-semibold text-[#593D26] block">Pantalla completa</span>
            <span className="text-[10px] text-[#8E7766]">Sin barra de navegador</span>
          </div>
          <div className="space-y-1">
            <span className="text-base block">🔒</span>
            <span className="font-semibold text-[#593D26] block">Tus datos seguros</span>
            <span className="text-[10px] text-[#8E7766]">En tu propio equipo</span>
          </div>
        </div>

        {/* Si el navegador tiene el prompt nativo listo */}
        {isInstallable && (
          <div className="p-3.5 rounded-xl bg-[#1E6E64]/10 border border-[#1E6E64]/30 space-y-2">
            <p className="text-xs font-semibold text-[#1E6E64]">
              ✓ Tu navegador está listo para instalar Dulza Ops automáticamente:
            </p>
            <button
              type="button"
              onClick={handleDirectInstall}
              disabled={installing}
              className="w-full min-h-[44px] rounded-xl bg-[#1E6E64] text-white font-semibold text-sm hover:bg-[#175850] transition-colors inline-flex items-center justify-center gap-2 shadow-xs"
            >
              <Download className="w-4 h-4" />
              <span>{installing ? 'Instalando...' : 'Instalar Dulza Ops ahora'}</span>
            </button>
          </div>
        )}

        {/* Si está en iframe de vista previa */}
        {isInIframe && (
          <div className="p-3 rounded-xl bg-[#FFFBF8] border border-[#D6BFA9] text-xs space-y-2">
            <p className="text-[#6E5847] leading-relaxed">
              <strong>Nota sobre este editor:</strong> Los navegadores bloquean la instalación dentro de marcos de vista previa (iframes). Para instalar la app en tu equipo o celular, ábrela en una pestaña independiente:
            </p>
            <button
              type="button"
              onClick={handleOpenDirect}
              className="min-h-[38px] px-3.5 rounded-lg border border-[#B8522A] bg-white text-[#B8522A] font-semibold text-xs hover:bg-[#FDF5EE] inline-flex items-center gap-1.5 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Abrir app en ventana completa</span>
            </button>
          </div>
        )}

        {/* Guía paso a paso por plataforma */}
        <div className="space-y-3 pt-1">
          <p className="text-xs font-bold text-[#593D26] uppercase tracking-wider">
            Instrucciones según tu dispositivo:
          </p>

          {/* iOS Safari */}
          <div className="p-3 rounded-xl bg-[#FFFBF8] border border-[#EFE1D5] space-y-2">
            <span className="text-xs font-semibold text-[#593D26] flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-[#B8522A]" />
              <span>iPhone o iPad (Safari)</span>
            </span>
            <ol className="text-xs text-[#6E5847] space-y-1.5 list-decimal list-inside leading-relaxed pl-1">
              <li>
                Toca el botón <strong>Compartir</strong> (<Share className="w-3.5 h-3.5 inline mx-0.5 text-[#B8522A]" />) en la barra inferior de Safari.
              </li>
              <li>
                Desliza hacia abajo y presiona <strong>&quot;Agregar a pantalla de inicio&quot;</strong> (<PlusSquare className="w-3.5 h-3.5 inline mx-0.5 text-[#B8522A]" />).
              </li>
              <li>Confirma pulsando <strong>&quot;Agregar&quot;</strong> en la esquina superior derecha.</li>
            </ol>
          </div>

          {/* Android Chrome */}
          <div className="p-3 rounded-xl bg-[#FFFBF8] border border-[#EFE1D5] space-y-2">
            <span className="text-xs font-semibold text-[#593D26] flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-[#1E6E64]" />
              <span>Android (Google Chrome / Edge)</span>
            </span>
            <ol className="text-xs text-[#6E5847] space-y-1.5 list-decimal list-inside leading-relaxed pl-1">
              <li>
                Toca el menú de <strong>tres puntos (⋮)</strong> en la esquina superior derecha del navegador.
              </li>
              <li>
                Elige <strong>&quot;Instalar app&quot;</strong> o <strong>&quot;Agregar a la pantalla principal&quot;</strong>.
              </li>
              <li>Acepta la confirmación y aparecerá el icono de Dulza Ops junto a tus apps.</li>
            </ol>
          </div>

          {/* Computadora / Laptop */}
          <div className="p-3 rounded-xl bg-[#FFFBF8] border border-[#EFE1D5] space-y-2">
            <span className="text-xs font-semibold text-[#593D26] flex items-center gap-1.5">
              <Laptop className="w-4 h-4 text-[#593D26]" />
              <span>Computadora (Chrome / Edge en Windows / Mac)</span>
            </span>
            <ol className="text-xs text-[#6E5847] space-y-1.5 list-decimal list-inside leading-relaxed pl-1">
              <li>
                Observa la barra de direcciones (donde escribes la URL). En el lado derecho verás un icono de <strong>computadora con flecha (⬇)</strong> o un <strong>círculo con suma (⊕)</strong>.
              </li>
              <li>Haz clic en él y presiona <strong>&quot;Instalar&quot;</strong>.</li>
            </ol>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] rounded-xl bg-[#593D26] text-white text-sm font-semibold hover:bg-[#3A291C] transition-colors"
        >
          Entendido
        </button>
      </div>
    </Modal>
  );
};

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return (
      <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E6E64] bg-[#1E6E64]/10 border border-[#1E6E64]/20 px-2.5 py-1 rounded-lg">
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>App instalada</span>
      </span>
    );
  }

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) setShowGuide(true);
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-[40px] px-3 sm:px-3.5 py-1.5 rounded-xl bg-[#B8522A] text-[#FFFBF8] text-xs font-semibold hover:bg-[#9A411F] transition-all shadow-xs shrink-0 active:scale-95"
        aria-label="Instalar Dulza Ops como PWA"
      >
        <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
        <span>Instalar app</span>
      </button>

      <PWAInstallGuideModal
        open={showGuide}
        onClose={() => setShowGuide(false)}
      />
    </>
  );
};

export const PWAInstallBanner: React.FC = () => {
  const { isInstalled } = usePWAInstall();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem('dulza_pwa_banner_dismissed') === 'true';
    } catch {
      return false;
    }
  });
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled || dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem('dulza_pwa_banner_dismissed', 'true');
    } catch {
      // ignore
    }
  };

  return (
    <>
      <aside
        aria-label="Instalación de aplicación"
        className="bg-[#FFFBF8] border-b border-[#E5D2C4] px-4 py-2 text-xs text-[#593D26] transition-all"
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#B8522A]/10 text-[#B8522A]">
              <Download className="w-3.5 h-3.5" />
            </span>
            <p className="text-xs">
              <strong>¿Usar Dulza Ops como app?</strong> Instálala en tu pantalla de inicio para abrirla rápido y trabajar 100% sin internet.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowGuide(true)}
              className="px-3 py-1 rounded-lg bg-[#B8522A] text-white font-semibold text-xs hover:bg-[#9A411F] transition-colors"
            >
              Cómo instalar
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Cerrar aviso"
              className="p-1 rounded-md text-[#8E7766] hover:text-[#593D26] hover:bg-[#FDF5EE]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      <PWAInstallGuideModal
        open={showGuide}
        onClose={() => setShowGuide(false)}
      />
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-16 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-lg bg-[#593D26] text-[#FFFBF8] px-3.5 py-2 text-xs font-medium shadow-md"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span className="whitespace-nowrap">Modo sin conexión · Datos guardados en este equipo</span>
    </div>
  );
};

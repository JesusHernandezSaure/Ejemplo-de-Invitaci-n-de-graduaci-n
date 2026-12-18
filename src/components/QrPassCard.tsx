import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { CheckCircle2, Download, Plus, Ticket, XCircle } from 'lucide-react';
import { EVENT_CONFIG, type GuestPassRecord } from '../types/graduation';

interface QrPassCardProps {
  pass: GuestPassRecord;
  onRegisterAnother: () => void;
}

export function QrPassCard({ pass, onRegisterAnother }: QrPassCardProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const downloadBusyRef = useRef(false);

  const checkInUrl = `${window.location.origin}/?checkin=${encodeURIComponent(pass.ticketId)}`;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(checkInUrl, {
      width: 480,
      margin: 2,
      color: {
        dark: '#0A0A0C',
        light: '#F7F4EC',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch((err) => {
        console.error('Error generating QR code:', err);
      });
    return () => {
      active = false;
    };
  }, [checkInUrl]);

  const handleDownloadPass = async () => {
    if (downloadBusyRef.current || !qrDataUrl) return;
    downloadBusyRef.current = true;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 1280;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Obsidian background
      ctx.fillStyle = '#0A0A0C';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Gold outer border
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 4;
      ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);

      // Subtle inner border
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(52, 52, canvas.width - 104, canvas.height - 104);

      // Header text
      ctx.fillStyle = '#D4AF37';
      ctx.font = '500 26px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(EVENT_CONFIG.generation.toUpperCase(), canvas.width / 2, 130);

      ctx.fillStyle = '#F7F4EC';
      ctx.font = '600 58px Georgia, serif';
      ctx.fillText(EVENT_CONFIG.title, canvas.width / 2, 200);

      ctx.fillStyle = '#A8A294';
      ctx.font = '400 26px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(EVENT_CONFIG.displayDate, canvas.width / 2, 255);
      ctx.fillText(EVENT_CONFIG.venueName, canvas.width / 2, 298);

      // QR card container
      const qrSize = 440;
      const qrX = (canvas.width - qrSize) / 2;
      const qrY = 365;
      ctx.fillStyle = '#F7F4EC';
      ctx.fillRect(qrX - 24, qrY - 24, qrSize + 48, qrSize + 48);

      const qrImg = new Image();
      qrImg.src = qrDataUrl;
      await new Promise<void>((resolve, reject) => {
        qrImg.onload = () => resolve();
        qrImg.onerror = () => reject(new Error('QR image load failed'));
      });
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

      // Guest details
      ctx.fillStyle = '#F5D06B';
      ctx.font = '500 32px monospace';
      ctx.fillText(pass.ticketCode, canvas.width / 2, 910);

      ctx.fillStyle = '#F7F4EC';
      ctx.font = '600 44px Georgia, serif';
      ctx.fillText(pass.displayName, canvas.width / 2, 985);

      ctx.fillStyle = '#A8A294';
      ctx.font = '400 28px "Plus Jakarta Sans", sans-serif';
      const pasesText = pass.guestsCount === 1 ? '1 asistente' : `${pass.guestsCount} asistentes`;
      ctx.fillText(`${pasesText} · ${pass.relationship}`, canvas.width / 2, 1040);

      ctx.fillStyle = '#D4AF37';
      ctx.font = '400 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Presenta este código QR en la entrada principal', canvas.width / 2, 1145);

      const link = document.createElement('a');
      link.download = `Pase-${pass.ticketCode}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } finally {
      downloadBusyRef.current = false;
    }
  };

  const statusMeta =
    pass.status === 'checked_in'
      ? {
          icon: CheckCircle2,
          label: 'Ingreso registrado en puerta',
          colorClass: 'text-emerald-300',
        }
      : pass.status === 'cancelled'
        ? {
            icon: XCircle,
            label: 'Pase cancelado',
            colorClass: 'text-rose-300',
          }
        : {
            icon: Ticket,
            label: 'Asistencia confirmada · Listo para acceso',
            colorClass: 'text-[#F5D06B]',
          };

  const StatusIcon = statusMeta.icon;

  return (
    <div className="bg-[#121216] border border-[#D4AF37]/35 rounded-2xl p-6 sm:p-8 max-w-xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-6 border-b border-white/10">
        <div>
          <p className="text-xs font-medium text-[#D4AF37] tracking-wide">
            Pase Digital de Acceso
          </p>
          <h3 className="font-display text-3xl font-semibold text-[#F7F4EC] mt-1">
            {pass.displayName}
          </h3>
        </div>
        <div className={`inline-flex items-center gap-2 text-sm font-medium ${statusMeta.colorClass}`}>
          <StatusIcon className="w-4 h-4 shrink-0" />
          <span>{statusMeta.label}</span>
        </div>
      </div>

      <div className="py-7 flex flex-col items-center text-center">
        <div className="bg-[#F7F4EC] p-4 rounded-xl border border-[#D4AF37]/50">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`Código QR de acceso para ${pass.displayName}`}
              className="w-52 h-52 sm:w-56 sm:h-56 block"
            />
          ) : (
            <div className="w-52 h-52 sm:w-56 sm:h-56 flex items-center justify-center text-[#0A0A0C] text-sm">
              Generando código QR...
            </div>
          )}
        </div>

        <p className="mt-5 font-mono tabular-nums text-lg font-medium text-[#F5D06B] tracking-wider">
          {pass.ticketCode}
        </p>

        <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-sm text-[#A8A294]">
          <span>
            {pass.guestsCount === 1
              ? '1 lugar reservado'
              : `${pass.guestsCount} lugares reservados`}
          </span>
          <span aria-hidden="true">·</span>
          <span>{pass.relationship}</span>
          <span aria-hidden="true">·</span>
          <span>{EVENT_CONFIG.venueName}</span>
        </div>
      </div>

      <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row gap-3">
        <button
          type="button"
          onClick={handleDownloadPass}
          disabled={!qrDataUrl}
          className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-semibold hover:bg-[#F5D06B] transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>Descargar Pase QR</span>
        </button>

        <button
          type="button"
          onClick={onRegisterAnother}
          className="min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-[#D4AF37]/30 text-[#F7F4EC] text-sm font-medium hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Registrar otro invitado</span>
        </button>
      </div>
    </div>
  );
}

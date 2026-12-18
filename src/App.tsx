import { useEffect, useState } from 'react';
import { Calendar, Clock, ExternalLink, MapPin, Shield } from 'lucide-react';
import HERO_IMG from './assets/images/hero_graduation_ceremony_1797605081728.jpg';
import PORTRAIT_IMG from './assets/images/ceremony_portrait_graduate_1797605080819.jpg';
import GALA_IMG from './assets/images/gala_graduates_celebration_1797605082846.jpg';
import VENUE_IMG from './assets/images/venue_gala_auditorium_1797605082697.jpg';
import { AdminPanel } from './components/AdminPanel';
import { CountdownTimer } from './components/CountdownTimer';
import { RsvpSection } from './components/RsvpSection';
import { EVENT_CONFIG } from './types/graduation';

function ResilientImage({
  src,
  alt,
  className,
  eager = false,
  fallbackTitle,
}: {
  src: string;
  alt: string;
  className: string;
  eager?: boolean;
  fallbackTitle: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`${className} bg-gradient-to-br from-[#17171C] via-[#121216] to-[#0A0A0C] flex items-center justify-center p-6 text-center border border-[#D4AF37]/20`}
      >
        <span className="font-display text-xl text-[#D4AF37]">{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={eager ? 'eager' : 'lazy'}
      decoding={eager ? 'sync' : 'async'}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export default function App() {
  const [view, setView] = useState<'invitation' | 'admin'>('invitation');
  const [checkInTicketId, setCheckInTicketId] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const checkin = params.get('checkin');
    const admin = params.get('admin');
    if (checkin) {
      setCheckInTicketId(checkin);
      setView('admin');
    } else if (admin === '1') {
      setView('admin');
    }
  }, []);

  const handleClearCheckInParam = () => {
    setCheckInTicketId(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('checkin');
    window.history.replaceState({}, '', url.toString());
  };

  const openAdmin = () => {
    setView('admin');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const openInvitation = () => {
    setView('invitation');
    const url = new URL(window.location.href);
    url.searchParams.delete('admin');
    url.searchParams.delete('checkin');
    window.history.replaceState({}, '', url.toString());
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  if (view === 'admin') {
    return (
      <AdminPanel
        initialCheckInTicketId={checkInTicketId}
        onClearCheckInParam={handleClearCheckInParam}
        onBackToInvitation={openInvitation}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-[#F7F4EC]">
      {/* Sticky Top Bar (3-zone contract, <=56px height) */}
      <header className="sticky top-0 z-40 h-14 bg-[#0A0A0C]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <a
            href="#inicio"
            className="font-display text-xl font-semibold tracking-tight text-[#F5D06B] whitespace-nowrap shrink-0"
          >
            Generación 2026
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#A8A294]">
            <a
              href="#programa"
              className="hover:text-[#F7F4EC] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Programa
            </a>
            <a
              href="#ubicacion"
              className="hover:text-[#F7F4EC] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Ubicación
            </a>
            <a
              href="#registro"
              className="hover:text-[#F7F4EC] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Registro
            </a>
            <button
              type="button"
              onClick={openAdmin}
              className="hover:text-[#F5D06B] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Administración
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <a
              href="#registro"
              className="min-h-[40px] inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#D4AF37] text-[#0A0A0C] text-xs font-semibold hover:bg-[#F5D06B] transition-colors whitespace-nowrap shrink-0"
            >
              Confirmar
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section
          id="inicio"
          className="relative min-h-[88svh] flex items-end pb-12 pt-20 sm:py-20 px-4 sm:px-6 overflow-hidden"
        >
          <div className="absolute inset-0">
            <ResilientImage
              src={HERO_IMG}
              alt="Graduados universitarios jóvenes con toga negra, birrete y estola dorada"
              eager
              fallbackTitle="Ceremonia de Graduación · Generación 2026"
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0C] via-[#0A0A0C]/75 to-[#0A0A0C]/45" />
          </div>

          <div className="relative z-10 max-w-6xl mx-auto w-full space-y-8">
            <div className="max-w-3xl space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#F5D06B] font-medium">
                <span>{EVENT_CONFIG.institution}</span>
                <span aria-hidden="true">·</span>
                <span>{EVENT_CONFIG.generation}</span>
              </div>

              <h1 className="font-display text-4xl sm:text-6xl lg:text-7xl font-semibold text-[#F7F4EC] leading-[1.05] text-balance">
                {EVENT_CONFIG.title}
              </h1>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm sm:text-base text-[#F7F4EC]/90">
                <span className="inline-flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#D4AF37]" />
                  <span>{EVENT_CONFIG.displayDate}</span>
                </span>
                <span aria-hidden="true" className="text-[#D4AF37]">
                  ·
                </span>
                <span className="inline-flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#D4AF37]" />
                  <span>{EVENT_CONFIG.displayTime}</span>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
              <div className="lg:col-span-7">
                <CountdownTimer targetDateIso={EVENT_CONFIG.targetDateIso} />
              </div>

              <div className="lg:col-span-5 flex flex-col sm:flex-row lg:justify-end gap-3">
                <a
                  href="#registro"
                  className="min-h-[48px] inline-flex items-center justify-center px-7 py-3.5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-semibold hover:bg-[#F5D06B] transition-colors whitespace-nowrap"
                >
                  Confirmar asistencia
                </a>
                <a
                  href="#ubicacion"
                  className="min-h-[48px] inline-flex items-center justify-center px-6 py-3.5 rounded-xl border border-[#D4AF37]/40 bg-[#0A0A0C]/60 text-[#F7F4EC] text-sm font-medium hover:bg-[#121216] transition-colors whitespace-nowrap"
                >
                  Ver ubicación
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Programa & Galería Editorial */}
        <section
          id="programa"
          className="py-16 sm:py-24 px-4 sm:px-6 border-t border-white/10"
        >
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 grid grid-cols-2 gap-4">
              <div className="overflow-hidden rounded-2xl border border-[#D4AF37]/20 bg-[#121216]">
                <ResilientImage
                  src={PORTRAIT_IMG}
                  alt="Joven universitaria graduada con toga negra, birrete con borla dorada y diploma"
                  fallbackTitle="Acto Académico"
                  className="w-full h-full aspect-[3/4] object-cover"
                />
              </div>
              <div className="overflow-hidden rounded-2xl border border-[#D4AF37]/20 bg-[#121216] mt-6 sm:mt-10">
                <ResilientImage
                  src={GALA_IMG}
                  alt="Jóvenes universitarios recién graduados celebrando en salón de gala negro y dorado"
                  fallbackTitle="Gala de Honor"
                  className="w-full h-full aspect-[3/4] object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col justify-center space-y-8">
              <div>
                <p className="text-sm font-medium text-[#D4AF37]">
                  Itinerario de la Velada
                </p>
                <h2 className="font-display text-4xl sm:text-5xl font-semibold text-[#F7F4EC] mt-2 text-balance">
                  Una noche para celebrar el esfuerzo compartido
                </h2>
              </div>

              <div className="divide-y divide-white/10 border-t border-b border-white/10">
                {EVENT_CONFIG.schedule.map((item) => (
                  <div
                    key={item.time}
                    className="py-4 sm:py-5 flex items-baseline gap-5 sm:gap-7"
                  >
                    <span className="font-mono tabular-nums text-base sm:text-lg font-medium text-[#F5D06B] shrink-0">
                      {item.time}
                    </span>
                    <div>
                      <h3 className="text-base sm:text-lg font-semibold text-[#F7F4EC]">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-sm text-[#A8A294] leading-relaxed">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Ubicación & Etiqueta */}
        <section
          id="ubicacion"
          className="py-16 sm:py-24 px-4 sm:px-6 border-t border-white/10 bg-[#121216]/60"
        >
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7 overflow-hidden rounded-2xl border border-[#D4AF37]/25 bg-[#0A0A0C]">
              <ResilientImage
                src={VENUE_IMG}
                alt="Auditorio y gran salón universitario iluminado en tonos negro y dorado"
                fallbackTitle={EVENT_CONFIG.venueName}
                className="w-full aspect-video object-cover"
              />
            </div>

            <div className="lg:col-span-5 space-y-6">
              <div>
                <p className="text-sm font-medium text-[#D4AF37]">
                  Sede del Evento
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F7F4EC] mt-2 text-balance">
                  {EVENT_CONFIG.venueName}
                </h2>
              </div>

              <div className="space-y-4 text-sm text-[#A8A294] leading-relaxed">
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-[#F7F4EC]">Dirección</p>
                    <p>{EVENT_CONFIG.venueAddress}</p>
                  </div>
                </div>

                <div className="pt-4 border-t border-white/10">
                  <p className="font-medium text-[#F7F4EC]">Código de Vestimenta</p>
                  <p className="mt-0.5">{EVENT_CONFIG.dressCode}</p>
                </div>

                <div className="pt-4 border-t border-white/10">
                  <p className="font-medium text-[#F7F4EC]">Estacionamiento y Acceso</p>
                  <p className="mt-0.5">
                    Acceso preferente por Puerta Norte con servicio de valet parking.
                    Ten listo tu código QR en el celular para agilizar tu ingreso.
                  </p>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap gap-3">
                <a
                  href={EVENT_CONFIG.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-semibold hover:bg-[#F5D06B] transition-colors whitespace-nowrap"
                >
                  <span>Abrir en Google Maps</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Registro de Invitados & QR */}
        <RsvpSection />
      </main>

      {/* Footer */}
      <footer className="border-t border-white/10 py-10 px-4 sm:px-6 bg-[#0A0A0C]">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm text-[#A8A294]">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <span className="font-display text-base font-semibold text-[#F5D06B]">
              Generación 2026
            </span>
            <span aria-hidden="true">·</span>
            <span>{EVENT_CONFIG.venueName}</span>
          </div>

          <button
            type="button"
            onClick={openAdmin}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-white/15 text-[#F7F4EC] hover:border-[#D4AF37]/50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Shield className="w-4 h-4 text-[#D4AF37]" />
            <span>Panel de Administración</span>
          </button>
        </div>
      </footer>
    </div>
  );
}

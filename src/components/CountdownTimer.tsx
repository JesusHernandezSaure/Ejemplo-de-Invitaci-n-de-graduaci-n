import { useEffect, useState } from 'react';

interface CountdownTimerProps {
  targetDateIso: string;
}

interface TimeRemaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
}

function calculateTimeRemaining(targetMs: number): TimeRemaining {
  const diff = targetMs - Date.now();
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds, expired: false };
}

export function CountdownTimer({ targetDateIso }: CountdownTimerProps) {
  const targetMs = new Date(targetDateIso).getTime();
  const [remaining, setRemaining] = useState<TimeRemaining>(() =>
    calculateTimeRemaining(targetMs),
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setRemaining(calculateTimeRemaining(targetMs));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [targetMs]);

  if (remaining.expired) {
    return (
      <div className="border border-[#D4AF37]/30 bg-[#121216]/90 rounded-2xl px-6 py-5 text-center">
        <p className="font-display text-2xl sm:text-3xl font-semibold text-[#F5D06B]">
          La Ceremonia ha Comenzado
        </p>
        <p className="mt-1 text-sm text-[#A8A294]">
          Presenta tu pase QR en la entrada principal para tu registro rápido.
        </p>
      </div>
    );
  }

  const units = [
    { label: 'Días', value: String(remaining.days).padStart(2, '0') },
    { label: 'Horas', value: String(remaining.hours).padStart(2, '0') },
    { label: 'Minutos', value: String(remaining.minutes).padStart(2, '0') },
    { label: 'Segundos', value: String(remaining.seconds).padStart(2, '0') },
  ];

  return (
    <div
      aria-label="Cuenta regresiva para la graduación"
      className="grid grid-cols-4 gap-2 sm:gap-4"
    >
      {units.map((unit) => (
        <div
          key={unit.label}
          className="bg-[#121216]/95 border border-[#D4AF37]/25 rounded-xl px-2 py-3.5 sm:px-5 sm:py-5 text-center"
        >
          <div className="font-mono tabular-nums text-2xl sm:text-4xl font-medium text-[#F5D06B] tracking-tight leading-none">
            {unit.value}
          </div>
          <div className="mt-2 text-xs sm:text-sm text-[#A8A294] font-medium">
            {unit.label}
          </div>
        </div>
      ))}
    </div>
  );
}

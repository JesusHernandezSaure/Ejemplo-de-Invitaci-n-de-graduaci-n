import { useEffect, useState } from 'react';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import {
  db,
  generateTicketPair,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  FIELD_LIMITS,
  RELATIONSHIP_OPTIONS,
  type GuestPassRecord,
  type RelationshipType,
} from '../types/graduation';
import { QrPassCard } from './QrPassCard';

const SAVED_PASS_KEY = 'grad26_saved_ticket_id';

export function RsvpSection() {
  const [savedPass, setSavedPass] = useState<GuestPassRecord | null>(null);
  const [loadingSaved, setLoadingSaved] = useState<boolean>(true);
  const [showForm, setShowForm] = useState<boolean>(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [guestsCount, setGuestsCount] = useState<number>(1);
  const [relationship, setRelationship] = useState<RelationshipType>('Familiar');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const existingId = window.localStorage.getItem(SAVED_PASS_KEY);
    if (!existingId) {
      setLoadingSaved(false);
      setShowForm(true);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'passes', existingId));
        if (!cancelled) {
          if (snap.exists()) {
            setSavedPass(snap.data() as GuestPassRecord);
            setShowForm(false);
          } else {
            window.localStorage.removeItem(SAVED_PASS_KEY);
            setShowForm(true);
          }
        }
      } catch (err) {
        console.error('Error loading saved pass:', err);
        if (!cancelled) {
          setShowForm(true);
        }
      } finally {
        if (!cancelled) setLoadingSaved(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanName = fullName.trim().slice(0, FIELD_LIMITS.fullNameMax);
    const cleanEmail = email.trim().slice(0, FIELD_LIMITS.emailMax);
    const cleanPhone = phone.trim().slice(0, FIELD_LIMITS.phoneMax);
    const cleanNotes = notes.trim().slice(0, FIELD_LIMITS.notesMax);

    if (cleanName.length < FIELD_LIMITS.fullNameMin) {
      setErrorMsg('Por favor ingresa tu nombre completo.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Por favor ingresa un correo electrónico válido.');
      return;
    }
    if (cleanPhone.length < 7) {
      setErrorMsg('Por favor ingresa un número telefónico o WhatsApp de contacto.');
      return;
    }

    setSubmitting(true);
    const { ticketId, ticketCode } = generateTicketPair();

    try {
      const batch = writeBatch(db);
      const guestRef = doc(db, 'guests', ticketId);
      const passRef = doc(db, 'passes', ticketId);
      const now = serverTimestamp();

      batch.set(guestRef, {
        ticketId,
        ticketCode,
        fullName: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        guestsCount,
        relationship,
        notes: cleanNotes,
        status: 'confirmed',
        checkedInAt: null,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(passRef, {
        ticketId,
        ticketCode,
        displayName: cleanName,
        guestsCount,
        relationship,
        status: 'confirmed',
        createdAt: now,
        updatedAt: now,
      });

      await batch.commit();

      window.localStorage.setItem(SAVED_PASS_KEY, ticketId);
      setSavedPass({
        ticketId,
        ticketCode,
        displayName: cleanName,
        guestsCount,
        relationship,
        status: 'confirmed',
        createdAt: null,
        updatedAt: null,
      });
      setShowForm(false);
      setFullName('');
      setEmail('');
      setPhone('');
      setGuestsCount(1);
      setNotes('');
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, `guests/${ticketId}`);
      } catch {
        setErrorMsg(
          'No fue posible registrar tu confirmación en este momento. Inténtalo nuevamente.',
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="registro"
      className="py-16 sm:py-24 px-4 sm:px-6 border-t border-white/10 bg-[#0A0A0C]"
    >
      <div className="max-w-6xl mx-auto">
        <div className="max-w-2xl mx-auto text-center mb-10 sm:mb-12">
          <p className="text-sm font-medium text-[#D4AF37]">
            Confirmación de Asistencia
          </p>
          <h2 className="font-display text-4xl sm:text-5xl font-semibold text-[#F7F4EC] mt-2 text-balance">
            Registro de Invitados y Pase QR
          </h2>
          <p className="mt-3 text-base text-[#A8A294] leading-relaxed">
            Registra tus datos para reservar tus lugares y generar al instante tu
            código QR personal para el acceso rápido en la entrada del evento.
          </p>
        </div>

        {loadingSaved ? (
          <div className="max-w-xl mx-auto bg-[#121216] border border-white/10 rounded-2xl p-8 text-center text-sm text-[#A8A294]">
            Verificando pase guardado...
          </div>
        ) : savedPass && !showForm ? (
          <QrPassCard
            pass={savedPass}
            onRegisterAnother={() => {
              setShowForm(true);
            }}
          />
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="max-w-xl mx-auto bg-[#121216] border border-[#D4AF37]/25 rounded-2xl p-6 sm:p-8 space-y-5"
          >
            {savedPass && (
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/10 text-sm">
                <span className="text-[#A8A294]">
                  Tienes un pase activo ({savedPass.ticketCode}).
                </span>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="text-[#F5D06B] font-medium hover:underline cursor-pointer whitespace-nowrap"
                >
                  Ver mi pase QR
                </button>
              </div>
            )}

            <div>
              <label
                htmlFor="rsvp-fullname"
                className="block text-sm font-medium text-[#F7F4EC] mb-2"
              >
                Nombre completo del invitado
              </label>
              <input
                id="rsvp-fullname"
                type="text"
                required
                maxLength={FIELD_LIMITS.fullNameMax}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ej. Sofía Mendoza Castillo"
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#0A0A0C] border border-white/15 text-[#F7F4EC] placeholder:text-[#A8A294]/50 text-sm focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="rsvp-email"
                  className="block text-sm font-medium text-[#F7F4EC] mb-2"
                >
                  Correo electrónico
                </label>
                <input
                  id="rsvp-email"
                  type="email"
                  required
                  maxLength={FIELD_LIMITS.emailMax}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="sofia@correo.com"
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#0A0A0C] border border-white/15 text-[#F7F4EC] placeholder:text-[#A8A294]/50 text-sm focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label
                  htmlFor="rsvp-phone"
                  className="block text-sm font-medium text-[#F7F4EC] mb-2"
                >
                  Teléfono / WhatsApp
                </label>
                <input
                  id="rsvp-phone"
                  type="tel"
                  required
                  maxLength={FIELD_LIMITS.phoneMax}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+52 55 1234 5678"
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#0A0A0C] border border-white/15 text-[#F7F4EC] placeholder:text-[#A8A294]/50 text-sm focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="block text-sm font-medium text-[#F7F4EC] mb-2">
                  Número de lugares
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {[1, 2, 3, 4].map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setGuestsCount(count)}
                      className={`min-h-[44px] rounded-xl text-sm font-mono tabular-nums font-medium border transition-colors cursor-pointer ${
                        guestsCount === count
                          ? 'bg-[#D4AF37] text-[#0A0A0C] border-[#D4AF37]'
                          : 'bg-[#0A0A0C] text-[#F7F4EC] border-white/15 hover:border-[#D4AF37]/50'
                      }`}
                    >
                      {count}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="rsvp-relationship"
                  className="block text-sm font-medium text-[#F7F4EC] mb-2"
                >
                  Vínculo con la generación
                </label>
                <select
                  id="rsvp-relationship"
                  value={relationship}
                  onChange={(e) => setRelationship(e.target.value as RelationshipType)}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0A0A0C] border border-white/15 text-[#F7F4EC] text-sm focus:outline-none focus:border-[#D4AF37]"
                >
                  {RELATIONSHIP_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="rsvp-notes"
                className="block text-sm font-medium text-[#F7F4EC] mb-2"
              >
                Mensaje o preferencias alimentarias (opcional)
              </label>
              <textarea
                id="rsvp-notes"
                rows={2}
                maxLength={FIELD_LIMITS.notesMax}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ej. Menú vegetariano, silla accesible o dedicatoria breve."
                className="w-full px-4 py-3 rounded-xl bg-[#0A0A0C] border border-white/15 text-[#F7F4EC] placeholder:text-[#A8A294]/50 text-sm focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200"
              >
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-semibold hover:bg-[#F5D06B] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Generando pase QR...' : 'Confirmar asistencia y generar QR'}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}

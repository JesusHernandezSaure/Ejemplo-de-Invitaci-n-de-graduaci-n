import { useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Download,
  ImageUp,
  LogOut,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type { GuestRecord, GuestStatus } from '../types/graduation';

interface AdminPanelProps {
  initialCheckInTicketId: string | null;
  onClearCheckInParam: () => void;
  onBackToInvitation: () => void;
}

type FilterTab = 'all' | 'confirmed' | 'checked_in' | 'cancelled';

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
}

function extractTicketFromQr(raw: string): string {
  const trimmed = raw.trim();
  try {
    const parsed = new URL(trimmed);
    const checkinParam = parsed.searchParams.get('checkin');
    if (checkinParam) return checkinParam.trim();
  } catch {
    // Raw ticket code or ID
  }
  return trimmed;
}

export function AdminPanel({
  initialCheckInTicketId,
  onClearCheckInParam,
  onBackToInvitation,
}: AdminPanelProps) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [guests, setGuests] = useState<GuestRecord[]>([]);
  const [loadingGuests, setLoadingGuests] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [activeCheckInId, setActiveCheckInId] = useState<string | null>(
    initialCheckInTicketId,
  );
  const [busyTicketId, setBusyTicketId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  // Camera QR Scanner state
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [manualQrCode, setManualQrCode] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setActiveCheckInId(initialCheckInTicketId);
  }, [initialCheckInTicketId]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthError(null);
      if (!currentUser) {
        setIsAuthorizedAdmin(false);
        setAuthReady(true);
        return;
      }

      const isBootstrapped =
        Boolean(currentUser.emailVerified && currentUser.email === ADMIN_BOOTSTRAP_EMAIL);
      setIsAuthorizedAdmin(isBootstrapped);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !user || !isAuthorizedAdmin) {
      setGuests([]);
      return;
    }

    setLoadingGuests(true);
    const guestsQuery = query(
      collection(db, 'guests'),
      orderBy('createdAt', 'desc'),
      limit(250),
    );

    const unsubscribe = onSnapshot(
      guestsQuery,
      (snapshot) => {
        const list: GuestRecord[] = snapshot.docs.map(
          (d) => d.data() as GuestRecord,
        );
        setGuests(list);
        setLoadingGuests(false);
      },
      (error) => {
        setLoadingGuests(false);
        handleFirestoreError(error, OperationType.LIST, 'guests');
      },
    );

    return unsubscribe;
  }, [authReady, user, isAuthorizedAdmin]);

  // Stop camera stream cleanly
  const stopScanner = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setScannerOpen(false);
    setScannerError(null);
    setManualQrCode('');
  };

  useEffect(() => {
    if (!scannerOpen) return;

    let cancelled = false;
    let rafId = 0;
    let lastScanTime = 0;
    const scanCanvas = document.createElement('canvas');
    const scanCtx = scanCanvas.getContext('2d', { willReadFrequently: true });

    (async () => {
      setScannerError(null);

      if (!window.isSecureContext) {
        setScannerError(
          'La cámara requiere conexión segura (HTTPS). Usa el botón de foto/imagen o ingresa el código manualmente.',
        );
        return;
      }

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setScannerError(
          'Este navegador no permite abrir la cámara en vivo aquí. Puedes tomar una foto del QR o escribir el código GRAD26-...',
        );
        return;
      }

      let stream: MediaStream | null = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      } catch {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        } catch (err) {
          const errName = err instanceof DOMException ? err.name : '';
          if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
            setScannerError(
              'Permiso de cámara bloqueado. Habilita el permiso en tu navegador, sube una foto del QR o escribe el código.',
            );
          } else {
            setScannerError(
              'No se pudo iniciar la cámara en este dispositivo/navegador. Puedes subir una foto del QR o escribir el código.',
            );
          }
          return;
        }
      }

      if (cancelled || !stream) {
        stream?.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true');
        videoRef.current.muted = true;
        try {
          await videoRef.current.play();
        } catch {
          // Some browsers autoplay once metadata arrives
        }
      }

      const DetectorCtor = (
        window as unknown as {
          BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike;
        }
      ).BarcodeDetector;
      const detector = DetectorCtor ? new DetectorCtor({ formats: ['qr_code'] }) : null;

      const tick = async (timestamp: number) => {
        if (cancelled) return;
        const video = videoRef.current;

        if (video && video.readyState >= 2 && timestamp - lastScanTime >= 140) {
          lastScanTime = timestamp;
          let decodedRaw: string | null = null;

          if (detector) {
            try {
              const codes = await detector.detect(video);
              if (codes.length > 0 && codes[0].rawValue) {
                decodedRaw = codes[0].rawValue;
              }
            } catch {
              // Fall back to jsQR below
            }
          }

          if (!decodedRaw && scanCtx && video.videoWidth > 0 && video.videoHeight > 0) {
            const maxDim = 640;
            const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
            const w = Math.max(1, Math.floor(video.videoWidth * scale));
            const h = Math.max(1, Math.floor(video.videoHeight * scale));
            if (scanCanvas.width !== w || scanCanvas.height !== h) {
              scanCanvas.width = w;
              scanCanvas.height = h;
            }
            scanCtx.drawImage(video, 0, 0, w, h);
            const imgData = scanCtx.getImageData(0, 0, w, h);
            const qrResult = jsQR(imgData.data, w, h, {
              inversionAttempts: 'attemptBoth',
            });
            if (qrResult?.data) {
              decodedRaw = qrResult.data;
            }
          }

          if (decodedRaw) {
            setActiveCheckInId(extractTicketFromQr(decodedRaw));
            stopScanner();
            return;
          }
        }

        rafId = window.requestAnimationFrame(tick);
      };

      rafId = window.requestAnimationFrame(tick);
    })();

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [scannerOpen]);

  const handleQrImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 1024;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.floor(img.width * scale));
        canvas.height = Math.max(1, Math.floor(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, canvas.width, canvas.height, {
          inversionAttempts: 'attemptBoth',
        });
        if (decoded?.data) {
          setActiveCheckInId(extractTicketFromQr(decoded.data));
          stopScanner();
        } else {
          setScannerError(
            'No se detectó un código QR válido en la imagen. Intenta acercar más el código o ingresarlo manualmente.',
          );
        }
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleManualQrSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = extractTicketFromQr(manualQrCode);
    if (!cleaned) return;
    setActiveCheckInId(cleaned);
    stopScanner();
  };

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setAuthError(
        error instanceof Error
          ? error.message
          : 'No fue posible iniciar sesión con Google.',
      );
    }
  };

  const handleUpdateStatus = async (
    guest: GuestRecord,
    nextStatus: GuestStatus,
  ) => {
    setBusyTicketId(guest.ticketId);
    setActionFeedback(null);
    try {
      const batch = writeBatch(db);
      const guestRef = doc(db, 'guests', guest.ticketId);
      const passRef = doc(db, 'passes', guest.ticketId);
      const now = serverTimestamp();

      batch.update(guestRef, {
        status: nextStatus,
        checkedInAt: nextStatus === 'checked_in' ? now : null,
        updatedAt: now,
      });
      batch.update(passRef, {
        status: nextStatus,
        updatedAt: now,
      });

      await batch.commit();

      if (nextStatus === 'checked_in') {
        setActionFeedback(`Acceso registrado para ${guest.fullName}.`);
      } else if (nextStatus === 'confirmed') {
        setActionFeedback(`Pase de ${guest.fullName} marcado como confirmado.`);
      } else {
        setActionFeedback(`Pase de ${guest.fullName} cancelado.`);
      }
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `guests/${guest.ticketId}`,
      );
    } finally {
      setBusyTicketId(null);
    }
  };

  const handleDeleteGuest = async (ticketId: string) => {
    setBusyTicketId(ticketId);
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'guests', ticketId));
      batch.delete(doc(db, 'passes', ticketId));
      await batch.commit();
      setConfirmDeleteId(null);
      if (activeCheckInId === ticketId) {
        setActiveCheckInId(null);
        onClearCheckInParam();
      }
      setActionFeedback('Registro eliminado de la lista.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `guests/${ticketId}`);
    } finally {
      setBusyTicketId(null);
    }
  };

  const stats = useMemo(() => {
    let confirmedRecords = 0;
    let totalSeats = 0;
    let checkedInSeats = 0;
    let checkedInRecords = 0;

    for (const g of guests) {
      if (g.status !== 'cancelled') {
        confirmedRecords += 1;
        totalSeats += g.guestsCount;
      }
      if (g.status === 'checked_in') {
        checkedInRecords += 1;
        checkedInSeats += g.guestsCount;
      }
    }

    return {
      totalRecords: guests.length,
      confirmedRecords,
      totalSeats,
      checkedInRecords,
      checkedInSeats,
      pendingSeats: Math.max(0, totalSeats - checkedInSeats),
    };
  }, [guests]);

  const filteredGuests = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return guests.filter((g) => {
      if (filterTab !== 'all' && g.status !== filterTab) return false;
      if (!q) return true;
      return (
        g.fullName.toLowerCase().includes(q) ||
        g.ticketCode.toLowerCase().includes(q) ||
        g.ticketId.toLowerCase().includes(q) ||
        g.email.toLowerCase().includes(q) ||
        g.phone.toLowerCase().includes(q)
      );
    });
  }, [guests, filterTab, searchTerm]);

  const scannedGuest = useMemo(() => {
    if (!activeCheckInId) return null;
    const needle = activeCheckInId.trim().toLowerCase();
    return (
      guests.find(
        (g) =>
          g.ticketId.toLowerCase() === needle ||
          g.ticketCode.toLowerCase() === needle,
      ) || null
    );
  }, [guests, activeCheckInId]);

  const handleExportCsv = () => {
    const headers = [
      'Codigo',
      'Nombre',
      'Correo',
      'Telefono',
      'Lugares',
      'Vinculo',
      'Estado',
      'Notas',
    ];
    const escapeCsv = (val: string | number) =>
      `"${String(val).replace(/"/g, '""')}"`;

    const rows = filteredGuests.map((g) =>
      [
        g.ticketCode,
        g.fullName,
        g.email,
        g.phone,
        g.guestsCount,
        g.relationship,
        g.status === 'checked_in'
          ? 'Ingresado'
          : g.status === 'cancelled'
            ? 'Cancelado'
            : 'Confirmado',
        g.notes,
      ]
        .map(escapeCsv)
        .join(','),
    );

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'invitados-graduacion-2026.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-[#F7F4EC] py-8 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-white/10">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onBackToInvitation}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-white/15 text-sm text-[#F7F4EC] hover:border-[#D4AF37]/50 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Volver a invitación</span>
            </button>
            <div>
              <p className="text-xs font-medium text-[#D4AF37]">
                Generación 2026 · Control de Acceso
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F7F4EC]">
                Panel de Administración
              </h1>
            </div>
          </div>

          {user && (
            <div className="flex items-center gap-3">
              <span className="hidden sm:inline text-xs text-[#A8A294]">
                {user.email}
              </span>
              <button
                type="button"
                onClick={() => void signOut(auth)}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-white/15 text-xs font-medium text-[#F7F4EC] hover:bg-white/5 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Cerrar sesión</span>
              </button>
            </div>
          )}
        </div>

        {!authReady ? (
          <div className="bg-[#121216] border border-white/10 rounded-2xl p-10 text-center text-sm text-[#A8A294]">
            Verificando sesión de administrador...
          </div>
        ) : !user ? (
          <div className="max-w-md mx-auto bg-[#121216] border border-[#D4AF37]/30 rounded-2xl p-8 text-center space-y-5">
            <div className="w-12 h-12 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center mx-auto text-[#F5D06B]">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-display text-3xl font-semibold text-[#F7F4EC]">
                Acceso de Organizador
              </h2>
              <p className="mt-2 text-sm text-[#A8A294] leading-relaxed">
                Inicia sesión con tu cuenta autorizada de Google para consultar la
                lista de invitados, escanear códigos QR y registrar entradas.
              </p>
            </div>
            {authError && (
              <p className="text-xs text-rose-300 bg-rose-950/40 border border-rose-500/30 rounded-lg px-3 py-2">
                {authError}
              </p>
            )}
            <button
              type="button"
              onClick={handleSignIn}
              className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-semibold hover:bg-[#F5D06B] transition-colors cursor-pointer"
            >
              Iniciar sesión con Google
            </button>
          </div>
        ) : !isAuthorizedAdmin ? (
          <div className="max-w-md mx-auto bg-[#121216] border border-rose-500/30 rounded-2xl p-8 text-center space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#F7F4EC]">
              Cuenta sin permisos de administración
            </h2>
            <p className="text-sm text-[#A8A294]">
              La cuenta <span className="text-[#F7F4EC]">{user.email}</span> no está
              registrada como organizadora del evento.
            </p>
            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-semibold cursor-pointer"
            >
              Cambiar de cuenta
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {activeCheckInId && (
              <div className="bg-[#17171C] border border-[#D4AF37] rounded-2xl p-5 sm:p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-[#D4AF37]">
                      Validación de Pase QR
                    </p>
                    {scannedGuest ? (
                      <div className="mt-2 space-y-1">
                        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F7F4EC]">
                          {scannedGuest.fullName}
                        </h2>
                        <p className="text-sm text-[#A8A294]">
                          <span className="font-mono text-[#F5D06B]">
                            {scannedGuest.ticketCode}
                          </span>{' '}
                          · {scannedGuest.guestsCount}{' '}
                          {scannedGuest.guestsCount === 1 ? 'lugar' : 'lugares'} ·{' '}
                          {scannedGuest.relationship}
                        </p>
                        {scannedGuest.notes && (
                          <p className="text-xs text-[#A8A294] pt-1">
                            Nota: {scannedGuest.notes}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="mt-2">
                        <h2 className="font-display text-2xl font-semibold text-rose-200">
                          Pase no encontrado
                        </h2>
                        <p className="text-xs font-mono text-[#A8A294] mt-1">
                          Código buscado: {activeCheckInId}
                        </p>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    aria-label="Cerrar validación"
                    onClick={() => {
                      setActiveCheckInId(null);
                      onClearCheckInParam();
                    }}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#A8A294] hover:text-[#F7F4EC] hover:bg-white/5 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {scannedGuest && (
                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    {scannedGuest.status === 'checked_in' ? (
                      <div className="inline-flex items-center gap-2 text-sm font-medium text-emerald-300">
                        <CheckCircle2 className="w-5 h-5" />
                        <span>Este invitado ya ingresó al evento</span>
                      </div>
                    ) : scannedGuest.status === 'cancelled' ? (
                      <div className="inline-flex items-center gap-2 text-sm font-medium text-rose-300">
                        <XCircle className="w-5 h-5" />
                        <span>Pase cancelado</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={busyTicketId === scannedGuest.ticketId}
                        onClick={() =>
                          void handleUpdateStatus(scannedGuest, 'checked_in')
                        }
                        className="min-h-[46px] inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-semibold hover:bg-[#F5D06B] transition-colors cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Confirmar Acceso en Puerta</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="bg-[#121216] border border-white/10 rounded-xl p-4 sm:p-5">
                <p className="text-xs text-[#A8A294]">Registros activos</p>
                <p className="mt-2 font-mono tabular-nums text-2xl sm:text-3xl font-medium text-[#F7F4EC]">
                  {stats.confirmedRecords}
                </p>
              </div>
              <div className="bg-[#121216] border border-white/10 rounded-xl p-4 sm:p-5">
                <p className="text-xs text-[#A8A294]">Lugares confirmados</p>
                <p className="mt-2 font-mono tabular-nums text-2xl sm:text-3xl font-medium text-[#F5D06B]">
                  {stats.totalSeats}
                </p>
              </div>
              <div className="bg-[#121216] border border-white/10 rounded-xl p-4 sm:p-5">
                <p className="text-xs text-[#A8A294]">Ingresados en puerta</p>
                <p className="mt-2 font-mono tabular-nums text-2xl sm:text-3xl font-medium text-emerald-300">
                  {stats.checkedInSeats}
                </p>
              </div>
              <div className="bg-[#121216] border border-white/10 rounded-xl p-4 sm:p-5">
                <p className="text-xs text-[#A8A294]">Lugares por llegar</p>
                <p className="mt-2 font-mono tabular-nums text-2xl sm:text-3xl font-medium text-[#F7F4EC]">
                  {stats.pendingSeats}
                </p>
              </div>
            </div>

            <div className="bg-[#121216] border border-white/10 rounded-2xl p-4 sm:p-6 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#A8A294] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Buscar por nombre, código GRAD26-..., correo o teléfono"
                    className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl bg-[#0A0A0C] border border-white/15 text-sm text-[#F7F4EC] placeholder:text-[#A8A294]/60 focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setScannerOpen(true)}
                    className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs font-semibold hover:bg-[#F5D06B] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Escanear QR</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    disabled={filteredGuests.length === 0}
                    className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-white/15 text-xs font-medium text-[#F7F4EC] hover:bg-white/5 transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" />
                    <span>Exportar CSV</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0A0A0C] rounded-xl w-fit border border-white/10">
                {(
                  [
                    { id: 'all', label: 'Todos' },
                    { id: 'confirmed', label: 'Confirmados' },
                    { id: 'checked_in', label: 'Ingresados' },
                    { id: 'cancelled', label: 'Cancelados' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterTab(tab.id)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      filterTab === tab.id
                        ? 'bg-[#D4AF37] text-[#0A0A0C]'
                        : 'text-[#A8A294] hover:text-[#F7F4EC]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {actionFeedback && (
                <p className="text-xs text-[#F5D06B]">{actionFeedback}</p>
              )}

              {loadingGuests ? (
                <div className="py-12 text-center text-sm text-[#A8A294]">
                  Cargando lista de invitados...
                </div>
              ) : filteredGuests.length === 0 ? (
                <div className="py-12 text-center text-sm text-[#A8A294]">
                  No hay invitados que coincidan con el filtro actual.
                </div>
              ) : (
                <>
                  {/* Mobile cards */}
                  <div className="md:hidden space-y-3">
                    {filteredGuests.map((guest) => (
                      <div
                        key={guest.ticketId}
                        className="bg-[#0A0A0C] border border-white/10 rounded-xl p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-medium text-[#F7F4EC]">
                              {guest.fullName}
                            </p>
                            <p className="text-xs font-mono text-[#D4AF37] mt-0.5">
                              {guest.ticketCode} · {guest.guestsCount}{' '}
                              {guest.guestsCount === 1 ? 'lugar' : 'lugares'}
                            </p>
                          </div>
                          <span
                            className={`text-xs font-medium ${
                              guest.status === 'checked_in'
                                ? 'text-emerald-300'
                                : guest.status === 'cancelled'
                                  ? 'text-rose-300'
                                  : 'text-[#F5D06B]'
                            }`}
                          >
                            {guest.status === 'checked_in'
                              ? 'Ingresado'
                              : guest.status === 'cancelled'
                                ? 'Cancelado'
                                : 'Confirmado'}
                          </span>
                        </div>

                        <div className="text-xs text-[#A8A294] space-y-0.5">
                          <p>
                            {guest.relationship} · {guest.phone}
                          </p>
                          <p className="truncate">{guest.email}</p>
                          {guest.notes && (
                            <p className="text-[#F7F4EC]/80 pt-1">
                              Nota: {guest.notes}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                          {guest.status !== 'checked_in' ? (
                            <button
                              type="button"
                              disabled={busyTicketId === guest.ticketId}
                              onClick={() =>
                                void handleUpdateStatus(guest, 'checked_in')
                              }
                              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#D4AF37] text-[#0A0A0C] text-xs font-semibold cursor-pointer"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>Registrar entrada</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busyTicketId === guest.ticketId}
                              onClick={() =>
                                void handleUpdateStatus(guest, 'confirmed')
                              }
                              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 text-xs text-[#F7F4EC] cursor-pointer"
                            >
                              <RotateCcw className="w-4 h-4" />
                              <span>Revertir</span>
                            </button>
                          )}

                          {guest.status !== 'cancelled' && (
                            <button
                              type="button"
                              disabled={busyTicketId === guest.ticketId}
                              onClick={() =>
                                void handleUpdateStatus(guest, 'cancelled')
                              }
                              className="min-h-[44px] px-3 py-2 rounded-lg border border-white/15 text-xs text-[#A8A294] cursor-pointer"
                            >
                              Cancelar
                            </button>
                          )}

                          {confirmDeleteId === guest.ticketId ? (
                            <button
                              type="button"
                              disabled={busyTicketId === guest.ticketId}
                              onClick={() => void handleDeleteGuest(guest.ticketId)}
                              className="min-h-[44px] px-3 py-2 rounded-lg bg-rose-600 text-white text-xs font-medium cursor-pointer"
                            >
                              Confirmar borrado
                            </button>
                          ) : (
                            <button
                              type="button"
                              aria-label={`Eliminar registro de ${guest.fullName}`}
                              onClick={() => setConfirmDeleteId(guest.ticketId)}
                              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-white/15 text-[#A8A294] hover:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-white/10 text-xs text-[#A8A294]">
                          <th className="py-3 pr-4 font-medium">Código</th>
                          <th className="py-3 pr-4 font-medium">Invitado</th>
                          <th className="py-3 pr-4 font-medium">Contacto</th>
                          <th className="py-3 pr-4 font-medium text-right">
                            Lugares
                          </th>
                          <th className="py-3 pr-4 font-medium">Estado</th>
                          <th className="py-3 text-right font-medium">
                            Acciones
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10 text-sm">
                        {filteredGuests.map((guest) => (
                          <tr key={guest.ticketId} className="hover:bg-white/[0.02]">
                            <td className="py-3.5 pr-4 font-mono tabular-nums text-xs text-[#F5D06B] whitespace-nowrap">
                              {guest.ticketCode}
                            </td>
                            <td className="py-3.5 pr-4">
                              <div className="font-medium text-[#F7F4EC]">
                                {guest.fullName}
                              </div>
                              <div className="text-xs text-[#A8A294]">
                                {guest.relationship}
                                {guest.notes ? ` · ${guest.notes}` : ''}
                              </div>
                            </td>
                            <td className="py-3.5 pr-4 text-xs text-[#A8A294]">
                              <div>{guest.email}</div>
                              <div className="font-mono tabular-nums">
                                {guest.phone}
                              </div>
                            </td>
                            <td className="py-3.5 pr-4 text-right font-mono tabular-nums text-[#F7F4EC]">
                              {guest.guestsCount}
                            </td>
                            <td className="py-3.5 pr-4 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                                  guest.status === 'checked_in'
                                    ? 'text-emerald-300'
                                    : guest.status === 'cancelled'
                                      ? 'text-rose-300'
                                      : 'text-[#F5D06B]'
                                }`}
                              >
                                {guest.status === 'checked_in' ? (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Ingresado</span>
                                  </>
                                ) : guest.status === 'cancelled' ? (
                                  <>
                                    <XCircle className="w-3.5 h-3.5" />
                                    <span>Cancelado</span>
                                  </>
                                ) : (
                                  <span>Confirmado</span>
                                )}
                              </span>
                            </td>
                            <td className="py-3.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                {guest.status !== 'checked_in' ? (
                                  <button
                                    type="button"
                                    disabled={busyTicketId === guest.ticketId}
                                    onClick={() =>
                                      void handleUpdateStatus(guest, 'checked_in')
                                    }
                                    className="px-3 py-1.5 rounded-lg bg-[#D4AF37] text-[#0A0A0C] text-xs font-semibold hover:bg-[#F5D06B] transition-colors cursor-pointer"
                                  >
                                    Registrar entrada
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={busyTicketId === guest.ticketId}
                                    onClick={() =>
                                      void handleUpdateStatus(guest, 'confirmed')
                                    }
                                    className="px-3 py-1.5 rounded-lg border border-white/15 text-xs text-[#F7F4EC] hover:bg-white/5 transition-colors cursor-pointer"
                                  >
                                    Revertir
                                  </button>
                                )}

                                {guest.status !== 'cancelled' && (
                                  <button
                                    type="button"
                                    disabled={busyTicketId === guest.ticketId}
                                    onClick={() =>
                                      void handleUpdateStatus(guest, 'cancelled')
                                    }
                                    className="px-2.5 py-1.5 rounded-lg border border-white/15 text-xs text-[#A8A294] hover:text-[#F7F4EC] cursor-pointer"
                                  >
                                    Cancelar
                                  </button>
                                )}

                                {confirmDeleteId === guest.ticketId ? (
                                  <button
                                    type="button"
                                    disabled={busyTicketId === guest.ticketId}
                                    onClick={() =>
                                      void handleDeleteGuest(guest.ticketId)
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium cursor-pointer"
                                  >
                                    Confirmar
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={`Eliminar ${guest.fullName}`}
                                    onClick={() =>
                                      setConfirmDeleteId(guest.ticketId)
                                    }
                                    className="p-2 rounded-lg text-[#A8A294] hover:text-rose-300 cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {scannerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Escáner de código QR"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-[#121216] border border-[#D4AF37]/40 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-semibold text-[#F7F4EC]">
                Escanear Pase QR
              </h3>
              <button
                type="button"
                aria-label="Cerrar escáner"
                onClick={stopScanner}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#A8A294] hover:text-[#F7F4EC] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {scannerError ? (
              <div className="rounded-xl bg-[#0A0A0C] border border-white/15 p-4 text-sm text-[#A8A294] leading-relaxed">
                {scannerError}
              </div>
            ) : (
              <div className="relative overflow-hidden rounded-xl bg-black aspect-square border border-[#D4AF37]/30">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                <div className="pointer-events-none absolute inset-8 border-2 border-[#D4AF37]/70 rounded-2xl" />
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleQrImageUpload}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/35 text-sm font-medium text-[#F5D06B] hover:bg-[#D4AF37]/10 transition-colors cursor-pointer"
            >
              <ImageUp className="w-4 h-4" />
              <span>Tomar foto o subir imagen QR</span>
            </button>

            <form onSubmit={handleManualQrSubmit} className="flex gap-2">
              <input
                type="text"
                value={manualQrCode}
                onChange={(e) => setManualQrCode(e.target.value)}
                placeholder="Código manual (ej. GRAD26-AB12CD)"
                className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0A0A0C] border border-white/15 text-xs text-[#F7F4EC] placeholder:text-[#A8A294]/60 focus:outline-none focus:border-[#D4AF37]"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs font-semibold hover:bg-[#F5D06B] transition-colors cursor-pointer whitespace-nowrap"
              >
                Buscar
              </button>
            </form>

            <button
              type="button"
              onClick={stopScanner}
              className="w-full min-h-[44px] rounded-xl border border-white/15 text-sm text-[#F7F4EC] hover:bg-white/5 cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

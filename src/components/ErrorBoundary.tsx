import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Ocurrió un error inesperado.',
    };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0A0A0C] text-[#F7F4EC] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#121216] border border-[#D4AF37]/30 rounded-2xl p-8 text-center space-y-4">
            <p className="text-xs tracking-widest text-[#D4AF37] font-mono">
              Aviso del sistema
            </p>
            <h2 className="font-display text-3xl font-semibold text-[#F7F4EC]">
              No se pudo completar la operación
            </h2>
            <p className="text-sm text-[#A8A294] leading-relaxed">
              Verifica tu conexión o permisos de acceso e intenta recargar la página.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-2 inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-lg bg-[#D4AF37] text-[#0A0A0C] text-sm font-semibold hover:bg-[#F5D06B] transition-colors cursor-pointer"
            >
              Recargar invitación
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

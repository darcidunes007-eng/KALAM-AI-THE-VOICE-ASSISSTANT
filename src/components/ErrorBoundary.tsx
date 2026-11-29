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
      message: error?.message || 'An unexpected application error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#08090D] text-[#F7F3EA] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#171821] border border-[#D4AF70]/25 rounded-2xl p-8 text-center space-y-4">
            <p className="text-xs tracking-[0.2em] uppercase text-[#D4AF70]">KALAM AI Recovery</p>
            <h1 className="text-2xl font-display font-semibold text-[#F7F3EA]">
              Something interrupted your session
            </h1>
            <p className="text-sm text-[#AAA6A0] leading-relaxed">
              We safely paused this view to protect your session data. Reload to continue.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 rounded-lg bg-[#D4AF70] text-[#08090D] text-sm font-semibold hover:bg-[#F5D78E] transition-colors"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

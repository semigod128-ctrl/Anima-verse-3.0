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
    return { hasError: true, message: error?.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#090B12] text-white p-6">
          <div className="max-w-lg w-full rounded-2xl bg-[#111522] border border-white/10 p-6">
            <h2 className="text-xl font-display font-bold">Something went wrong</h2>
            <p className="mt-2 text-sm text-[#9CA3AF] leading-relaxed">
              We hit an unexpected issue while syncing your session. Reload the app to continue watching.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-sm font-medium text-white transition-colors"
            >
              Reload Nexoma
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

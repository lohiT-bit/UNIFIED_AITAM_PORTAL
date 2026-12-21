import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Portal ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      let readable = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) readable = parsed.error;
      } catch {
        // plain string message
      }
      return (
        <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E2E6EC] rounded-lg p-8">
            <p className="text-xs font-medium uppercase tracking-widest text-[#C27803] mb-2">
              Portal Notice
            </p>
            <h1 className="font-serif text-2xl font-semibold text-[#0B1F3A] mb-3">
              Unable to complete this view
            </h1>
            <p className="text-sm text-[#475569] leading-relaxed mb-6">{readable}</p>
            <button
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-4 py-2 text-sm font-medium bg-[#0B1F3A] text-white rounded-md hover:bg-[#132E54] transition-colors cursor-pointer"
            >
              Return to Portal
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application boundary caught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      let friendly = 'Something interrupted your beauty workspace. Refresh to reconnect safely.';
      if (this.state.message.includes('Missing or insufficient permissions')) {
        friendly =
          'Access was restricted by workspace security rules. Please verify you are signed in with your account.';
      }
      return (
        <div className="min-h-screen bg-[#FDF9F6] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#FFFEFD] border border-[#E8DCD6] rounded-xl p-8 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#2C2225]">
              Unable to load workspace
            </h2>
            <p className="text-sm text-[#6B585E] leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 text-sm font-medium text-white bg-[#7C3A4E] rounded-lg hover:bg-[#642C3D] transition-colors cursor-pointer"
            >
              Reload Poise and Dew
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

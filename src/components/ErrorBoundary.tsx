import { Component, ReactNode } from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error) {
    console.error('Uncaught error:', error);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      const errorMessage = this.state.error?.message || 'An unexpected error occurred.';

      return (
        <div className="min-h-screen flex items-center justify-center bg-white dark:bg-black p-4">
          <div className="max-w-md w-full bg-white dark:bg-neutral-950 rounded-3xl shadow-2xl border border-black/10 dark:border-white/10 p-8 text-center">
            <div className="w-14 h-14 bg-red-500/10 rounded-2xl flex items-center justify-center text-red-500 mx-auto mb-6">
              <AlertCircle size={28} />
            </div>
            <h2 className="text-xl font-black text-black dark:text-white mb-2 uppercase tracking-tight">
              Something went wrong
            </h2>
            <p className="text-black/50 dark:text-white/50 mb-7 text-sm leading-relaxed break-words">
              {errorMessage}
            </p>
            <button
              onClick={this.handleReset}
              className="w-full flex items-center justify-center gap-2 py-3.5 bg-black dark:bg-white text-white dark:text-black rounded-2xl font-bold text-xs uppercase tracking-wider transition-all hover:opacity-90"
            >
              <RotateCcw size={16} />
              Reload application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

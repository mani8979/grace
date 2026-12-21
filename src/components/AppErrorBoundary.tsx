import React from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { attemptSafeChunkReload, isChunkLoadError } from '../utils/chunkRecovery';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
  compact?: boolean;
  resetKey?: string;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  isChunkError: boolean;
  errorMessage: string;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      isChunkError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      isChunkError: isChunkLoadError(error),
      errorMessage: error?.message || 'Unexpected display error.',
    };
  }

  componentDidUpdate(prevProps: AppErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, isChunkError: false, errorMessage: '' });
    }
  }

  componentDidCatch(error: Error): void {
    // Ensure document scroll is never left locked after a crashed modal/intro
    if (typeof document !== 'undefined') {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    }
    if (isChunkLoadError(error)) {
      attemptSafeChunkReload();
    }
  }

  private handleReload = () => {
    if (typeof document !== 'undefined') {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    }
    window.location.reload();
  };

  private handleGoHome = () => {
    if (typeof document !== 'undefined') {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    }
    this.setState({ hasError: false, isChunkError: false, errorMessage: '' });
    window.location.assign('/');
  };

  private handleRetryInline = () => {
    this.setState({ hasError: false, isChunkError: false, errorMessage: '' });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (this.props.compact) {
      return (
        <div className="h-full w-full min-h-[320px] flex items-center justify-center bg-[#081726] px-4 py-8 text-center text-white">
          <div className="max-w-sm w-full rounded-xl border border-[#20B7D5]/30 bg-slate-900/95 p-5 shadow-xl space-y-3">
            <AlertTriangle className="mx-auto w-6 h-6 text-amber-400" />
            <h3 className="font-heading text-base font-bold text-white">
              {this.props.fallbackTitle || 'Map View Temporarily Interrupted'}
            </h3>
            <p className="text-xs leading-relaxed text-slate-300">
              {this.state.isChunkError
                ? 'A newer update is ready or the map module timed out while loading.'
                : 'A temporary WebGL or graphics interruption occurred while switching views.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={this.state.isChunkError ? this.handleReload : this.handleRetryInline}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1264A0] hover:bg-[#164B78] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{this.state.isChunkError ? 'Reload Page' : 'Retry Map View'}</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-[65vh] w-full flex items-center justify-center bg-[#F7F9FB] px-4 py-16 text-[#1C2733]">
        <div className="max-w-md w-full rounded-2xl border border-[#DCE6F2] bg-white p-7 sm:p-8 text-center shadow-lg space-y-5">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF4FD] text-[#1264A0]">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
              Grace SRK Builders &amp; Developers
            </p>
            <h2 className="font-heading text-2xl font-bold text-[#173B70]">
              {this.props.fallbackTitle ||
                (this.state.isChunkError
                  ? 'A Newer Website Update Is Ready'
                  : 'Unable to Display This Section')}
            </h2>
            <p className="text-[13.5px] leading-relaxed text-[#55565A]">
              {this.state.isChunkError
                ? 'A newer version of the site was just published. Reload to load the latest view cleanly.'
                : 'A temporary rendering issue interrupted this view. Reloading normally resolves it immediately.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 rounded-xl bg-[#12345A] hover:bg-[#164B78] px-5 py-2.5 text-[13px] font-semibold text-white cursor-pointer transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Reload Page</span>
            </button>
            <button
              type="button"
              onClick={this.handleGoHome}
              className="inline-flex items-center gap-2 rounded-xl border border-[#DCE6F2] bg-white hover:border-[#1264A0] px-5 py-2.5 text-[13px] font-semibold text-[#12345A] cursor-pointer transition-colors"
            >
              <Home className="w-4 h-4" />
              <span>Go to Home</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}

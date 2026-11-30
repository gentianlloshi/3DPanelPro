/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
  fallbackDescription?: string;
  resetKey?: string | number;
  onReset?: () => void;
  onBackToHome?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: null };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const msg = error instanceof Error ? error.message : String(error ?? 'Gabim i panjohur');
    return {
      hasError: true,
      errorMessage: msg.slice(0, 260),
    };
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: null });
    }
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: null });
    this.props.onReset?.();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="w-full h-full min-h-[240px] flex flex-col items-center justify-center gap-3 bg-zinc-950/95 border border-zinc-800 rounded-xl p-6 text-center select-none"
      >
        <div className="p-2.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400">
          <AlertTriangle className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-1 max-w-md">
          <h2 className="text-sm font-semibold text-zinc-100">
            {this.props.fallbackTitle ?? 'Ndodhi një gabim i papritur në pamje'}
          </h2>
          <p className="text-xs text-zinc-400 leading-relaxed">
            {this.props.fallbackDescription ??
              'Komponenti u izolua automatikisht për të mbrojtur të dhënat e projektit tuaj.'}
          </p>
          {this.state.errorMessage && (
            <p className="mt-1.5 px-2.5 py-1 rounded bg-zinc-900 border border-zinc-800 font-mono text-[11px] text-zinc-400 break-words">
              {this.state.errorMessage}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={this.handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Provo përsëri</span>
          </button>
          {this.props.onBackToHome && (
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: null });
                this.props.onBackToHome?.();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 transition-colors cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Kthehu në Home</span>
            </button>
          )}
        </div>
      </div>
    );
  }
}

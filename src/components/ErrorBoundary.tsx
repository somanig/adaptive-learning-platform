import React from 'react';
import { RefreshCw, AlertCircle } from 'lucide-react';
import { SurfaceCard, WorkspaceButton } from './ui/DesignSystem';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred while rendering this view.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application boundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FFFCF6] flex items-center justify-center p-6">
          <SurfaceCard tone="white" padding="lg" className="max-w-lg w-full">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFEFED] text-[#992C22] mb-4">
              <AlertCircle className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-[#992C22]">Workspace notice</p>
            <h1 className="mt-1 text-xl font-bold text-[#182230]">
              Something interrupted this view
            </h1>
            <p className="mt-2.5 text-sm text-[#4B5B70] leading-relaxed break-words">
              {this.state.message}
            </p>
            <p className="mt-2 text-xs text-[#64748B]">
              Your saved learning activity is safe. You can return to the workspace below.
            </p>
            <div className="mt-6">
              <WorkspaceButton
                variant="primary"
                onClick={() => this.setState({ hasError: false, message: '' })}
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Return to workspace</span>
              </WorkspaceButton>
            </div>
          </SurfaceCard>
        </div>
      );
    }
    return this.props.children;
  }
}

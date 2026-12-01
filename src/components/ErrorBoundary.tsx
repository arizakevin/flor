import React, { Component, ErrorInfo, ReactNode } from "react";
import { useRouteError, isRouteErrorResponse } from "react-router-dom";
import { debugError } from "@/lib/debugLog";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Local console only: nothing is sent anywhere.
    debugError("ErrorBoundary caught an error:", error);
    console.error("ErrorBoundary caught an error:", error, errorInfo.componentStack);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, error: undefined });
  };

  private handleGoHome = () => {
    window.location.href = "/";
  };

  public render() {
    if (this.state.hasError) {
      return (
        this.props.fallback || (
          <div className="min-h-screen bg-background flex items-center justify-center p-4">
            <div className="text-center p-8 max-w-md w-full">
              <div className="mb-6">
                <div className="text-6xl mb-4">😔</div>
                <h2 className="text-2xl font-bold text-destructive mb-4">
                  Oops! Something went wrong
                </h2>
                <p className="text-muted-foreground mb-6">
                  We're sorry, but something unexpected happened. You can try
                  again or go back to the start.
                </p>

              </div>

              <div className="space-y-3">
                <button
                  onClick={this.handleRetry}
                  className="w-full bg-primary text-primary-foreground px-4 py-2 rounded-md hover:bg-primary/90 transition-colors"
                >
                  Try Again
                </button>

                <button
                  onClick={this.handleGoHome}
                  className="w-full bg-secondary text-secondary-foreground px-4 py-2 rounded-md hover:bg-secondary/90 transition-colors"
                >
                  Go Home
                </button>
              </div>
            </div>
          </div>
        )
      );
    }

    return this.props.children;
  }
}

export function RouteErrorFallback() {
  const error = useRouteError();

  let title = "Oops! Something went wrong";
  let message =
    "We're sorry, but something unexpected happened. You can try again or go back to the start.";

  if (isRouteErrorResponse(error)) {
    if (error.status === 404) {
      title = "Page not found";
      message = "The page you're looking for doesn't exist or has been moved.";
    } else {
      title = `Error ${error.status}`;
      message = error.statusText || message;
    }
  }

  const detail =
    error instanceof Error ? error.message : typeof error === "string" ? error : null;

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="text-center p-8 max-w-md w-full">
        <div className="mb-6">
          <div className="text-6xl mb-4">😔</div>
          <h2 className="text-2xl font-bold text-destructive mb-4">{title}</h2>
          <p className="text-muted-foreground mb-6">{message}</p>
          {detail && (
            <details className="text-left mb-4 p-3 bg-muted/50 rounded-md text-sm text-muted-foreground">
              <summary className="cursor-pointer font-medium">Technical details</summary>
              <pre className="mt-2 whitespace-pre-wrap break-words">{detail}</pre>
            </details>
          )}
        </div>
        <div className="space-y-3">
          <button
            onClick={() => window.location.reload()}
            className="w-full bg-primary text-primary-foreground px-4 py-2 rounded-md hover:bg-primary/90 transition-colors"
          >
            Try Again
          </button>
          <button
            onClick={() => (window.location.href = "/")}
            className="w-full bg-secondary text-secondary-foreground px-4 py-2 rounded-md hover:bg-secondary/90 transition-colors"
          >
            Go Home
          </button>
        </div>
      </div>
    </div>
  );
}

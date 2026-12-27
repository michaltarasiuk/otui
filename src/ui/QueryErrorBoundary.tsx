import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { Component, createContext, use } from "react";

const RetryContext = createContext(() => {});

interface ErrorBoundaryProps {
  fallback: React.ReactNode;
  onRetry: () => void;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  retry() {
    this.props.onRetry();
    this.setState({ hasError: false });
  }

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }
    return <RetryContext value={() => this.retry()}>{this.props.fallback}</RetryContext>;
  }
}

interface QueryErrorBoundaryProps {
  fallback: React.ReactNode;
  children: React.ReactNode;
}

export function QueryErrorBoundary({ fallback, children }: QueryErrorBoundaryProps) {
  const { reset } = useQueryErrorResetBoundary();

  return (
    <ErrorBoundary fallback={fallback} onRetry={() => reset()}>
      {children}
    </ErrorBoundary>
  );
}

export function useRetry() {
  return use(RetryContext);
}

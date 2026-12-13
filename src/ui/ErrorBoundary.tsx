import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { Component, createContext, use } from "react";

const RetryContext = createContext(() => {});

interface CatchProps {
  fallback: React.ReactNode;
  onRetry: () => void;
  children: React.ReactNode;
}

interface CatchState {
  hasError: boolean;
}

class Catch extends Component<CatchProps, CatchState> {
  override state: CatchState = { hasError: false };

  static getDerivedStateFromError(): CatchState {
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

interface ErrorBoundaryProps {
  fallback: React.ReactNode;
  children: React.ReactNode;
}

export function ErrorBoundary({ fallback, children }: ErrorBoundaryProps) {
  const { reset } = useQueryErrorResetBoundary();

  return (
    <Catch fallback={fallback} onRetry={() => reset()}>
      {children}
    </Catch>
  );
}

export function useRetry() {
  return use(RetryContext);
}

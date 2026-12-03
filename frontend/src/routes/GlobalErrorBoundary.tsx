import { Component } from 'react';
import type { ReactNode } from 'react';
import { isRouteErrorResponse, useRouteError } from 'react-router-dom';
import { NotFoundPage } from './NotFoundPage';
import styles from './ErrorPages.module.css';

export function ErrorFallback() {
  return <section className={styles.page} role="alert">
    <h1>Trang đang gặp sự cố</h1>
    <p>Bạn có thể tải lại để tiếp tục hoặc quay về trang chủ.</p>
    <div className={styles.actions}>
      <button type="button" className={styles.action} onClick={() => window.location.reload()}>Tải lại trang</button>
      <a className={`${styles.action} ${styles.secondary}`} href="/">Về trang chủ</a>
    </div>
  </section>;
}

export class GlobalErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() { return { hasError: true }; }
  render() { return this.state.hasError ? <ErrorFallback /> : this.props.children; }
}

export function RouteErrorPage() {
  const error: unknown = useRouteError();
  return isRouteErrorResponse(error) && error.status === 404 ? <NotFoundPage /> : <ErrorFallback />;
}

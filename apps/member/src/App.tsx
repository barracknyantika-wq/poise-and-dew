import { MotionProvider } from '@poise/ui';
import { AppShell } from './app/AppShell';
import { ErrorBoundary } from './app/ErrorBoundary';

export default function App() {
  return (
    <ErrorBoundary>
      <MotionProvider>
        <AppShell />
      </MotionProvider>
    </ErrorBoundary>
  );
}

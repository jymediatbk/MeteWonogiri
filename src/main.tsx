import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { ErrorBoundary } from './components/ErrorBoundary';

try {
  var x = window.localStorage;
  x.getItem('test');
} catch (e) {
  const storageMock = {
    _data: {} as Record<string, string>,
    getItem(key: string) { return this._data[key] || null; },
    setItem(key: string, value: string) { this._data[key] = value; },
    removeItem(key: string) { delete this._data[key]; },
    clear() { this._data = {}; }
  };
  Object.defineProperty(window, 'localStorage', { value: storageMock, configurable: true, enumerable: true, writable: true });
  Object.defineProperty(window, 'sessionStorage', { value: storageMock, configurable: true, enumerable: true, writable: true });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);

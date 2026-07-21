import React, { Component, ErrorInfo, ReactNode } from "react";

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-red-50 flex flex-col items-center justify-center p-4">
          <div className="bg-white p-6 rounded-xl shadow-xl max-w-lg w-full border border-red-100">
            <h1 className="text-xl font-bold text-red-600 mb-4">Aplikasi Mengalami Kesalahan</h1>
            <p className="text-sm text-slate-700 mb-4">Maaf, terjadi kesalahan pada sistem. Silakan muat ulang halaman atau laporkan pesan berikut:</p>
            <pre className="bg-slate-100 p-4 rounded-lg text-xs font-mono overflow-auto max-h-[300px] text-slate-800">
              {this.state.error?.message}
              {"\n"}
              {this.state.error?.stack}
            </pre>
            <button 
              onClick={() => window.location.reload()}
              className="mt-6 px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-bold hover:bg-red-700 transition-colors w-full"
            >
              Muat Ulang Aplikasi
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

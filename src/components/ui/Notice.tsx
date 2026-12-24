import React from 'react';

export interface NoticeProps {
  message: string;
  tone?: 'info' | 'warning' | 'error' | 'success';
  onDismiss?: () => void;
}

/** Accessible notification banner with optional dismiss control. */
export function Notice({ message, tone = 'info', onDismiss }: NoticeProps): React.ReactElement {
  return (
    <div
      className="notice"
      data-tone={tone}
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live="polite"
    >
      <span>{message}</span>
      {onDismiss && (
        <button type="button" className="btn" onClick={onDismiss} aria-label="Dismiss notice">
          Dismiss
        </button>
      )}
    </div>
  );
}

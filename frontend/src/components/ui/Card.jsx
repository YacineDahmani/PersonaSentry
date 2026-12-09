import React from 'react';

export const Card = ({ children, className = '', ...props }) => {
  return (
    <div
      className={`bg-surface-container clip-punch border border-outline-variant ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardHeader = ({ title, status, identifier }) => {
  const statusStyle =
    status === 'VALID'
      ? 'border-secondary text-secondary'
      : status === 'INVALID'
        ? 'border-tertiary text-tertiary'
        : 'border-primary text-primary';

  return (
    <div className="bg-surface-container-high px-5 py-3.5 border-b border-outline-variant flex justify-between items-center gap-4">
      <div className="flex gap-3 items-center min-w-0">
        {status && (
          <span className={`px-2 py-0.5 text-xs font-mono uppercase border ${statusStyle}`}>
            {status}
          </span>
        )}
        {title && (
          <h2 className="text-primary font-mono uppercase tracking-wider text-sm font-medium truncate">
            {title}
          </h2>
        )}
      </div>
      {identifier && (
        <span className="text-muted font-mono text-xs hidden sm:block shrink-0">
          {identifier}
        </span>
      )}
    </div>
  );
};

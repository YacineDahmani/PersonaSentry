import React, { forwardRef, useId } from 'react';
import { ExclamationCircleIcon } from '@heroicons/react/24/outline';

export const Input = forwardRef(
  ({ label, hint, className = '', containerClassName = '', error, id, ...props }, ref) => {
    const generatedId = useId();
    const inputId = id || generatedId;
    const errorId = `${inputId}-error`;
    const hintId = `${inputId}-hint`;

    const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined;

    return (
      <div className={`flex flex-col gap-1.5 ${containerClassName}`}>
        {label && (
          <label
            htmlFor={inputId}
            className="text-muted uppercase tracking-wider text-xs font-mono"
          >
            {label}
          </label>
        )}
        <input
          id={inputId}
          ref={ref}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          className={`w-full bg-surface-container-lowest text-foreground font-mono text-sm px-3.5 py-2.5 min-h-[44px] border transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary placeholder:text-muted/60 ${
            error ? 'border-tertiary focus:ring-tertiary focus:border-tertiary' : 'border-outline-variant hover:border-outline-strong'
          } ${className}`}
          {...props}
        />
        {hint && !error && (
          <span id={hintId} className="text-muted font-mono text-xs">
            {hint}
          </span>
        )}
        {error && (
          <span id={errorId} className="flex items-center gap-1.5 text-tertiary font-mono text-xs">
            <ExclamationCircleIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </span>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';

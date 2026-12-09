import React from 'react';

export const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  className = '',
  ...props
}) => {
  const baseStyles =
    'relative inline-flex items-center justify-center gap-2 uppercase tracking-wider font-mono font-bold transition-colors duration-150 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface';

  const sizes = {
    sm: 'px-3 py-2 text-xs min-h-[36px]',
    md: 'px-5 py-2.5 text-sm min-h-[44px]',
    lg: 'px-6 py-3.5 text-sm min-h-[48px]',
  };

  const variants = {
    primary: 'bg-primary text-on-primary clip-punch-btn hover:bg-primary-container',
    secondary:
      'bg-surface-container-highest text-foreground border border-outline-variant hover:border-primary hover:text-primary',
    success: 'bg-secondary text-on-primary clip-punch-btn hover:bg-secondary-container',
    danger:
      'bg-transparent text-tertiary border border-tertiary/60 hover:bg-tertiary/10 hover:border-tertiary',
    ghost: 'bg-transparent text-muted hover:text-foreground hover:bg-surface-container-high',
  };

  return (
    <button
      type={type}
      className={`${baseStyles} ${sizes[size]} ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

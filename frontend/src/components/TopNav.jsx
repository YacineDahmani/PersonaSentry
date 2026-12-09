import React from 'react';

const NAV_TABS = [
  { key: 'GENERATOR', label: 'Card Generator' },
  { key: 'VALIDATOR', label: 'Card Validator' },
  { key: 'FAKE_ADDRESS', label: 'Identity Generator' },
  { key: 'ABOUT', label: 'About' },
];

export const TopNav = ({ activeTab, setActiveTab }) => {
  return (
    <header className="border-b border-outline-variant bg-surface-container sticky top-0 z-30 w-full">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-3 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col leading-none select-none">
          <span className="text-primary font-display text-lg font-bold tracking-tight">
            PERSONA_SENTRY
          </span>
          <span className="text-xs font-mono uppercase tracking-widest text-muted mt-1">
            QA Payment &amp; Identity Console
          </span>
        </div>

        <nav aria-label="Primary navigation" className="flex flex-wrap gap-1.5 sm:gap-2">
          {NAV_TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[44px] px-3.5 py-2 font-mono text-xs sm:text-sm uppercase tracking-wider border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-container ${
                  isActive
                    ? 'bg-surface-container-high text-primary border-primary'
                    : 'bg-transparent text-muted border-transparent hover:text-foreground hover:border-outline-variant'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};

import React from 'react';
import { Card, CardHeader } from './ui/Card';

export const About = () => {
  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <Card>
        <CardHeader title="About PersonaSentry" />
        <div className="p-6 space-y-4 text-sm leading-relaxed text-foreground/90 max-w-prose">
          <p>
            PersonaSentry is a testing suite for payment QA and sandbox checkout workflows. It generates Luhn-valid test cards, validates card payloads, and creates country-formatted test identities for non-production environments.
          </p>
          <p>
            Validation checks Luhn checksums, expiry bounds, CVV length, IIN/brand detection, and optional BIN metadata lookup.
          </p>

          <h3 className="text-primary font-display text-base font-bold pt-2">Modules</h3>
          <ul className="list-disc pl-5 space-y-2 text-muted">
            <li>
              <strong className="text-foreground">Card Generator:</strong> Create Luhn-valid test cards by issuer, card type, quantity, and optional BIN, expiry, or CVV constraints.
            </li>
            <li>
              <strong className="text-foreground">Card Validator:</strong> Stream-validate card batches for Luhn checksum, expiry, CVV length, and BIN consistency.
            </li>
            <li>
              <strong className="text-foreground">Identity Generator:</strong> Generate synthetic names and country-formatted addresses for shipping and onboarding tests.
            </li>
          </ul>
        </div>
      </Card>

      <Card>
        <CardHeader title="Credits" />
        <div className="p-6 space-y-3 text-sm">
          <p className="text-foreground">
            Built by <strong className="text-primary">Yacine Dahmani</strong>.
          </p>
          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="text-muted">GITHUB:</span>
            <a
              href="https://github.com/YacineDahmani"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:text-primary-container underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              https://github.com/YacineDahmani
            </a>
          </div>
        </div>
      </Card>
    </div>
  );
};

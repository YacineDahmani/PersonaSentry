import React, { useEffect, useId, useRef, useState } from 'react';
import {
  ArrowRightIcon,
  BoltIcon,
  CheckIcon,
  ChevronUpDownIcon,
  ClipboardDocumentIcon,
  ExclamationCircleIcon,
  ExclamationTriangleIcon,
  PrinterIcon,
} from '@heroicons/react/24/outline';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { useGenerate } from '../hooks/useGenerate';
import { useToast } from './ui/RetroToast';

function formatCardNumber(num) {
  return num.replace(/(.{4})/g, '$1 ').trim();
}

function formatExp(month, year) {
  const m = String(month).padStart(2, '0');
  const y = String(year).slice(-2);
  return `${m}/${y}`;
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function cardsToCSV(cards) {
  const header = 'number,exp_month,exp_year,cvv,brand,type';
  const rows = cards.map((c) =>
    [c.number, c.exp_month, c.exp_year, c.cvv, c.brand, c.type].map(escapeCsvCell).join(',')
  );
  return [header, ...rows].join('\n');
}

function sanitizeNumericInput(value, maxLength) {
  return value.replace(/\D/g, '').slice(0, maxLength);
}

function validateFields({ countStr, brand, bin, expMonth, expYear, cvv }) {
  const errors = {};
  const parsedCount = Number(countStr);

  if (!countStr.trim() || !Number.isInteger(parsedCount) || parsedCount < 1 || parsedCount > 50) {
    errors.count = 'Enter a whole number between 1 and 50.';
  }

  const monthRaw = expMonth.trim();
  const yearRaw = expYear.trim();
  if ((monthRaw && !yearRaw) || (!monthRaw && yearRaw)) {
    if (!monthRaw) errors.expMonth = 'Enter month (1–12) alongside year.';
    if (!yearRaw) errors.expYear = 'Enter 4-digit year alongside month.';
  } else if (monthRaw && yearRaw) {
    const parsedMonth = Number(monthRaw);
    const parsedYear = Number(yearRaw);
    const currentYear = new Date().getFullYear();

    if (!Number.isInteger(parsedMonth) || parsedMonth < 1 || parsedMonth > 12) {
      errors.expMonth = 'Month must be between 1 and 12.';
    }
    if (!Number.isInteger(parsedYear) || parsedYear < currentYear || parsedYear > 2100) {
      errors.expYear = `Year must be between ${currentYear} and 2100.`;
    }
  }

  const binRaw = bin.trim();
  if (binRaw) {
    if (!/^\d+$/.test(binRaw)) {
      errors.bin = 'BIN must contain digits only.';
    } else if (binRaw.length < 6 || binRaw.length > 12) {
      errors.bin = 'BIN must be 6 to 12 digits.';
    }
  }

  const cvvRaw = cvv.trim();
  if (cvvRaw) {
    const expectedLen = brand === 'amex' ? 4 : 3;
    if (!/^\d+$/.test(cvvRaw)) {
      errors.cvv = 'CVV must contain digits only.';
    } else if (brand === 'random') {
      if (cvvRaw.length < 3 || cvvRaw.length > 4) {
        errors.cvv = 'CVV must be 3 or 4 digits.';
      }
    } else if (cvvRaw.length !== expectedLen) {
      errors.cvv = `CVV must be ${expectedLen} digits for ${brand.toUpperCase()}.`;
    }
  }

  return errors;
}

const FIELD_LABELS = {
  count: 'Quantity',
  bin: 'BIN',
  cvv: 'CVV',
  expMonth: 'Expiry Month',
  expYear: 'Expiry Year',
};

export const GeneratorModule = ({ onSendToValidator }) => {
  const [countStr, setCountStr] = useState('10');
  const [brand, setBrand] = useState('random');
  const [cardType, setCardType] = useState('credit');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [bin, setBin] = useState('');
  const [expMonth, setExpMonth] = useState('');
  const [expYear, setExpYear] = useState('');
  const [cvv, setCvv] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submittedOnce, setSubmittedOnce] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState(null);

  const { cards, loading, error, generate, clearCards, restoreCards } = useGenerate();
  const prevCardCountRef = useRef(0);
  const { success, error: notifyError, info } = useToast();

  const baseId = useId();
  const fieldIds = {
    count: `${baseId}-count`,
    brand: `${baseId}-brand`,
    type: `${baseId}-type`,
    bin: `${baseId}-bin`,
    cvv: `${baseId}-cvv`,
    expMonth: `${baseId}-exp-month`,
    expYear: `${baseId}-exp-year`,
  };

  useEffect(() => {
    if (!error) return;
    notifyError('Generation failed', typeof error === 'string' ? error : JSON.stringify(error));
  }, [error, notifyError]);

  useEffect(() => {
    if (cards.length <= prevCardCountRef.current) {
      prevCardCountRef.current = cards.length;
      return;
    }

    const newCards = cards.length - prevCardCountRef.current;
    prevCardCountRef.current = cards.length;
    success('Cards generated', `${newCards} test cards added to output.`);
  }, [cards, success]);

  function revalidateIfDirty(overrides = {}) {
    if (!submittedOnce) return;
    const nextErrors = validateFields({
      countStr,
      brand,
      bin,
      expMonth,
      expYear,
      cvv,
      ...overrides,
    });
    setFieldErrors(nextErrors);
  }

  function validateSingleField(fieldName) {
    const all = validateFields({ countStr, brand, bin, expMonth, expYear, cvv });
    setFieldErrors((prev) => {
      const next = { ...prev };
      if (all[fieldName]) next[fieldName] = all[fieldName];
      else delete next[fieldName];
      return next;
    });
  }

  function focusField(key) {
    const el = document.getElementById(fieldIds[key]);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus();
    }
  }

  async function handleGenerate(e) {
    e?.preventDefault();
    setSubmittedOnce(true);
    const errors = validateFields({ countStr, brand, bin, expMonth, expYear, cvv });
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      if ((errors.bin || errors.cvv || errors.expMonth || errors.expYear) && !showAdvanced) {
        setShowAdvanced(true);
      }
      const firstKey = Object.keys(errors)[0];
      setTimeout(() => focusField(firstKey), 0);
      return;
    }

    const safeCount = Number(countStr);
    const payload = {};
    if (expMonth.trim() && expYear.trim()) {
      payload.exp_month = Number(expMonth.trim());
      payload.exp_year = Number(expYear.trim());
    }
    if (bin.trim()) payload.bin = bin.trim();
    if (cvv.trim()) payload.cvv = cvv.trim();

    await generate(safeCount, brand, cardType, payload);
  }

  async function handleCopyCard(card, idx) {
    const line = `${formatCardNumber(card.number)} | ${formatExp(card.exp_month, card.exp_year)} | ${card.cvv}`;
    try {
      await navigator.clipboard.writeText(line);
      setCopiedIndex(idx);
      setTimeout(() => setCopiedIndex((cur) => (cur === idx ? null : cur)), 1500);
      success('Card copied', 'Formatted card line copied to clipboard.');
    } catch {
      notifyError('Clipboard unavailable', 'Could not write to clipboard in this browser context.');
    }
  }

  async function handleCopyAll() {
    if (cards.length === 0) return;
    const text = cards
      .map((c) => `${formatCardNumber(c.number)} | ${formatExp(c.exp_month, c.exp_year)} | ${c.cvv}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      success('Batch copied', `${cards.length} cards copied to clipboard.`);
    } catch {
      notifyError('Clipboard unavailable', 'Could not write to clipboard in this browser context.');
    }
  }

  function handleDownloadCSV() {
    if (cards.length === 0) return;
    const csv = cardsToCSV(cards);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `personasentry_generated_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    success('CSV exported', `${cards.length} cards downloaded.`);
  }

  function handleSendBatchToValidator() {
    if (cards.length === 0 || !onSendToValidator) return;
    const text = cards
      .map((c) => `${c.number} | ${formatExp(c.exp_month, c.exp_year)} | ${c.cvv}`)
      .join('\n');
    onSendToValidator(text);
    info('Sent to validator', `${cards.length} cards loaded into Card Validator.`);
  }

  function handleClearConsole() {
    if (cards.length === 0) return;
    const snapshot = [...cards];
    clearCards();
    info('Output cleared', `Removed ${snapshot.length} generated cards.`, {
      action: {
        label: 'Undo',
        onClick: () => restoreCards(snapshot),
      },
    });
  }

  const errorEntries = Object.entries(fieldErrors);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap justify-between items-end gap-4 border-b border-outline-variant pb-4">
        <div>
          <h1 className="text-display-lg font-display uppercase text-foreground">Card Generator</h1>
          <p className="text-label-md font-mono text-muted uppercase mt-1">
            Generate Luhn-valid test cards for sandbox QA
          </p>
        </div>
        <div className="text-right flex flex-col items-end">
          <span className="text-label-md font-mono text-muted uppercase">Generated</span>
          <span className="text-primary font-mono text-xl font-bold tabular-nums">{cards.length}</span>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="border border-tertiary/60 bg-surface-container p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-sm">
            <ExclamationTriangleIcon className="w-5 h-5 text-tertiary shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <div className="font-mono text-xs uppercase tracking-wider text-tertiary font-bold">
                Generation failed
              </div>
              <p className="text-foreground/90 mt-0.5">{error}</p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={handleGenerate} disabled={loading}>
            Retry
          </Button>
        </div>
      )}

      <form
        onSubmit={handleGenerate}
        noValidate
        className="bg-surface-container clip-punch border border-outline-variant p-6 sm:p-8 space-y-6"
      >
        {errorEntries.length > 0 && (
          <div role="alert" className="border border-tertiary/60 bg-surface-container-lowest p-4 space-y-2">
            <div className="flex items-center gap-2 text-tertiary font-mono text-xs uppercase tracking-wider font-bold">
              <ExclamationCircleIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Fix {errorEntries.length} validation {errorEntries.length === 1 ? 'issue' : 'issues'}</span>
            </div>
            <ul className="list-disc pl-5 space-y-1 text-xs font-mono">
              {errorEntries.map(([key, msg]) => (
                <li key={key}>
                  <button
                    type="button"
                    onClick={() => focusField(key)}
                    className="text-left text-foreground hover:text-primary underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {FIELD_LABELS[key] || key}: {msg}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-6 lg:gap-10 items-end">
          <div className="space-y-6">
            <div>
              <label
                htmlFor={fieldIds.count}
                className="text-label-md font-mono text-muted uppercase mb-1.5 block"
              >
                Quantity (Required)
              </label>
              <input
                id={fieldIds.count}
                type="number"
                inputMode="numeric"
                value={countStr}
                onChange={(e) => {
                  const next = e.target.value;
                  setCountStr(next);
                  revalidateIfDirty({ countStr: next });
                }}
                onBlur={() => validateSingleField('count')}
                min={1}
                max={50}
                aria-invalid={fieldErrors.count ? 'true' : undefined}
                aria-describedby={fieldErrors.count ? `${fieldIds.count}-error` : `${fieldIds.count}-hint`}
                className={`w-full bg-surface-container-lowest text-primary text-3xl font-mono tabular-nums px-4 py-3 border transition-colors focus:outline-none focus:ring-2 focus:ring-primary ${
                  fieldErrors.count ? 'border-tertiary focus:ring-tertiary' : 'border-outline-variant hover:border-outline-strong'
                }`}
              />
              <div id={`${fieldIds.count}-hint`} className="flex justify-between text-xs font-mono text-muted mt-1.5">
                <span>MIN: 01</span>
                <span>MAX: 50</span>
              </div>
              {fieldErrors.count && (
                <span id={`${fieldIds.count}-error`} className="flex items-center gap-1.5 text-tertiary font-mono text-xs mt-1">
                  <ExclamationCircleIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{fieldErrors.count}</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor={fieldIds.brand} className="text-muted uppercase tracking-wider text-xs font-mono">
                  Brand
                </label>
                <div className="relative">
                  <select
                    id={fieldIds.brand}
                    value={brand}
                    onChange={(e) => {
                      const next = e.target.value;
                      setBrand(next);
                      revalidateIfDirty({ brand: next });
                    }}
                    className="w-full bg-surface-container-lowest text-foreground font-mono text-sm px-3.5 py-2.5 pr-10 min-h-[44px] border border-outline-variant hover:border-outline-strong cursor-pointer appearance-none focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="random">RANDOM</option>
                    <option value="visa">VISA</option>
                    <option value="mastercard">MASTERCARD</option>
                    <option value="amex">AMEX</option>
                    <option value="discover">DISCOVER</option>
                    <option value="jcb">JCB</option>
                    <option value="diners_club">DINER&apos;S CLUB</option>
                    <option value="maestro">MAESTRO</option>
                  </select>
                  <ChevronUpDownIcon className="w-4 h-4 text-muted absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor={fieldIds.type} className="text-muted uppercase tracking-wider text-xs font-mono">
                  Card Type
                </label>
                <div className="relative">
                  <select
                    id={fieldIds.type}
                    value={cardType}
                    onChange={(e) => setCardType(e.target.value)}
                    className="w-full bg-surface-container-lowest text-foreground font-mono text-sm px-3.5 py-2.5 pr-10 min-h-[44px] border border-outline-variant hover:border-outline-strong cursor-pointer appearance-none focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="credit">CREDIT</option>
                    <option value="debit">DEBIT</option>
                  </select>
                  <ChevronUpDownIcon className="w-4 h-4 text-muted absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-outline-variant">
              <button
                type="button"
                aria-expanded={showAdvanced}
                onClick={() => setShowAdvanced((v) => !v)}
                className="min-h-[36px] text-xs font-mono uppercase tracking-wider text-muted hover:text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary px-1 -ml-1"
              >
                {showAdvanced ? '− Hide Advanced Constraints' : '+ Show Advanced Constraints'}
              </button>

              {showAdvanced && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                  <Input
                    id={fieldIds.bin}
                    label="BIN Prefix (Optional)"
                    type="text"
                    inputMode="numeric"
                    value={bin}
                    onChange={(e) => {
                      const next = sanitizeNumericInput(e.target.value, 12);
                      setBin(next);
                      revalidateIfDirty({ bin: next });
                    }}
                    onBlur={() => validateSingleField('bin')}
                    placeholder="e.g. 453211"
                    hint="6 to 12 digits"
                    error={fieldErrors.bin}
                  />
                  <Input
                    id={fieldIds.cvv}
                    label="Fixed CVV (Optional)"
                    type="text"
                    inputMode="numeric"
                    value={cvv}
                    onChange={(e) => {
                      const next = sanitizeNumericInput(e.target.value, 4);
                      setCvv(next);
                      revalidateIfDirty({ cvv: next });
                    }}
                    onBlur={() => validateSingleField('cvv')}
                    placeholder={brand === 'amex' ? '4 digits' : '3 digits'}
                    error={fieldErrors.cvv}
                  />
                  <Input
                    id={fieldIds.expMonth}
                    label="Expiry Month (Optional)"
                    type="text"
                    inputMode="numeric"
                    maxLength={2}
                    value={expMonth}
                    onChange={(e) => {
                      const next = sanitizeNumericInput(e.target.value, 2);
                      setExpMonth(next);
                      revalidateIfDirty({ expMonth: next });
                    }}
                    onBlur={() => validateSingleField('expMonth')}
                    placeholder="MM"
                    error={fieldErrors.expMonth}
                  />
                  <Input
                    id={fieldIds.expYear}
                    label="Expiry Year (Optional)"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={expYear}
                    onChange={(e) => {
                      const next = sanitizeNumericInput(e.target.value, 4);
                      setExpYear(next);
                      revalidateIfDirty({ expYear: next });
                    }}
                    onBlur={() => validateSingleField('expYear')}
                    placeholder="YYYY"
                    error={fieldErrors.expYear}
                  />
                </div>
              )}
            </div>
          </div>

          <div className="w-full lg:w-60 flex flex-col justify-end">
            <Button type="submit" variant="success" size="lg" className="w-full" disabled={loading}>
              <span>{loading ? 'Generating...' : 'Generate Cards'}</span>
              <BoltIcon className="w-4 h-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </form>

      <section aria-label="Generated card output" className="space-y-4">
        <div className="flex items-center gap-3 text-label-md font-mono text-muted uppercase">
          <PrinterIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Output // {cards.length} {cards.length === 1 ? 'card' : 'cards'}</span>
          <span className="flex-1 border-t border-outline-variant" />
        </div>

        {loading && cards.length === 0 ? (
          <div className="border border-outline-variant bg-surface-container-lowest p-6 space-y-3" aria-busy="true">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-9 bg-surface-container animate-pulse" />
            ))}
          </div>
        ) : cards.length === 0 ? (
          <div className="border border-dashed border-outline-variant bg-surface-container-lowest p-8 text-center space-y-2">
            <p className="text-sm font-mono text-foreground">No cards generated yet.</p>
            <p className="text-xs text-muted">
              Choose a quantity and issuer above, then select Generate Cards.
            </p>
          </div>
        ) : (
          <div className="border border-outline-variant bg-surface-container-lowest p-4 sm:p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[26rem] overflow-y-auto pr-1">
              {cards.map((card, idx) => (
                <div
                  key={`${card.number}-${idx}`}
                  className="flex items-center justify-between gap-3 px-3 py-2 bg-surface-container border border-outline-variant font-mono text-xs sm:text-sm tabular-nums"
                >
                  <div className="min-w-0 flex flex-col">
                    <span className="text-primary truncate">{formatCardNumber(card.number)}</span>
                    <span className="text-xs text-muted">
                      {formatExp(card.exp_month, card.exp_year)} &middot; CVV {card.cvv} &middot; {String(card.brand).toUpperCase()}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyCard(card, idx)}
                    aria-label={`Copy card ending in ${card.number.slice(-4)}`}
                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center px-2.5 border border-outline-variant text-muted hover:text-primary hover:border-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary shrink-0"
                  >
                    {copiedIndex === idx ? (
                      <CheckIcon className="w-4 h-4 text-secondary" aria-hidden="true" />
                    ) : (
                      <ClipboardDocumentIcon className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-outline-variant">
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={handleCopyAll}>
                  Copy All
                </Button>
                <Button variant="secondary" size="sm" onClick={handleDownloadCSV}>
                  Export CSV
                </Button>
                {onSendToValidator && (
                  <Button variant="primary" size="sm" onClick={handleSendBatchToValidator}>
                    <span>Send to Validator</span>
                    <ArrowRightIcon className="w-3.5 h-3.5" aria-hidden="true" />
                  </Button>
                )}
              </div>
              <Button variant="danger" size="sm" onClick={handleClearConsole}>
                Clear
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

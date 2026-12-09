import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  CheckIcon,
  ClipboardDocumentIcon,
  CreditCardIcon,
  ExclamationTriangleIcon,
  ShieldCheckIcon,
} from '@heroicons/react/24/outline';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { useValidate } from '../hooks/useValidate';
import { useToast } from './ui/RetroToast';

const MAX_IMPORT_FILE_BYTES = 1024 * 1024;
const MAX_CARDS_PER_SCAN = 500;

function parseCardLines(text) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split('|').map((p) => p.trim());
      if (parts.length < 3) return null;

      const number = parts[0].replace(/\s+/g, '');
      const expParts = parts[1].split('/').map((s) => s.trim());
      if (expParts.length !== 2) return null;

      const exp_month = parseInt(expParts[0], 10);
      let exp_year = parseInt(expParts[1], 10);
      if (exp_year < 100) exp_year += 2000;

      const cvv = parts[2];
      if (!number || isNaN(exp_month) || isNaN(exp_year) || !cvv) return null;

      return { number, exp_month, exp_year, cvv };
    })
    .filter(Boolean);
}

function parseCsvCards(text) {
  const rows = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (rows.length === 0) return [];

  const header = rows[0].toLowerCase();
  const hasHeader =
    header.includes('number') ||
    header.includes('exp_month') ||
    header.includes('exp_year') ||
    header.includes('cvv');

  const dataRows = hasHeader ? rows.slice(1) : rows;

  return dataRows
    .map((line) => {
      const cols = line.split(',').map((c) => c.trim());
      if (cols.length < 4) return null;

      const number = cols[0].replace(/\s+/g, '');
      const exp_month = parseInt(cols[1], 10);
      let exp_year = parseInt(cols[2], 10);
      const cvv = cols[3];

      if (exp_year < 100) exp_year += 2000;
      if (!number || isNaN(exp_month) || isNaN(exp_year) || !cvv) return null;

      return { number, exp_month, exp_year, cvv };
    })
    .filter(Boolean);
}

function cardsToInputText(cards) {
  return cards
    .map(
      (card) =>
        `${card.number} | ${String(card.exp_month).padStart(2, '0')}/${String(card.exp_year).slice(-2)} | ${card.cvv}`
    )
    .join('\n');
}

function formatNumber(num) {
  return num.replace(/(.{4})/g, '$1 ').trim();
}

function formatExpiry(month, year) {
  return `${String(month).padStart(2, '0')}/${String(year).slice(-2)}`;
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function classifyResult(result) {
  const localValid = result.valid_luhn && result.valid_exp && result.valid_cvv;
  const externalKnown = result.valid_external === true || result.valid_external === false;
  const externalValid = result.valid_external === true;
  const status = localValid && externalValid ? 'VALID' : localValid && !externalKnown ? 'UNKNOWN' : 'INVALID';

  const errors = [];
  if (!result.valid_luhn) errors.push('LUHN_FAIL');
  if (!result.valid_exp) errors.push('EXP_INVALID');
  if (!result.valid_cvv) errors.push('CVV_INVALID');
  if (result.valid_external === false) errors.push('EXTERNAL_FAIL');
  if (localValid && !externalKnown) errors.push('EXTERNAL_UNAVAILABLE');

  return { status, errors };
}

function resultsToCSV(results) {
  const header = 'number,exp_month,exp_year,cvv,brand,status,errors,bin_bank,bin_country';
  const rows = results.map((r) => {
    const { status, errors } = classifyResult(r);
    return [
      r.number,
      r.exp_month,
      r.exp_year,
      r.cvv,
      r.brand,
      status,
      errors.join(';'),
      r.bin?.bank || '',
      r.bin?.country || '',
    ]
      .map(escapeCsvCell)
      .join(',');
  });
  return [header, ...rows].join('\n');
}

function brandIcon(brand) {
  if (brand === 'amex') return <ShieldCheckIcon className="w-5 h-5 text-muted" aria-hidden="true" />;
  return <CreditCardIcon className="w-5 h-5 text-muted" aria-hidden="true" />;
}

export const ValidatorModule = ({ incomingSeed }) => {
  const [input, setInput] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const [scanTotal, setScanTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [copiedIdx, setCopiedIdx] = useState(null);
  const fileInputRef = useRef(null);
  const lastSeedIdRef = useRef(null);
  const scanActiveRef = useRef(false);

  const { results, loading, error, validate, clearResults, restoreResults } = useValidate();
  const { success, error: notifyError, info } = useToast();
  const textareaId = useId();

  useEffect(() => {
    if (!incomingSeed || incomingSeed.id === lastSeedIdRef.current) return;
    lastSeedIdRef.current = incomingSeed.id;
    setInput(incomingSeed.text);
    clearResults();
    setScanTotal(0);
    setStatusFilter('ALL');
  }, [incomingSeed, clearResults]);

  useEffect(() => {
    if (!error) return;
    notifyError('Validation failed', typeof error === 'string' ? error : JSON.stringify(error));
  }, [error, notifyError]);

  useEffect(() => {
    if (loading) {
      scanActiveRef.current = true;
      return;
    }
    if (!scanActiveRef.current) return;
    scanActiveRef.current = false;

    if (scanTotal > 0 && results.length === 0 && !error) {
      info('Validation complete', 'The server returned zero results.');
      return;
    }
    if (results.length === 0) return;

    const validCount = results.filter((r) => classifyResult(r).status === 'VALID').length;
    const unknownCount = results.filter((r) => classifyResult(r).status === 'UNKNOWN').length;

    if (results.length < scanTotal && !error) {
      info('Partial scan complete', `${results.length}/${scanTotal} cards checked before stream ended.`);
    } else {
      success('Validation complete', `${validCount}/${results.length} valid (${unknownCount} unknown)`);
    }
  }, [loading, results, scanTotal, error, info, success]);

  const parsedStats = useMemo(() => {
    const lines = input
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed = parseCardLines(input);
    return {
      totalLines: lines.length,
      parsedCards: parsed,
      malformedCount: Math.max(0, lines.length - parsed.length),
    };
  }, [input]);

  const countsByStatus = useMemo(() => {
    const counts = { ALL: results.length, VALID: 0, UNKNOWN: 0, INVALID: 0 };
    results.forEach((r) => {
      const { status } = classifyResult(r);
      counts[status] += 1;
    });
    return counts;
  }, [results]);

  const visibleResults = useMemo(() => {
    if (statusFilter === 'ALL') return results;
    return results.filter((r) => classifyResult(r).status === statusFilter);
  }, [results, statusFilter]);

  async function copyCard(result, idx) {
    const cardLine = `${formatNumber(result.number)} | ${formatExpiry(result.exp_month, result.exp_year)} | ${result.cvv}`;
    try {
      await navigator.clipboard.writeText(cardLine);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx((cur) => (cur === idx ? null : cur)), 1500);
      success('Card copied', 'Card line copied to clipboard.');
    } catch {
      notifyError('Clipboard unavailable', 'Could not write to clipboard in this browser context.');
    }
  }

  async function handleCopyValid() {
    const validCards = results.filter((r) => classifyResult(r).status === 'VALID');
    if (validCards.length === 0) return;
    const text = validCards
      .map((r) => `${formatNumber(r.number)} | ${formatExpiry(r.exp_month, r.exp_year)} | ${r.cvv}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      success('Valid cards copied', `${validCards.length} valid cards copied to clipboard.`);
    } catch {
      notifyError('Clipboard unavailable', 'Could not write to clipboard in this browser context.');
    }
  }

  function handleExportCSV() {
    if (results.length === 0) return;
    const csv = resultsToCSV(results);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `personasentry_validated_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    success('CSV exported', `${results.length} validation results downloaded.`);
  }

  async function processFile(file) {
    const allowedExt = ['txt', 'csv'];
    const extension = file.name.split('.').pop()?.toLowerCase();
    if (!extension || !allowedExt.includes(extension)) {
      notifyError('Unsupported file type', 'Please use a .txt or .csv file.');
      return;
    }

    if (file.size > MAX_IMPORT_FILE_BYTES) {
      notifyError('File too large', 'Maximum supported file size is 1 MB.');
      return;
    }

    const text = await file.text();
    const parsed = extension === 'csv' ? parseCsvCards(text) : parseCardLines(text);

    if (parsed.length === 0) {
      notifyError(
        'No valid card rows found',
        'Expected format: number | MM/YY | CVV or CSV columns number,exp_month,exp_year,cvv'
      );
      return;
    }

    const capped = parsed.slice(0, MAX_CARDS_PER_SCAN);
    setInput(cardsToInputText(capped));
    if (parsed.length > MAX_CARDS_PER_SCAN) {
      info('Card list truncated', `Loaded first ${MAX_CARDS_PER_SCAN} of ${parsed.length} rows from ${file.name}`);
    } else {
      success('Card list imported', `${capped.length} rows loaded from ${file.name}`);
    }
  }

  async function handleFileInputChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      await processFile(file);
    } catch (err) {
      notifyError('File import failed', err?.message || 'Could not parse the file.');
    } finally {
      e.target.value = '';
    }
  }

  function handleDragOver(e) {
    e.preventDefault();
    setIsDragOver(true);
  }

  function handleDragLeave(e) {
    e.preventDefault();
    setIsDragOver(false);
  }

  async function handleDrop(e) {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    try {
      await processFile(file);
    } catch (err) {
      notifyError('File import failed', err?.message || 'Could not parse the dropped file.');
    }
  }

  async function handleScan() {
    const cards = parsedStats.parsedCards;
    if (cards.length === 0) {
      notifyError('No valid card lines', 'Use format: number | MM/YY | CVV');
      return;
    }
    if (cards.length > MAX_CARDS_PER_SCAN) {
      notifyError('Batch limit exceeded', `Maximum ${MAX_CARDS_PER_SCAN} cards per scan.`);
      return;
    }
    setStatusFilter('ALL');
    setScanTotal(cards.length);
    await validate(cards);
  }

  function handleClear() {
    const prevInput = input;
    const prevResults = [...results];
    const prevTotal = scanTotal;
    clearResults();
    setInput('');
    setScanTotal(0);
    setStatusFilter('ALL');
    info('Validator cleared', 'Cleared input and results.', {
      action: {
        label: 'Undo',
        onClick: () => {
          setInput(prevInput);
          restoreResults(prevResults);
          setScanTotal(prevTotal);
        },
      },
    });
  }

  const progressRatio = scanTotal > 0 ? Math.min(1, results.length / scanTotal) : 0;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap justify-between items-end gap-4 border-b border-outline-variant pb-4">
        <div>
          <h1 className="text-display-lg font-display uppercase text-foreground">Card Validator</h1>
          <p className="text-label-md font-mono text-muted uppercase mt-1">
            Verify Luhn checksum, expiry, CVV, and BIN metadata
          </p>
        </div>
        {loading && scanTotal > 0 ? (
          <div className="text-xs font-mono text-primary bg-surface-container border border-primary/60 px-3 py-1.5 uppercase tabular-nums">
            Validated {results.length} of {scanTotal}
          </div>
        ) : (
          results.length > 0 && (
            <div className="text-xs font-mono text-foreground bg-surface-container border border-outline-variant px-3 py-1.5 uppercase tabular-nums">
              Results: {results.length}
            </div>
          )
        )}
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
                Validation error
              </div>
              <p className="text-foreground/90 mt-0.5">{error}</p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={handleScan} disabled={loading || parsedStats.parsedCards.length === 0}>
            Retry
          </Button>
        </div>
      )}

      <div className="bg-surface-container clip-punch border border-outline-variant p-6 sm:p-8 space-y-4">
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`border border-dashed p-3.5 font-mono text-xs uppercase tracking-wider transition-colors ${
            isDragOver
              ? 'border-primary text-primary bg-primary/10'
              : 'border-outline-variant text-muted bg-surface-container-lowest'
          }`}
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>Drop .txt or .csv file here to load card list</span>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-left sm:text-right text-primary hover:text-primary-container underline underline-offset-4 min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Browse files
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.csv,text/plain,text/csv"
            className="hidden"
            onChange={handleFileInputChange}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor={textareaId} className="text-xs font-mono uppercase tracking-wider text-muted">
              Card Stream (number | MM/YY | CVV)
            </label>
            <span className="text-xs font-mono tabular-nums text-muted">
              {parsedStats.parsedCards.length} ready
              {parsedStats.malformedCount > 0 && (
                <span className="text-warning ml-2">({parsedStats.malformedCount} skipped)</span>
              )}
            </span>
          </div>
          <textarea
            id={textareaId}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={7}
            className="w-full bg-surface-container-lowest text-foreground font-mono text-sm p-4 border border-outline-variant hover:border-outline-strong focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary resize-y"
            placeholder={
              '4532 1100 4452 9901 | 12/28 | 993\n5412 7500 0012 3341 | 10/27 | 112'
            }
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <Button
            variant="primary"
            size="lg"
            onClick={handleScan}
            disabled={loading || parsedStats.parsedCards.length === 0}
          >
            {loading ? `Validating (${results.length}/${scanTotal})...` : 'Validate Cards'}
          </Button>
          {(input.trim() || results.length > 0) && (
            <Button variant="ghost" size="md" onClick={handleClear} disabled={loading}>
              Clear
            </Button>
          )}
        </div>

        {loading && scanTotal > 0 && (
          <div className="w-full h-1.5 bg-surface-container-lowest overflow-hidden" role="progressbar" aria-valuenow={results.length} aria-valuemin={0} aria-valuemax={scanTotal}>
            <div
              className="h-full bg-primary origin-left transition-transform duration-150"
              style={{ transform: `scaleX(${progressRatio})` }}
            />
          </div>
        )}
      </div>

      <section aria-label="Validation results" className="space-y-4">
        {loading && results.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" aria-busy="true">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-52 bg-surface-container border border-outline-variant animate-pulse" />
            ))}
          </div>
        ) : results.length === 0 ? (
          <div className="border border-dashed border-outline-variant bg-surface-container-lowest p-8 text-center space-y-2">
            <p className="text-sm font-mono text-foreground">No validation results yet.</p>
            <p className="text-xs text-muted">
              Paste card lines formatted as <span className="font-mono text-foreground">number | MM/YY | CVV</span> or drop a CSV/TXT file above.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter validation results">
                {[
                  { key: 'ALL', label: 'All' },
                  { key: 'VALID', label: 'Valid' },
                  { key: 'UNKNOWN', label: 'Unknown' },
                  { key: 'INVALID', label: 'Invalid' },
                ].map((tab) => {
                  const active = statusFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setStatusFilter(tab.key)}
                      className={`min-h-[36px] px-3 py-1.5 text-xs font-mono uppercase tracking-wider border tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                        active
                          ? 'border-primary bg-surface-container-high text-primary'
                          : 'border-outline-variant bg-surface-container-lowest text-muted hover:text-foreground'
                      }`}
                    >
                      {tab.label} ({countsByStatus[tab.key]})
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-2">
                {countsByStatus.VALID > 0 && (
                  <Button variant="secondary" size="sm" onClick={handleCopyValid}>
                    Copy Valid ({countsByStatus.VALID})
                  </Button>
                )}
                <Button variant="secondary" size="sm" onClick={handleExportCSV}>
                  Export CSV
                </Button>
              </div>
            </div>

            {visibleResults.length === 0 ? (
              <div className="border border-dashed border-outline-variant bg-surface-container-lowest p-8 text-center space-y-3">
                <p className="text-sm font-mono text-foreground">No cards match the {statusFilter} filter.</p>
                <Button variant="secondary" size="sm" onClick={() => setStatusFilter('ALL')}>
                  Show All
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {visibleResults.map((result, idx) => {
                  const { status, errors } = classifyResult(result);
                  const isValid = status === 'VALID';
                  const brand = (result.brand || 'unknown').toUpperCase();

                  const borderAccent = isValid
                    ? 'border-l-secondary'
                    : status === 'UNKNOWN'
                      ? 'border-l-primary'
                      : 'border-l-tertiary';

                  const badgeStyle = isValid
                    ? 'border-secondary text-secondary'
                    : status === 'UNKNOWN'
                      ? 'border-primary text-primary'
                      : 'border-tertiary text-tertiary';

                  return (
                    <Card key={`${result.number}-${idx}`} className={`p-5 border-l-4 ${borderAccent}`}>
                      <div className="flex justify-between items-center mb-4">
                        <span className={`px-2 py-0.5 text-xs font-mono border ${badgeStyle}`}>
                          {status}
                        </span>
                        {isValid || status === 'UNKNOWN' ? (
                          brandIcon(result.brand)
                        ) : (
                          <ExclamationTriangleIcon className="w-5 h-5 text-tertiary" aria-hidden="true" />
                        )}
                      </div>

                      <div className="space-y-3">
                        <div className="font-mono text-sm tabular-nums space-y-1">
                          <div className="text-foreground font-semibold">{formatNumber(result.number)}</div>
                          <div className="text-xs text-muted">
                            EXP <span className="text-foreground">{formatExpiry(result.exp_month, result.exp_year)}</span> &middot; CVV{' '}
                            <span className="text-foreground">{result.cvv}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap justify-between gap-2 text-xs font-mono uppercase pt-2 border-t border-outline-variant">
                          <span className="text-muted">{brand}</span>
                          {errors.length > 0 ? (
                            <span className="text-tertiary">{errors.join(', ')}</span>
                          ) : (
                            <span className="text-secondary">Checks pass</span>
                          )}
                        </div>

                        {result.bin ? (
                          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs font-mono text-muted border-t border-outline-variant pt-3">
                            <div>
                              <dt className="inline text-muted/70">SCHEME: </dt>
                              <dd className="inline text-foreground uppercase">{result.bin.scheme || '—'}</dd>
                            </div>
                            <div>
                              <dt className="inline text-muted/70">TYPE: </dt>
                              <dd className="inline text-foreground uppercase">{result.bin.type || '—'}</dd>
                            </div>
                            <div className="col-span-2 truncate">
                              <dt className="inline text-muted/70">COUNTRY: </dt>
                              <dd className="inline text-foreground">{result.bin.country || '—'}</dd>
                            </div>
                            <div className="col-span-2 truncate">
                              <dt className="inline text-muted/70">BANK: </dt>
                              <dd className="inline text-foreground">{result.bin.bank || '—'}</dd>
                            </div>
                          </dl>
                        ) : (
                          <div className="flex justify-between text-xs font-mono text-muted border-t border-outline-variant pt-3 tabular-nums">
                            <span>BIN: {result.number.slice(0, 6)}</span>
                            <span>{brand}</span>
                          </div>
                        )}

                        {result.external_issues?.length > 0 && (
                          <div className="text-xs font-mono text-tertiary">
                            {result.external_issues.join(' | ')}
                          </div>
                        )}

                        <div className="border-t border-outline-variant pt-3 flex justify-between items-center gap-2">
                          <span className="text-xs font-mono uppercase text-muted truncate">
                            EXT: {result.external_status || 'n/a'}
                          </span>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => copyCard(result, idx)}
                            aria-label={`Copy card ending in ${result.number.slice(-4)}`}
                          >
                            {copiedIdx === idx ? (
                              <>
                                <CheckIcon className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <ClipboardDocumentIcon className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Copy</span>
                              </>
                            )}
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};

import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  ChevronUpDownIcon,
  ClipboardDocumentIcon,
  ExclamationTriangleIcon,
  GlobeAltIcon,
  MagnifyingGlassIcon,
  MapPinIcon,
  UserCircleIcon,
} from '@heroicons/react/24/outline';
import { Button } from './ui/Button';
import { useFakeAddress } from '../hooks/useFakeAddress';
import { useToast } from './ui/RetroToast';

const QUICK_COUNTRY_CODES = ['US', 'GB', 'CA', 'AU', 'DE', 'FR', 'JP', 'BR'];

const REGION_BY_COUNTRY_CODE = {
  US: 'North America',
  CA: 'North America',
  MX: 'North America',
  PR: 'North America',
  BR: 'South America',
  AR: 'South America',
  CO: 'South America',
  CL: 'South America',
  PE: 'South America',
  UY: 'South America',
  DZ: 'Africa',
  MA: 'Africa',
  EG: 'Africa',
  NG: 'Africa',
  KE: 'Africa',
  TZ: 'Africa',
  GH: 'Africa',
  ZA: 'Africa',
  IN: 'Asia',
  JP: 'Asia',
  CN: 'Asia',
  KR: 'Asia',
  ID: 'Asia',
  MY: 'Asia',
  TH: 'Asia',
  VN: 'Asia',
  PH: 'Asia',
  SG: 'Asia',
  AE: 'Asia',
  SA: 'Asia',
  IL: 'Asia',
  GB: 'Europe',
  IE: 'Europe',
  DE: 'Europe',
  FR: 'Europe',
  ES: 'Europe',
  IT: 'Europe',
  NL: 'Europe',
  BE: 'Europe',
  AT: 'Europe',
  PT: 'Europe',
  PL: 'Europe',
  CZ: 'Europe',
  FI: 'Europe',
  HU: 'Europe',
  RO: 'Europe',
  TR: 'Europe',
  RU: 'Europe',
  SE: 'Europe',
  NO: 'Europe',
  DK: 'Europe',
  CH: 'Europe',
  AU: 'Oceania',
  NZ: 'Oceania',
};

const REGION_ORDER = ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania', 'Other'];
const REGION_FILTER_OPTIONS = ['All', ...REGION_ORDER];

function compactAddress(address) {
  if (!address) return '';
  return `${address.street}, ${address.city}${address.region ? `, ${address.region}` : ''} ${address.postal_code}, ${address.country}`
    .replace(/\s+/g, ' ')
    .trim();
}

export const FakeAddressModule = () => {
  const {
    countries,
    identity,
    loadingCountries,
    loadingIdentity,
    error,
    fetchCountries,
    generateIdentity,
    clearIdentity,
  } = useFakeAddress();
  const [country, setCountry] = useState('US');
  const [searchTerm, setSearchTerm] = useState('');
  const [regionFilter, setRegionFilter] = useState('All');
  const { success, error: notifyError } = useToast();

  const baseId = useId();
  const searchId = `${baseId}-search`;
  const regionId = `${baseId}-region`;
  const countryId = `${baseId}-country`;

  async function loadCountries() {
    const list = await fetchCountries();
    if (list.length === 0) return;
    const hasDefault = list.some((item) => item.code === 'US');
    setCountry(hasDefault ? 'US' : list[0].code);
  }

  useEffect(() => {
    loadCountries();
  }, []);

  useEffect(() => {
    if (!error) return;
    notifyError('Identity request failed', error);
  }, [error, notifyError]);

  const activeCountryName = useMemo(() => {
    return countries.find((item) => item.code === country)?.name || country;
  }, [countries, country]);

  const filteredCountries = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return countries.filter((item) => {
      const region = REGION_BY_COUNTRY_CODE[item.code] || 'Other';
      const matchesRegion = regionFilter === 'All' ? true : region === regionFilter;
      if (!matchesRegion) return false;
      if (!query) return true;

      return (
        item.name.toLowerCase().includes(query) ||
        item.code.toLowerCase().includes(query) ||
        region.toLowerCase().includes(query)
      );
    });
  }, [countries, searchTerm, regionFilter]);

  const groupedCountries = useMemo(() => {
    const groups = new Map(REGION_ORDER.map((region) => [region, []]));

    filteredCountries.forEach((item) => {
      const region = REGION_BY_COUNTRY_CODE[item.code] || 'Other';
      groups.get(region).push(item);
    });

    return REGION_ORDER.map((region) => ({ region, items: groups.get(region) })).filter(
      (group) => group.items.length > 0
    );
  }, [filteredCountries]);

  const quickCountries = useMemo(() => {
    return QUICK_COUNTRY_CODES.map((code) => countries.find((item) => item.code === code)).filter(Boolean);
  }, [countries]);

  const hasVisibleCountries = filteredCountries.length > 0;

  function handleCountrySelect(next) {
    setCountry(next);
    clearIdentity();
  }

  function handleClearFilters() {
    setSearchTerm('');
    setRegionFilter('All');
  }

  async function handleGenerate() {
    const result = await generateIdentity(country);
    if (result) {
      success('Identity generated', `${result.country} profile ready.`);
    }
  }

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      success('Copied to clipboard', `${label} copied.`);
    } catch {
      notifyError('Clipboard unavailable', 'Could not write to clipboard in this browser context.');
    }
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap justify-between items-end gap-4 border-b border-outline-variant pb-4">
        <div>
          <h1 className="text-display-lg font-display uppercase text-foreground">Identity Generator</h1>
          <p className="text-label-md font-mono text-muted uppercase mt-1">
            Generate synthetic names and country-formatted addresses
          </p>
        </div>
        <div className="text-right flex flex-col items-end">
          <span className="text-label-md font-mono text-muted uppercase">Country</span>
          <span className="text-primary font-mono text-lg font-bold">{activeCountryName}</span>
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
                Request failed
              </div>
              <p className="text-foreground/90 mt-0.5">{error}</p>
            </div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={countries.length === 0 ? loadCountries : handleGenerate}
            disabled={loadingCountries || loadingIdentity}
          >
            Retry
          </Button>
        </div>
      )}

      <div className="bg-surface-container clip-punch border border-outline-variant p-6 sm:p-8 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-6 items-end">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <label htmlFor={countryId} className="text-muted uppercase tracking-wider text-xs font-mono">
                Country
              </label>
              <span className="text-xs font-mono tabular-nums text-muted">
                {filteredCountries.length}/{countries.length} visible
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2">
              <div className="relative">
                <label htmlFor={searchId} className="sr-only">
                  Filter countries
                </label>
                <MagnifyingGlassIcon
                  className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id={searchId}
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search country, code, or region"
                  className="w-full bg-surface-container-lowest text-foreground placeholder:text-muted/60 font-mono text-xs py-2.5 pl-9 pr-3 min-h-[44px] border border-outline-variant hover:border-outline-strong focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
                />
              </div>

              <div>
                <label htmlFor={regionId} className="sr-only">
                  Filter by region
                </label>
                <select
                  id={regionId}
                  value={regionFilter}
                  onChange={(e) => setRegionFilter(e.target.value)}
                  className="w-full sm:w-auto bg-surface-container-lowest text-foreground font-mono text-xs py-2.5 px-3 min-h-[44px] border border-outline-variant hover:border-outline-strong cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  {REGION_FILTER_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {loadingCountries ? (
              <div className="h-[44px] bg-surface-container-lowest border border-outline-variant animate-pulse" aria-busy="true" />
            ) : !hasVisibleCountries && countries.length > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-surface-container-lowest border border-outline-variant text-xs font-mono">
                <span className="text-muted">No countries match current filters.</span>
                <Button variant="secondary" size="sm" onClick={handleClearFilters}>
                  Clear Filters
                </Button>
              </div>
            ) : (
              <div className="relative">
                <GlobeAltIcon
                  className="w-4 h-4 text-primary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <select
                  id={countryId}
                  value={country}
                  onChange={(e) => handleCountrySelect(e.target.value)}
                  disabled={loadingCountries || countries.length === 0}
                  className="w-full bg-surface-container-lowest text-primary font-mono text-sm py-2.5 pl-10 pr-10 min-h-[44px] border border-outline-variant hover:border-outline-strong cursor-pointer appearance-none focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
                >
                  {groupedCountries.map((group) => (
                    <optgroup key={group.region} label={group.region}>
                      {group.items.map((item) => (
                        <option key={item.code} value={item.code}>
                          {item.name} ({item.code})
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <ChevronUpDownIcon
                  className="w-4 h-4 text-muted absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
              </div>
            )}

            {quickCountries.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {quickCountries.map((item) => {
                  const active = item.code === country;
                  return (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => handleCountrySelect(item.code)}
                      disabled={loadingCountries}
                      className={`min-h-[36px] px-2.5 py-1 text-xs uppercase tracking-wider font-mono border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                        active
                          ? 'border-primary text-on-primary bg-primary font-bold'
                          : 'border-outline-variant text-muted hover:border-primary hover:text-primary'
                      }`}
                    >
                      {item.code}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <Button
            variant="success"
            size="lg"
            className="w-full lg:w-52"
            onClick={handleGenerate}
            disabled={loadingIdentity || loadingCountries || countries.length === 0}
          >
            {loadingIdentity ? 'Generating...' : identity ? 'Regenerate' : 'Generate'}
          </Button>
        </div>

        {loadingIdentity ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4" aria-busy="true">
            <div className="h-32 bg-surface-container-lowest border border-outline-variant animate-pulse" />
            <div className="h-32 bg-surface-container-lowest border border-outline-variant animate-pulse" />
          </div>
        ) : !identity ? (
          <div className="border border-dashed border-outline-variant bg-surface-container-lowest p-8 text-center space-y-2">
            <p className="text-sm font-mono text-foreground">No identity generated yet.</p>
            <p className="text-xs text-muted">Select a country above and click Generate.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="border border-outline-variant bg-surface-container-lowest p-5 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="text-xs uppercase tracking-wider text-muted font-mono">Full Name</div>
                  <div className="flex items-center gap-2.5 text-foreground font-mono text-base sm:text-lg">
                    <UserCircleIcon className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
                    <span>{identity.full_name}</span>
                  </div>
                </div>
                <div className="pt-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => copyText(identity.full_name, 'Name')}
                  >
                    <ClipboardDocumentIcon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copy Name</span>
                  </Button>
                </div>
              </div>

              <div className="border border-outline-variant bg-surface-container-lowest p-5 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="text-xs uppercase tracking-wider text-muted font-mono">Address</div>
                  <div className="flex items-start gap-2.5 text-foreground/90 font-mono text-sm leading-relaxed whitespace-pre-line">
                    <MapPinIcon className="w-5 h-5 text-primary mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{identity.address.formatted}</span>
                  </div>
                </div>
                <div className="pt-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => copyText(identity.address.formatted, 'Address')}
                  >
                    <ClipboardDocumentIcon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copy Address</span>
                  </Button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() => copyText(`${identity.full_name}\n${identity.address.formatted}`, 'Profile')}
              >
                Copy Profile
              </Button>
              <span className="text-xs font-mono text-muted truncate">
                {compactAddress(identity.address)}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

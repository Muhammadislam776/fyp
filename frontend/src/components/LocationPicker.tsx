"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";

export interface CountryOption {
  id: number;
  name: string;
  iso2: string;
}

export interface CityOption {
  id: number;
  name: string;
  countryId: number;
  state?: string;
}

export interface SelectedLocation {
  countryId: number;
  countryName: string;
  countryIso2: string;
  cityId: number;
  cityName: string;
  formatted: string;
}

interface LocationPickerProps {
  value: SelectedLocation | null;
  onChange: (value: SelectedLocation | null) => void;
  error?: string;
  disabled?: boolean;
  placeholder?: string;
  apiBaseUrl?: string;
  fetchImpl?: typeof fetch;
}

const DEFAULT_API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

function resolveApiBase(explicit?: string): string {
  if (explicit) return explicit;
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host && host !== "localhost" && host !== "127.0.0.1" && DEFAULT_API_BASE.includes("localhost")) {
      return `${window.location.protocol}//${host}:8000`;
    }
  }
  return DEFAULT_API_BASE;
}

export default function LocationPicker({
  value,
  onChange,
  error,
  disabled = false,
  placeholder = "Your Location *",
  apiBaseUrl,
  fetchImpl = fetch,
}: LocationPickerProps) {
  const effectiveApiBase = resolveApiBase(apiBaseUrl);
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const countryInputRef = useRef<HTMLInputElement>(null);
  const cityInputRef = useRef<HTMLInputElement>(null);
  const countryAbortRef = useRef<AbortController | null>(null);
  const cityAbortRef = useRef<AbortController | null>(null);
  const previewAbortRef = useRef<AbortController | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [countryQuery, setCountryQuery] = useState(value ? value.formatted : "");
  const [countries, setCountries] = useState<CountryOption[]>([]);
  const [countriesLoading, setCountriesLoading] = useState(false);
  const [countriesError, setCountriesError] = useState("");
  const [activeCountryIdx, setActiveCountryIdx] = useState(-1);
  const [previewCities, setPreviewCities] = useState<CityOption[]>([]);
  const [previewCountry, setPreviewCountry] = useState<CountryOption | null>(null);

  const [selectedCountry, setSelectedCountry] = useState<CountryOption | null>(
    value
      ? { id: value.countryId, name: value.countryName, iso2: value.countryIso2 }
      : null
  );

  const [cityQuery, setCityQuery] = useState("");
  const [cities, setCities] = useState<CityOption[]>([]);
  const [citiesLoading, setCitiesLoading] = useState(false);
  const [citiesLoadingMore, setCitiesLoadingMore] = useState(false);
  const [citiesError, setCitiesError] = useState("");
  const [cityPage, setCityPage] = useState(1);
  const [citiesHasMore, setCitiesHasMore] = useState(false);
  const [citiesTotal, setCitiesTotal] = useState(0);
  const [activeCityIdx, setActiveCityIdx] = useState(-1);

  // Sync external value changes (e.g. parent reset from non-null to null)
  const prevValueRef = useRef<SelectedLocation | null>(value);
  useEffect(() => {
    if (value) {
      setCountryQuery(value.formatted);
      setSelectedCountry({
        id: value.countryId,
        name: value.countryName,
        iso2: value.countryIso2,
      });
    } else if (prevValueRef.current !== null && !isOpen) {
      setCountryQuery("");
      setSelectedCountry(null);
    }
    prevValueRef.current = value;
  }, [value, isOpen]);

  // Close on outside click
  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        if (!value) {
          setSelectedCountry(null);
          setCountryQuery("");
        } else {
          setCountryQuery(value.formatted);
        }
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [value]);

  // Cleanup pending requests on unmount
  useEffect(() => {
    return () => {
      countryAbortRef.current?.abort();
      cityAbortRef.current?.abort();
      previewAbortRef.current?.abort();
    };
  }, []);

  const fetchPreviewCities = useCallback(
    async (country: CountryOption) => {
      previewAbortRef.current?.abort();
      const controller = new AbortController();
      previewAbortRef.current = controller;
      try {
        const res = await fetchImpl(
          `${effectiveApiBase}/api/locations/countries/${country.id}/cities/?page=1&limit=12`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = await res.json();
        const incoming: CityOption[] = Array.isArray(data.results) ? data.results : [];
        setPreviewCountry(country);
        setPreviewCities(incoming);
      } catch {
        // Ignore abort/preview errors
      }
    },
    [effectiveApiBase, fetchImpl]
  );

  const fetchCountries = useCallback(
    async (query: string) => {
      countryAbortRef.current?.abort();
      const controller = new AbortController();
      countryAbortRef.current = controller;

      setCountriesLoading(true);
      setCountriesError("");

      try {
        const params = new URLSearchParams({ limit: "10" });
        if (query.trim()) params.set("q", query.trim());
        const res = await fetchImpl(
          `${effectiveApiBase}/api/locations/countries/?${params.toString()}`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          throw new Error(`Failed to load countries (${res.status})`);
        }
        const data = await res.json();
        const list: CountryOption[] = Array.isArray(data.results) ? data.results : [];

        // If user typed "country city" (e.g. "pakistan l" or "pakistan, lah"),
        // resolve the country prefix and switch straight to filtered cities.
        const trimmed = query.trim();
        if (list.length === 0 && (trimmed.includes(",") || trimmed.includes(" "))) {
          let candidates: Array<{ countryPart: string; cityPart: string }> = [];
          if (trimmed.includes(",")) {
            const commaIdx = trimmed.indexOf(",");
            const countryPart = trimmed.slice(0, commaIdx).trim();
            const cityPart = trimmed.slice(commaIdx + 1).trim();
            if (countryPart) candidates.push({ countryPart, cityPart });
          } else {
            const words = trimmed.split(/\s+/);
            for (let i = words.length - 1; i >= 1; i--) {
              candidates.push({
                countryPart: words.slice(0, i).join(" "),
                cityPart: words.slice(i).join(" "),
              });
            }
          }

          for (const cand of candidates) {
            const cParams = new URLSearchParams({ q: cand.countryPart, limit: "5" });
            const cRes = await fetchImpl(
              `${effectiveApiBase}/api/locations/countries/?${cParams.toString()}`,
              { signal: controller.signal }
            );
            if (!cRes.ok) continue;
            const cData = await cRes.json();
            const cList: CountryOption[] = Array.isArray(cData.results) ? cData.results : [];
            if (cList.length > 0) {
              const exact =
                cList.find(
                  (c) =>
                    c.name.toLowerCase() === cand.countryPart.toLowerCase() ||
                    c.iso2.toLowerCase() === cand.countryPart.toLowerCase()
                ) || cList[0];
              setSelectedCountry(exact);
              setCityQuery(cand.cityPart);
              setCities([]);
              setCityPage(1);
              setCitiesHasMore(false);
              setCountries([]);
              setPreviewCities([]);
              setPreviewCountry(null);
              return;
            }
          }
        }

        setCountries(list);
        setActiveCountryIdx(-1);
        if (trimmed && list.length > 0) {
          void fetchPreviewCities(list[0]);
        } else {
          setPreviewCities([]);
          setPreviewCountry(null);
        }
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setCountriesError(
          err instanceof Error ? err.message : "Could not load countries."
        );
        setCountries([]);
        setPreviewCities([]);
        setPreviewCountry(null);
      } finally {
        if (countryAbortRef.current === controller) {
          setCountriesLoading(false);
        }
      }
    },
    [effectiveApiBase, fetchImpl, fetchPreviewCities]
  );

  const fetchCities = useCallback(
    async (countryId: number, query: string, page: number, append: boolean) => {
      cityAbortRef.current?.abort();
      const controller = new AbortController();
      cityAbortRef.current = controller;

      if (append) {
        setCitiesLoadingMore(true);
      } else {
        setCitiesLoading(true);
      }
      setCitiesError("");

      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: "50",
        });
        if (query.trim()) params.set("q", query.trim());

        const res = await fetchImpl(
          `${effectiveApiBase}/api/locations/countries/${countryId}/cities/?${params.toString()}`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          throw new Error(`Failed to load cities (${res.status})`);
        }
        const data = await res.json();
        const incoming: CityOption[] = Array.isArray(data.results)
          ? data.results
          : [];
        setCities((prev) => (append ? [...prev, ...incoming] : incoming));
        setCityPage(page);
        setCitiesHasMore(Boolean(data.hasMore));
        setCitiesTotal(typeof data.total === "number" ? data.total : incoming.length);
        if (!append) setActiveCityIdx(-1);
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setCitiesError(
          err instanceof Error ? err.message : "Could not load cities."
        );
        if (!append) setCities([]);
      } finally {
        if (cityAbortRef.current === controller) {
          setCitiesLoading(false);
          setCitiesLoadingMore(false);
        }
      }
    },
    [effectiveApiBase, fetchImpl]
  );

  // Debounced country search (250ms) when dropdown is open & no country locked
  useEffect(() => {
    if (!isOpen || selectedCountry) return;
    const timer = setTimeout(() => {
      fetchCountries(countryQuery);
    }, 250);
    return () => clearTimeout(timer);
  }, [isOpen, selectedCountry, countryQuery, fetchCountries]);

  // Debounced city search (250ms) when a country is selected
  useEffect(() => {
    if (!isOpen || !selectedCountry) return;
    const timer = setTimeout(() => {
      fetchCities(selectedCountry.id, cityQuery, 1, false);
    }, 250);
    return () => clearTimeout(timer);
  }, [isOpen, selectedCountry, cityQuery, fetchCities]);

  const handleSelectCountry = (country: CountryOption) => {
    setSelectedCountry(country);
    setCountryQuery(`${country.name}, `);
    setCityQuery("");
    setCities([]);
    setPreviewCities([]);
    setPreviewCountry(null);
    setCityPage(1);
    setCitiesHasMore(false);
    setActiveCityIdx(-1);
    // Keep partial selection until a city is also chosen
    onChange(null);
    setTimeout(() => cityInputRef.current?.focus(), 0);
  };

  const handleSelectCity = (city: CityOption, countryOverride?: CountryOption) => {
    const targetCountry = countryOverride || selectedCountry;
    if (!targetCountry) return;
    const formatted = `${city.name}, ${targetCountry.name}`;
    setSelectedCountry(targetCountry);
    setCountryQuery(formatted);
    setPreviewCities([]);
    setPreviewCountry(null);
    setIsOpen(false);
    onChange({
      countryId: targetCountry.id,
      countryName: targetCountry.name,
      countryIso2: targetCountry.iso2,
      cityId: city.id,
      cityName: city.name,
      formatted,
    });
  };

  const handleClear = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSelectedCountry(null);
    setCountryQuery("");
    setCityQuery("");
    setCities([]);
    setCountriesError("");
    setCitiesError("");
    onChange(null);
    setIsOpen(true);
    setTimeout(() => countryInputRef.current?.focus(), 0);
  };

  const handleCountryKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setIsOpen(false);
      return;
    }
    if (!isOpen) {
      if (e.key === "ArrowDown") {
        setIsOpen(true);
      }
      return;
    }
    if (selectedCountry) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveCountryIdx((prev) =>
        countries.length > 0 ? (prev + 1) % countries.length : -1
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveCountryIdx((prev) =>
        countries.length > 0 ? (prev <= 0 ? countries.length - 1 : prev - 1) : -1
      );
    } else if (e.key === "Enter" && activeCountryIdx >= 0 && countries[activeCountryIdx]) {
      e.preventDefault();
      handleSelectCountry(countries[activeCountryIdx]);
    }
  };

  const handleCityKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setIsOpen(false);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveCityIdx((prev) =>
        cities.length > 0 ? (prev + 1) % cities.length : -1
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveCityIdx((prev) =>
        cities.length > 0 ? (prev <= 0 ? cities.length - 1 : prev - 1) : -1
      );
    } else if (e.key === "Enter" && activeCityIdx >= 0 && cities[activeCityIdx]) {
      e.preventDefault();
      handleSelectCity(cities[activeCityIdx]);
    }
  };

  const handleCityListScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (!selectedCountry || !citiesHasMore || citiesLoading || citiesLoadingMore) {
      return;
    }
    const el = e.currentTarget;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 40) {
      fetchCities(selectedCountry.id, cityQuery, cityPage + 1, true);
    }
  };

  const activeDescendant = !selectedCountry
    ? activeCountryIdx >= 0
      ? `${listboxId}-country-${activeCountryIdx}`
      : undefined
    : activeCityIdx >= 0
    ? `${listboxId}-city-${activeCityIdx}`
    : undefined;

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <input
          ref={countryInputRef}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={activeDescendant}
          aria-label="Your Location"
          disabled={disabled}
          value={countryQuery}
          onFocus={() => {
            if (disabled) return;
            setIsOpen(true);
            if (value) {
              setSelectedCountry({
                id: value.countryId,
                name: value.countryName,
                iso2: value.countryIso2,
              });
            }
          }}
          onChange={(e) => {
            const next = e.target.value;
            setCountryQuery(next);
            setIsOpen(true);

            if (
              selectedCountry &&
              !value &&
              next.toLowerCase().startsWith(selectedCountry.name.toLowerCase())
            ) {
              const remainder = next
                .slice(selectedCountry.name.length)
                .replace(/^[\s,]+/, "");
              setCityQuery(remainder);
              return;
            }

            if (selectedCountry || value) {
              setSelectedCountry(null);
              setCities([]);
              setCityQuery("");
              onChange(null);
            }
          }}
          onKeyDown={handleCountryKeyDown}
          placeholder={placeholder}
          className={`w-full px-4 py-3 pr-10 rounded-xl bg-slate-50 dark:bg-[#131c2d] border ${
            error
              ? "border-red-500"
              : isOpen
              ? "border-sky-500"
              : "border-slate-300 dark:border-slate-700/80"
          } text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-sky-500 transition-colors`}
        />

        {(countryQuery || value || selectedCountry) && !disabled && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear location"
            className="absolute right-3 p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors cursor-pointer"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        )}
      </div>

      {error && <p className="text-[11px] text-red-500 mt-1 ml-1">{error}</p>}

      {isOpen && (
        <div
          id={listboxId}
          role="region"
          aria-label={selectedCountry ? "City selection" : "Country selection"}
          className="absolute left-0 right-0 z-50 mt-1.5 rounded-xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700/90 shadow-2xl overflow-hidden"
        >
          {!selectedCountry ? (
            <div>
              <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Step 1: Select a country
              </div>

              {countriesLoading && (
                <div className="px-4 py-4 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                  <span className="w-3.5 h-3.5 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
                  Searching countries...
                </div>
              )}

              {!countriesLoading && countriesError && (
                <div className="px-4 py-3 text-xs text-red-500 flex items-center justify-between gap-2">
                  <span>{countriesError}</span>
                  <button
                    type="button"
                    onClick={() => fetchCountries(countryQuery)}
                    className="px-2.5 py-1 rounded-md bg-sky-500/15 text-sky-400 hover:bg-sky-500/25 font-medium cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}

              {!countriesLoading && !countriesError && countries.length === 0 && (
                <div className="px-4 py-4 text-xs text-slate-500 dark:text-slate-400">
                  No countries found.
                </div>
              )}

              {!countriesLoading && !countriesError && countries.length > 0 && (
                <div className="max-h-72 overflow-y-auto divide-y divide-[#DDD0CB] dark:divide-[#22324A]">
                  <ul role="listbox" className="py-1">
                    {countries.map((country, idx) => (
                      <li
                        key={country.id}
                        id={`${listboxId}-country-${idx}`}
                        role="option"
                        aria-selected={idx === activeCountryIdx}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectCountry(country);
                        }}
                        className={`px-3.5 py-2.5 text-xs sm:text-sm flex items-center justify-between cursor-pointer transition-colors ${
                          idx === activeCountryIdx
                            ? "bg-[#234E4B]/10 text-[#234E4B] dark:bg-[#0E8A85]/25 dark:text-white font-semibold"
                            : "text-[#234E4B] dark:text-slate-200 hover:bg-[#F3ECE9] dark:hover:bg-[#1A273D]"
                        }`}
                      >
                        <span className="truncate font-medium">{country.name}</span>
                        <span className="ml-2 flex items-center gap-1.5 shrink-0">
                          <span className="px-1.5 py-0.5 rounded bg-[#EAE0DC] dark:bg-slate-800 text-[10px] font-semibold text-[#234E4B] dark:text-slate-300">
                            {country.iso2}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>

                  {previewCountry && previewCities.length > 0 && (
                    <div className="bg-[#FAF6F4] dark:bg-[#0F1F33]/60 py-1.5">
                      <div className="px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#5A827F] dark:text-slate-400">
                        Cities in {previewCountry.name}
                      </div>
                      {previewCities.map((city) => (
                        <button
                          key={`preview-${city.id}`}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectCity(city, previewCountry);
                          }}
                          className="w-full px-3.5 py-2 text-left text-xs sm:text-sm flex items-center justify-between gap-2 text-[#234E4B] dark:text-slate-200 hover:bg-[#EAE0DC]/70 dark:hover:bg-[#1A273D] transition-colors cursor-pointer"
                        >
                          <span className="truncate font-medium">
                            {city.name}, <span className="text-[#5A827F] dark:text-slate-400 font-normal">{previewCountry.name}</span>
                          </span>
                          {city.state && (
                            <span className="text-[10px] text-[#5A827F] dark:text-slate-400 truncate max-w-[40%]">
                              {city.state}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div>
              <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50 dark:bg-[#131c2d]">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 truncate">
                    {selectedCountry.name}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-[10px] font-semibold text-sky-500">
                    {selectedCountry.iso2}
                  </span>
                  {citiesTotal > 0 && (
                    <span className="text-[10px] text-slate-400 hidden sm:inline">
                      ({citiesTotal.toLocaleString()} cities)
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleClear()}
                  className="text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline shrink-0 cursor-pointer"
                >
                  Change country
                </button>
              </div>

              <div className="p-2 border-b border-slate-200 dark:border-slate-800">
                <input
                  ref={cityInputRef}
                  type="text"
                  role="combobox"
                  aria-expanded={isOpen}
                  aria-controls={`${listboxId}-cities`}
                  aria-activedescendant={activeDescendant}
                  aria-label={`Filter cities in ${selectedCountry.name}`}
                  value={cityQuery}
                  onChange={(e) => setCityQuery(e.target.value)}
                  onKeyDown={handleCityKeyDown}
                  placeholder={`Type to filter cities in ${selectedCountry.name}...`}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#131c2d] border border-slate-300 dark:border-slate-700/80 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-sky-500"
                />
              </div>

              {citiesLoading && (
                <div className="px-4 py-4 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                  <span className="w-3.5 h-3.5 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
                  Loading cities...
                </div>
              )}

              {!citiesLoading && citiesError && (
                <div className="px-4 py-3 text-xs text-red-500 flex items-center justify-between gap-2">
                  <span>{citiesError}</span>
                  <button
                    type="button"
                    onClick={() =>
                      fetchCities(selectedCountry.id, cityQuery, 1, false)
                    }
                    className="px-2.5 py-1 rounded-md bg-sky-500/15 text-sky-400 hover:bg-sky-500/25 font-medium cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}

              {!citiesLoading && !citiesError && cities.length === 0 && (
                <div className="px-4 py-4 text-xs text-slate-500 dark:text-slate-400">
                  No cities found.
                </div>
              )}

              {!citiesLoading && !citiesError && cities.length > 0 && (
                <div
                  id={`${listboxId}-cities`}
                  role="listbox"
                  aria-label={`Cities in ${selectedCountry.name}`}
                  onScroll={handleCityListScroll}
                  className="max-h-56 overflow-y-auto py-1"
                >
                  {cities.map((city, idx) => (
                    <div
                      key={city.id}
                      id={`${listboxId}-city-${idx}`}
                      role="option"
                      aria-selected={value?.cityId === city.id || idx === activeCityIdx}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectCity(city);
                      }}
                      className={`px-3.5 py-2 text-xs sm:text-sm flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        idx === activeCityIdx || value?.cityId === city.id
                          ? "bg-sky-500/20 text-sky-600 dark:text-sky-300"
                          : "text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1e293b]"
                      }`}
                    >
                      <span className="truncate">{city.name}</span>
                      {city.state && (
                        <span className="text-[11px] text-slate-400 truncate max-w-[45%]">
                          {city.state}
                        </span>
                      )}
                    </div>
                  ))}

                  {citiesHasMore && (
                    <div className="px-3 py-2 border-t border-slate-200 dark:border-slate-800 text-center">
                      <button
                        type="button"
                        disabled={citiesLoadingMore}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          fetchCities(
                            selectedCountry.id,
                            cityQuery,
                            cityPage + 1,
                            true
                          );
                        }}
                        className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline disabled:opacity-50 cursor-pointer"
                      >
                        {citiesLoadingMore ? "Loading more..." : "Load more cities"}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

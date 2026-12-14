import React from "react";
import { describe, expect, it, vi, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import LocationPicker, { type SelectedLocation } from "./LocationPicker";

afterEach(() => {
  cleanup();
});

describe("LocationPicker", () => {
  it("searches countries, loads cities on selection, filters cities, and emits City, Country", async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/locations/countries/?")) {
        return new Response(
          JSON.stringify({
            results: [{ id: 167, name: "Pakistan", iso2: "PK" }],
            count: 1,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (url.includes("/api/locations/countries/167/cities/")) {
        const parsed = new URL(url, "http://localhost");
        const q = parsed.searchParams.get("q") || "";
        const allCities = [
          { id: 1, name: "Islamabad", countryId: 167, state: "Islamabad" },
          { id: 2, name: "Karachi", countryId: 167, state: "Sindh" },
          { id: 3, name: "Lahore", countryId: 167, state: "Punjab" },
        ];
        const filtered = q
          ? allCities.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()))
          : allCities;
        return new Response(
          JSON.stringify({
            country: { id: 167, name: "Pakistan", iso2: "PK" },
            results: filtered,
            page: 1,
            limit: 50,
            total: filtered.length,
            hasMore: false,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      return new Response("Not found", { status: 404 });
    }) as unknown as typeof fetch;

    const handleChange = vi.fn<(loc: SelectedLocation | null) => void>();

    render(
      <LocationPicker
        value={null}
        onChange={handleChange}
        apiBaseUrl="http://localhost:8000"
        fetchImpl={mockFetch}
      />
    );

    const input = screen.getByRole("combobox", { name: /your location/i });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "pak" } });

    const pakistanOption = await screen.findByRole("option", { name: /pakistan/i });
    fireEvent.mouseDown(pakistanOption);

    await waitFor(() => {
      expect(screen.getByRole("option", { name: /karachi/i })).toBeInTheDocument();
      expect(screen.getByRole("option", { name: /lahore/i })).toBeInTheDocument();
    });

    const cityFilter = screen.getByRole("combobox", {
      name: /filter cities in pakistan/i,
    });
    fireEvent.change(cityFilter, { target: { value: "lah" } });

    await waitFor(() => {
      expect(screen.queryByRole("option", { name: /karachi/i })).not.toBeInTheDocument();
      expect(screen.getByRole("option", { name: /lahore/i })).toBeInTheDocument();
    });

    fireEvent.mouseDown(screen.getByRole("option", { name: /lahore/i }));

    expect(handleChange).toHaveBeenLastCalledWith({
      countryId: 167,
      countryName: "Pakistan",
      countryIso2: "PK",
      cityId: 3,
      cityName: "Lahore",
      formatted: "Lahore, Pakistan",
    });
    expect(input).toHaveValue("Lahore, Pakistan");
  });

  it("supports typing country + city prefix directly (e.g. 'pakistan l') in the main input", async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/locations/countries/?")) {
        const parsed = new URL(url, "http://localhost");
        const q = (parsed.searchParams.get("q") || "").toLowerCase();
        if (q === "pakistan") {
          return new Response(
            JSON.stringify({
              results: [{ id: 167, name: "Pakistan", iso2: "PK" }],
              count: 1,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        }
        return new Response(JSON.stringify({ results: [], count: 0 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      if (url.includes("/api/locations/countries/167/cities/")) {
        const parsed = new URL(url, "http://localhost");
        const q = (parsed.searchParams.get("q") || "").toLowerCase();
        const cities = [
          { id: 3, name: "Lahore", countryId: 167, state: "Punjab" },
          { id: 4, name: "Larkana", countryId: 167, state: "Sindh" },
        ].filter((c) => c.name.toLowerCase().startsWith(q));
        return new Response(
          JSON.stringify({
            country: { id: 167, name: "Pakistan", iso2: "PK" },
            results: cities,
            page: 1,
            limit: 50,
            total: cities.length,
            hasMore: false,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      return new Response("Not found", { status: 404 });
    }) as unknown as typeof fetch;

    const handleChange = vi.fn<(loc: SelectedLocation | null) => void>();
    render(
      <LocationPicker
        value={null}
        onChange={handleChange}
        apiBaseUrl="http://localhost:8000"
        fetchImpl={mockFetch}
      />
    );

    const input = screen.getByRole("combobox", { name: /your location/i });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "pakistan l" } });

    await waitFor(() => {
      expect(screen.getByRole("option", { name: /lahore/i })).toBeInTheDocument();
      expect(screen.getByRole("option", { name: /larkana/i })).toBeInTheDocument();
    });

    fireEvent.mouseDown(screen.getByRole("option", { name: /lahore/i }));
    expect(handleChange).toHaveBeenLastCalledWith({
      countryId: 167,
      countryName: "Pakistan",
      countryIso2: "PK",
      cityId: 3,
      cityName: "Lahore",
      formatted: "Lahore, Pakistan",
    });
  });
});

import json
from decimal import Decimal, InvalidOperation
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import transaction

from jobs.models import City, Country

COMMON_COUNTRY_ALIASES = {
    "US": "USA, US, America, United States of America",
    "GB": "UK, GB, Great Britain, Britain, England",
    "AE": "UAE, Emirates",
    "SA": "KSA, Saudi",
    "PK": "PK, Pak",
    "IN": "IN, Bharat",
    "CN": "CN, PRC",
    "KR": "South Korea, ROK",
    "RU": "RU, Russian Federation",
    "DE": "DE, Deutschland",
    "TR": "TR, Turkiye",
}


def _to_decimal(val):
    if val is None or val == "":
        return None
    try:
        return Decimal(str(val)).quantize(Decimal("0.0000001"))
    except (InvalidOperation, ValueError):
        return None


class Command(BaseCommand):
    help = "Idempotently seed all countries and cities from backend/seeds/ into PostgreSQL."

    def add_arguments(self, parser):
        parser.add_argument(
            "--seeds-dir",
            default=str(Path(settings.BASE_DIR) / "seeds"),
            help="Directory containing countries.json and cities.json",
        )

    def handle(self, *args, **options):
        seeds_dir = Path(options["seeds_dir"])
        countries_path = seeds_dir / "countries.json"
        cities_path = seeds_dir / "cities.json"

        if not countries_path.exists() or not cities_path.exists():
            raise FileNotFoundError(
                f"Seed files not found in {seeds_dir}. Expected countries.json and cities.json."
            )

        with countries_path.open("r", encoding="utf-8") as f:
            countries_raw = json.load(f)
        with cities_path.open("r", encoding="utf-8") as f:
            cities_raw = json.load(f)

        with transaction.atomic():
            existing_countries = {c.iso2: c for c in Country.objects.all()}
            to_create = []
            to_update = []

            for item in countries_raw:
                iso2 = (item.get("iso2") or "").strip().upper()
                name = (item.get("name") or "").strip()
                if not iso2 or not name:
                    continue
                iso3 = (item.get("iso3") or "").strip().upper()[:3]
                phone_code = str(item.get("phone_code") or "").strip()[:32]
                aliases = COMMON_COUNTRY_ALIASES.get(iso2, "")

                if iso2 in existing_countries:
                    obj = existing_countries[iso2]
                    if (
                        obj.name != name
                        or obj.iso3 != iso3
                        or obj.phone_code != phone_code
                        or obj.aliases != aliases
                    ):
                        obj.name = name
                        obj.iso3 = iso3
                        obj.phone_code = phone_code
                        obj.aliases = aliases
                        to_update.append(obj)
                else:
                    to_create.append(
                        Country(
                            name=name,
                            iso2=iso2,
                            iso3=iso3,
                            phone_code=phone_code,
                            aliases=aliases,
                        )
                    )

            if to_create:
                Country.objects.bulk_create(to_create, batch_size=500, ignore_conflicts=True)
            if to_update:
                Country.objects.bulk_update(
                    to_update, ["name", "iso3", "phone_code", "aliases"], batch_size=500
                )

            country_by_iso2 = {c.iso2: c for c in Country.objects.all()}
            existing_city_keys = set(
                City.objects.values_list("country_id", "name", "state")
            )

            city_objects = []
            seen_keys = set(existing_city_keys)

            for item in cities_raw:
                iso2 = (item.get("country_iso2") or "").strip().upper()
                country = country_by_iso2.get(iso2)
                if not country:
                    continue
                name = (item.get("name") or "").strip()[:150]
                if not name:
                    continue
                state = (item.get("state") or "").strip()[:150]
                key = (country.id, name, state)
                if key in seen_keys:
                    continue
                seen_keys.add(key)

                city_objects.append(
                    City(
                        name=name,
                        country=country,
                        state=state,
                        latitude=_to_decimal(item.get("latitude")),
                        longitude=_to_decimal(item.get("longitude")),
                    )
                )

            if city_objects:
                City.objects.bulk_create(city_objects, batch_size=5000, ignore_conflicts=True)

        self.stdout.write(
            self.style.SUCCESS(
                f"Locations seeded successfully. Countries: {Country.objects.count()}, Cities: {City.objects.count()}"
            )
        )

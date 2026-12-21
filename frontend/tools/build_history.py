"""Build the WDI pre-2000 supplement for the exploration views only.

Source: World Bank World Development Indicators, API source 2.
Each indicator page (https://data.worldbank.org/indicator/{code}) lists its
providers and license. Annual values are reported against present-day maps.
"""
from pathlib import Path
import json
from urllib.request import urlopen


OUT = Path(__file__).resolve().parents[1] / "globe_assets" / "history.json"
INDICATORS = {"pop": "SP.POP.TOTL", "gdp": "NY.GDP.MKTP.CD",
              "pc": "NY.GDP.PCAP.CD", "le": "SP.DYN.LE00.IN"}
FIRST, LAST = 1960, 1999


def main():
    countries, updated = {}, {}
    for key, code in INDICATORS.items():
        url = (f"https://api.worldbank.org/v2/country/all/indicator/{code}"
               f"?format=json&per_page=20000&date={FIRST}:{LAST}")
        with urlopen(url, timeout=50) as response:
            meta, rows = json.load(response)
        if meta["pages"] != 1 or len(rows) != meta["total"] or meta["sourceid"] != "2":
            raise ValueError(f"Unexpected response for {code}: {meta}")
        updated[key] = meta["lastupdated"]
        for row in rows:
            iso, index = row["countryiso3code"], int(row["date"]) - FIRST
            if not iso or row["value"] is None:
                continue
            if not 0 <= index <= LAST - FIRST or row["indicator"]["id"] != code:
                raise ValueError(f"Unexpected row for {iso} {code}")
            series = countries.setdefault(iso, {}).setdefault(key, [None] * (LAST - FIRST + 1))
            series[index] = row["value"]
        if not all(v is not None for v in countries["WLD"][key]):
            raise ValueError(f"Incomplete global series for {code}")
        print(code, sum(key in r for r in countries.values()), updated[key])
    doc = {"first": FIRST, "last": LAST, "series": INDICATORS, "updated": updated,
           "source": "World Bank WDI", "countries": countries}
    tmp = OUT.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(doc, separators=(",", ":"), sort_keys=True, allow_nan=False),
                   encoding="utf-8")
    tmp.replace(OUT)


if __name__ == "__main__":
    main()

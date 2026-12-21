"""Generate the ORBIS annual merchandise-flow layer from the IMF's public SDMX API.

Source: International Monetary Fund, International Trade in Goods (by partner
country), https://data.imf.org/Datasets/IMTS, accessed 2026-12-21.
Source terms: https://www.imf.org/en/About/copyright-and-terms

Run python frontend/tools/build_bilateral.py --year 2025, then rebuild the globe.
Pass --xml file.xml [file2.xml ...] to reuse the original SDMX 2.1 response or
disjoint reporter batches. Subsequent IMF revisions can change historical values.
"""
import argparse
from decimal import Decimal
import json
from pathlib import Path
import re
from urllib.request import urlopen
from xml.etree import ElementTree as ET

ASSET = Path(__file__).resolve().parents[1] / "globe_assets" / "bilateral.json"
SOURCE = "https://data.imf.org/Datasets/IMTS"
API = ("https://api.imf.org/external/sdmx/2.1/data/IMF.STA,IMTS,1.0.0/"
       ".XG_FOB_USD..A?startPeriod={year}&endPeriod={year}&detail=dataonly")


def country(code):
    # IMF region/group identifiers include digits. Keep only individual economies.
    if not re.fullmatch("[A-Z]{3}", code):
        return None
    return {"WBG": "PSE", "KOS": "XKX"}.get(code, code)


def read_flows(stream, year, values):
    for _, series in ET.iterparse(stream):
        if series.tag != "Series":
            continue
        if series.get("INDICATOR") != "XG_FOB_USD" or series.get("FREQUENCY") != "A":
            raise ValueError("Expected annual exports of goods, FOB, USD")
        a = country(series.attrib["COUNTRY"])
        b = country(series.attrib["COUNTERPART_COUNTRY"])
        if a and b and a != b:
            for obs in series.findall("Obs"):
                if obs.get("TIME_PERIOD") != str(year):
                    raise ValueError("Unexpected observation year")
                if not obs.get("OBS_VALUE"):
                    continue
                # This IMF series returns actual current USD, not millions of USD.
                usd = round(Decimal(obs.attrib["OBS_VALUE"]))
                if usd > 0:
                    if (a, b) in values:
                        raise ValueError(f"Duplicate flow: {a} to {b}")
                    values[a, b] = usd
        series.clear()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--year", type=int, default=2025)
    parser.add_argument("--xml", nargs="+", type=Path)
    args = parser.parse_args()
    values = {}
    if args.xml:
        for path in args.xml:
            with path.open("rb") as stream:
                read_flows(stream, args.year, values)
    else:
        with urlopen(API.format(year=args.year), timeout=120) as stream:
            read_flows(stream, args.year, values)

    origins = {a for a, b in values}
    destinations = {b for a, b in values}
    if min(len(origins), len(destinations)) < 150 or len(values) < 10000:
        raise ValueError("Insufficient global coverage. Keeping the previous asset.")
    payload = {
        "year": args.year,
        "source": "IMF IMTS",
        "url": SOURCE,
        "note": "货物出口离岸价（现价美元）· 进口按伙伴出口额估算，缺报不计",
        "rows": [[a, b, values[a, b]] for a, b in sorted(values)],
    }
    tmp = ASSET.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    tmp.replace(ASSET)
    print(f"{args.year}: {len(origins)} origins, {len(destinations)} destinations, "
          f"{len(values)} directed pairs")


if __name__ == "__main__":
    main()

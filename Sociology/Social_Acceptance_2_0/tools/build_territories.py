"""Build web/geo/territories.json: territory names of the SOURCE field -> country polygon.

The territory field is free text (countries, states, cities, projects, seas,
supranational groups). The map is a country-level choropleth, so each name is
assigned to ONE country of web/geo/countries-110m.json (Natural Earth, via
world-atlas). Names that are not a single country (seas, continents, unions,
ambiguous place names) map to null and are listed under the map as "not placed".
This table is an interpretation by the dashboard; review it when territories change.

Usage: python tools/build_territories.py   (after tools/export_dashboard.py)
"""
import json
from pathlib import Path

P = Path(__file__).resolve().parent.parent / "web"
US, UK, CA, AU, DE, IT, ES, GR, PL, FR = ("United States of America", "United Kingdom", "Canada", "Australia", "Germany",
                                          "Italy", "Spain", "Greece", "Poland", "France")
MAP = {
    # countries whose name differs from the atlas
    "United States": US, "Korea": "South Korea", "Republic of Ireland": "Ireland", "Turkiye": "Turkey",
    "The Netherlands": "Netherlands", "North Macedonia": "Macedonia", "Great Britain": UK, "Scotland": UK,
    "Dutch North Sea": "Netherlands",
    # United States
    "Block Island": US, "California": US, "Massachusetts": US, "Washington": US, "Maine": US, "Texas": US, "Louisiana": US,
    "Florida": US, "North Dakota": US, "Rhode Island": US, "Michigan": US, "Northeast United States": US, "Houston": US,
    "US East Coast": US, "Washington State": US, "Washington state": US, "Oregon": US, "Colorado": US, "Illinois": US,
    "Maryland": US, "Delaware": US, "Upstate New York": US, "O'ahu": US, "Saline County": US, "Burlington": US, "Frio": US,
    # Canada
    "British Columbia": CA, "Saskatchewan": CA, "Alberta": CA, "Ontario": CA, "Quebec": CA, "Nunavik": CA, "Estevan": CA,
    "Swift Current": CA, "Regina": CA, "Saskatoon": CA, "Weyburn": CA,
    # Australia
    "South Australia": AU, "Victoria": AU, "Riverina-Murray": AU, "Melbourne": AU, "Bruny Island": AU,
    # United Kingdom
    "Liverpool": UK, "Southwest UK": UK, "Islay": UK, "Southampton": UK, "Strangford Lough": UK, "Cornwall": UK,
    # Germany, Italy, Spain, Greece, Poland, others in Europe
    "Bavaria": DE, "Baden-Wuerttemberg": DE, "Lower Saxony": DE, "Hamburg": DE,
    "Reggio Calabria": IT, "Cagliari": IT, "Manfredonia": IT, "Rome": IT, "Southern Italy": IT, "Sasso di Castalda": IT,
    "Arcos de la Frontera": ES, "Jaén": ES, "Jaen": ES,
    "Crete": GR, "Western Macedonia": GR, "Tilos": GR,
    "West Pomerania": PL, "Łódzkie Region": PL, "Turoszow Basin": PL,
    "Flanders": "Belgium", "Upper Austria": "Austria", "Vienna": "Austria", "Zurich": "Switzerland",
    "Western Switzerland": "Switzerland", "Knonauer Amt": "Switzerland", "Groningen": "Netherlands", "K12-B": "Netherlands",
    "Helsinki": "Finland", "Northern Sweden": "Sweden", "Barroso": "Portugal", "Somogy County": "Hungary",
    "Sleipner West": "Norway", "Snohvit": "Norway", "Norwegian Continental Shelf": "Norway",
    # elsewhere
    "Izmir": "Turkey", "Temuco": "Chile", "Padre Las Casas": "Chile", "Nezahualcoyotl": "Mexico", "Michoacan": "Mexico",
    "Golestan": "Iran", "Guilan": "Iran", "Tehran": "Iran", "Southern coast of Iran": "Iran",
    "Galinhos": "Brazil", "Sao Paulo": "Brazil", "Shandong": "China", "Guangzhou": "China",
    "Bihar": "India", "Uttar Pradesh": "India", "In Salah": "Algeria", "Nagaoka": "Japan", "Kyoto": "Japan",
    "Gumelar District": "Indonesia", "Western Cape": "South Africa", "Reunion Island": None,
}
# Not one country: seas, continents, unions and groupings, islands/territories absent from the 110 m atlas,
# and names that are ambiguous without more context (e.g. Georgia: country or US state).
UNPLACED = {"Europe", "European Union", "Southeast Asia", "OECD countries", "Nordic countries", "Mediterranean area",
            "Nordic-Baltic energy region", "Africa", "Sub-Saharan Africa", "ASEAN", "North Sea", "Bay of Biscay",
            "Aegean Sea islands", "Upper Rhine region", "Georgia", "Hong Kong", "Faroe Islands", "Bermuda", "Guernsey", "Malta",
            "Reunion Island"}


def main() -> None:
    data = json.loads((P / "data.json").read_text(encoding="utf-8"))
    atlas = json.loads((P / "geo" / "countries-110m.json").read_text(encoding="utf-8"))
    countries = {g["properties"]["name"] for g in atlas["objects"]["countries"]["geometries"]}
    names = sorted({g for s in data["studies"] for g in s["geo"]})
    out, unknown = {}, []
    for n in names:
        if n in UNPLACED:
            out[n] = None
        elif n in MAP and MAP[n]:
            out[n] = MAP[n]
        elif n in countries:
            out[n] = n
        else:
            out[n] = None
            unknown.append(n)
    bad = sorted({v for v in out.values() if v and v not in countries})
    assert not bad, f"not in the atlas: {bad}"
    (P / "geo" / "territories.json").write_text(json.dumps(out, ensure_ascii=False, indent=0, sort_keys=True), encoding="utf-8")
    placed = sum(1 for v in out.values() if v)
    print(f"{len(out)} territories: {placed} placed on {len(set(filter(None, out.values())))} countries, {len(out) - placed} not placed")
    if unknown:
        print("not classified (left unplaced):", unknown)


if __name__ == "__main__":
    main()

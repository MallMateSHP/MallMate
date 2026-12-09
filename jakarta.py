import json
from math import atan2, cos, degrees, radians
import re
from urllib.parse import urlencode, urlsplit

from mall_map import digest, field, number
from schematic import floor_shape, footprint_shape


def web_url(value):
    return value if isinstance(value, str) and urlsplit(value).scheme == "https" else None


def maps_link(lat, lng):
    return "https://www.google.com/maps/search/?" + urlencode({"api": 1, "query": f"{lat},{lng}"})


COMPASS = ("North", "Northeast", "East", "Southeast", "South", "Southwest", "West", "Northwest")


def compass_direction(point, reference):
    if not point:
        return None
    north = point["latitude"] - reference["lat"]
    east = (point["longitude"] - reference["lng"]) * cos(radians(reference["lat"]))
    if north or east:
        return COMPASS[int((degrees(atan2(east, north)) + 22.5) % 360 // 45)]
    return None


def lobby_compass(name, point, reference):
    if re.search(r"(?:^|[^a-z])(?:lobby|lobi)(?:[^a-z]|$)", name, re.IGNORECASE):
        return compass_direction(point, reference)
    return None


def entrance_labels(points, reference):
    directional = {}
    by_direction = {}
    for item in points:
        if item["category"] != "entrance" or item["name"].strip().casefold() != "unnamed mapped entrance":
            continue
        direction = compass_direction(item.get("point"), reference)
        if direction:
            by_direction.setdefault(direction, []).append(item["access_id"])
    for direction, ids in by_direction.items():
        for index, access_id in enumerate(ids, start=1):
            suffix = str(index) if len(ids) > 1 else ""
            name = " ".join(filter(None, [direction, "Entrance", suffix]))
            directional[access_id] = {"name": name, "direction": direction, "entranceNumber": suffix}
    return directional


def map_position(point, map_info, unit):
    if not point or not map_info:
        return {}
    x, y = point.get("x"), point.get("y")
    if not all(type(n) in (float, int) for n in (x, y)):
        return {}
    if unit == "native_svg_user_units" and (box := map_info["asset"].get("view_box")):
        x, y = (x - box[0]) / box[2], (y - box[1]) / box[3]
    elif unit == "viewer_unit" and (frame := map_info.get("canvas")):
        x, y = x / frame["width"], y / frame["height"]
    elif unit != "frame_fraction":
        return {}
    return {"x": 100 * x, "y": 100 * y} if number(x, 0, 1) and number(y, 0, 1) else {}


def geographic_projection(points, latitude, span):
    stretch = cos(radians(latitude))
    points = [(lng * stretch, lat) for lng, lat in points]
    west, east = min(x for x, _ in points), max(x for x, _ in points)
    south, north = min(y for _, y in points), max(y for _, y in points)
    scale = span / (max(east - west, north - south) or 1)
    center_x, center_y = (west + east) / 2, (north + south) / 2

    def project(lng, lat):
        return 50 + (lng * stretch - center_x) * scale, 50 - (lat - center_y) * scale

    return project


def footprint_projection(footprints, latitude):
    project = geographic_projection((point for ring in footprints for point in ring), latitude, 90)
    return footprint_shape([[project(lng, lat) for lng, lat in ring] for ring in footprints]), project


def add_floor_shapes(floors, footprints, geographic, latitude, wing_footprints):
    campus = footprint_projection(footprints, latitude) if footprints else None
    wings = {name: footprint_projection([ring], latitude) for name, ring in wing_footprints.items()}

    for floor in floors.values():
        footprint = wings.get(section_key(floor["section"]), campus)
        if any("x" in place for place in floor["places"]):
            floor["shape"] = floor_shape(floor["places"])
            floor["coordinateSource"] = "indoor"
        elif footprint:
            outline, project = footprint
            floor["shape"] = outline
            floor["ratio"] = 1
            floor["coordinateSource"] = "footprint"
            for place in floor["places"]:
                geo = geographic.get(place["id"])
                if floor["label"] and geo:
                    x, y = project(geo["longitude"], geo["latitude"])
                    if 0 <= x <= 100 and 0 <= y <= 100:
                        place.update(x=x, y=y, coordinateSource="geographic")
                        floor["coordinateSource"] = "geographic"
        else:
            floor["shape"] = []


def kota_plan_unit(unit, floor):
    code = re.sub(r"[\s-]", "", unit.upper())
    prefix, printed = {"LG": ("LG", "L"), "G": ("GF", "G"), "UG": ("UG", "U"),
                       "1st": ("L1", "1"), "2nd": ("L2", "2")}.get(floor, ("", ""))
    match = re.fullmatch(rf"({prefix})(\d{{1,3}}[A-Z]?)", code) if prefix else None
    return printed + match[2] if match else code


def kota_unit_codes(unit, floor):
    codes = []
    prefix = ""
    # Directory codes may list several units or spell out only the first prefix.
    unit = re.sub(r"\b(LG|GF|UG|L1|L2|FSU|FSG)\s*-\s*(?=\d)", r"\1", unit.upper())
    for part in re.split(r"[,/&]|(?<=\d[A-Z])-(?=\d)|(?<=\d)-(?=\d)", unit):
        token = part.strip()
        match = re.fullmatch(r"(\d{1,3}[A-Z]?)", token)
        code = kota_plan_unit(prefix + token if match else token, floor)
        codes.append(code)
        if match is None:
            prefix = re.sub(r"\d{1,3}[A-Z]?$", "", token.replace("-", "").replace(" ", ""))
    return codes


def corridor_tiles(rows):
    """Merge consecutive walkable cells into horizontal runs for rendering."""
    return {"size": len(rows), "runs": [[run.start(), y, run.end() - run.start()]
            for y, row in enumerate(rows) for run in re.finditer(r"1+", row)]}


CENTRAL_PARK_LIFT_BANKS = {"east lift", "west lift", "panoramic lift", "lift (central park 2)"}


def section_key(section):
    return re.sub(r"[\s-]+", "", (section or "").casefold())


def project_geographic(geo, frame):
    west, south, east, north = frame
    x = (geo["longitude"] - west) / (east - west)
    y = (north - geo["latitude"]) / (north - south)
    return {"x": 100 * x, "y": 100 * y, "coordinateSource": "geographic"} if number(x, 0, 1) and number(y, 0, 1) else {}


def geographic_directory_map(mall, places):
    if not mall["footprints"] or not any(place.get("geographic") and "x" not in place for place in places):
        return None
    shape, project = footprint_projection(mall["footprints"], mall["latitude"])
    positions = {}
    for place in places:
        if point := place.get("geographic"):
            x, y = project(point["longitude"], point["latitude"])
            if number(x, 0, 100) and number(y, 0, 100):
                positions[place["id"]] = {"x": x, "y": y, "coordinateSource": "geographic"}
    if any(place["id"] in positions and "x" not in place for place in places):
        return {"shape": shape, "ratio": 1, "coordinateSource": "geographic", "positions": positions}
    return None


def add_reference_floor_plans(mall, data_dir):
    path = data_dir / "mallmate-per-mall" / mall["id"] / "floor-plans.json"
    if not path.exists():
        return
    data = json.loads(path.read_bytes())
    lift_banks = {(floor, name): bank["id"] for bank in data.get("liftBanks", [])
                  for floor, name in bank["landings"].items()}
    lobby_directions = {place["name"]: place["compass"] for place in mall["access"] if place["compass"]}
    combined_floors = {}
    pages = {}
    for plan in data["plans"]:
        label = plan["floors"][0]
        section = section_key(plan.get("section"))
        sections = {section, *(section_key(name) for name in plan.get("mergeSections", []))}
        floor = mall["floors"].get(plan.get("floorId"))
        if floor is None:
            floor = next((item for item in mall["floors"].values()
                          if item["label"] == label and section_key(item["section"]) == section), None)
        if floor is None:
            floor = next((item for item in mall["floors"].values()
                          if item["label"] == label and section_key(item["section"]) in sections), None)
        if floor is None:
            if not plan.get("allowEmptyFloor"):
                continue
            floor_id = digest(f"{mall['id']}/floor-plan/{label}")
            floor = mall["floors"][floor_id] = {"id": floor_id, "label": label, "section": None, "places": []}
        aliases = [item for item in mall["floors"].values()
                   if item is not floor and item["label"] in plan["floors"] and section_key(item["section"]) in sections]
        directory_floors = [item for item in (floor, *aliases) if any("x" in place for place in item["places"])]
        directory_map = None
        if directory_floors:
            native = directory_floors[0]
            # Geographic floors share the building-footprint projection. Indoor frames stay floor-local.
            native_places = [place for item in directory_floors
                             if item is native or item.get("coordinateSource") == native.get("coordinateSource") == "geographic"
                             for place in item["places"] if "x" in place]
            directory_map = {
                "shape": native["shape"], "ratio": native.get("ratio", 1),
                "coordinateSource": native.get("coordinateSource"),
                "positions": {place["id"]: {key: place[key] for key in ("x", "y", "coordinateSource") if key in place}
                              for place in native_places},
            }
        if plan.get("combineSections"):
            for place in floor["places"]:
                place["section"] = floor["section"]
            floor["section"] = None
            combined_floors[floor["id"]] = floor
        for other in aliases:
            for place in other["places"]:
                place["floor"] = floor["id"]
                if plan.get("combineSections") or section_key(other["section"]) != section:
                    place["section"] = other["section"]
                floor["places"].append(place)
            del mall["floors"][other["id"]]

        rooms = plan["rooms"]
        geometry = {
            "outline": plan["outline"], "voids": plan["voids"],
            "rooms": list(rooms.values()), "corridors": corridor_tiles(plan["walkable"]),
        }
        if plan.get("outlines"):
            geometry["outlines"] = plan["outlines"]
        floor.update(geometry=geometry, shape=plan["shape"], walkable=plan["walkable"],
                     ratio=plan["ratio"], coordinateSource="floorplan")
        pages[plan["page"]] = floor
        if data.get("outlineSource"):
            floor["outlineSource"] = data["outlineSource"]
        plan_positions = plan.get("placeRooms", {})
        tenant_names = plan.get("tenants", {})
        unit_rooms = plan.get("units", {})
        pins = plan.get("pins", {})
        approximate = set(plan.get("approximatePins", []))
        geographic_frame = data.get("geographicFrame")
        matches = {}
        for place in floor["places"]:
            if not plan.get("keepMapPins"):
                for key in ("x", "y", "coordinateSource"):
                    place.pop(key, None)
            room = plan_positions.get(place["id"]) or tenant_names.get(place["name"])
            if room:
                matches.setdefault(room, []).append((0, place))
            elif unit_rooms:
                codes = kota_unit_codes(place["unit"], label)
                for code in codes:
                    if code in unit_rooms:
                        matches.setdefault(unit_rooms[code], []).append((1, place))
                        break
            keep_position = plan.get("keepMapPins") and "x" in place and not plan.get("refineMapPins")
            if place["id"] in pins and place["id"] not in approximate and not keep_position:
                place["x"], place["y"] = pins[place["id"]]
                place["coordinateSource"] = "floorplan"
            if "x" not in place and geographic_frame and place.get("geographic"):
                place.update(project_geographic(place["geographic"], geographic_frame))
        for room, candidates in matches.items():
            priority = min(rank for rank, _ in candidates)
            tenants = [place for rank, place in candidates if rank == priority]
            if len(tenants) == 1:
                place = tenants[0]
                rooms[room]["place"] = place["id"]
                if not plan.get("refineMapPins") or "x" not in place:
                    place["x"], place["y"] = rooms[room]["label"][:2]
                place["coordinateSource"] = "floorplan"
            if len(candidates) > 1:
                # A published unit can have several directory records.
                for _, place in candidates:
                    if "x" not in place:
                        place["x"], place["y"] = rooms[room]["label"][:2]
                        place["coordinateSource"] = "floorplan"
        if directory_map and any("x" not in place and place["id"] in directory_map["positions"] for place in floor["places"]):
            floor["directoryMap"] = directory_map
        elif fallback := geographic_directory_map(mall, floor["places"]):
            floor["directoryMap"] = fallback

        for item in plan["facilities"]:
            name, category = item["name"], item["category"]
            floor_key = plan.get("floorId", label)
            place_id = digest(f"{mall['id']}/{floor_key}/{category}/{name}")
            x, y = item["point"]
            compass = lobby_directions.get(name) or next(
                (word for word in ("East", "West") if name.startswith(word + " ")), None
            )
            place = {"id": place_id, "name": name, "category": category, "floor": floor["id"], "unit": "",
                     "facility": True, "besttime": None, "x": x, "y": y, "compass": compass,
                     "connector": item.get("connector") or lift_banks.get((label, name))}
            if item.get("section"):
                place["section"] = item["section"]
            floor["places"].append(place)
            mall["places"][place_id] = place
    if combined_floors:
        mall["floors"] = {**combined_floors, **mall["floors"]}

    links = []
    for pair in data.get("escalatorLinks", []):
        landings = []
        for page, marker in pair:
            raw_id = mall["pinPlaces"].get(marker)
            matches = [place["id"] for place in pages[page]["places"]
                       if place["category"] == "escalator" and "x" in place
                       and (place["id"] == raw_id or place["name"] == marker)]
            if len(matches) != 1:
                raise ValueError(f"{path}: expected one escalator for page {page}, marker {marker!r}")
            landings.append(matches[0])
        if len(landings) != 2 or mall["places"][landings[0]]["floor"] == mall["places"][landings[1]]["floor"]:
            raise ValueError(f"{path}: escalator links must pair two different floors")
        links.append(landings)
    if links:
        mall["escalatorLinks"] = links


def build_access_map(footprints, points, reference):
    coordinates = [(point["longitude"], point["latitude"]) for item in points if (point := item.get("point"))]
    project, outlines = None, []
    if coordinates:
        bounds = coordinates + [point for ring in footprints for point in ring]
        project = geographic_projection(bounds, reference["lat"], 76)
        outlines = [[project(lng, lat) for lng, lat in ring] for ring in footprints]
    labels = entrance_labels(points, reference)
    access = []
    for item in points:
        point = item.get("point")
        bearing = compass_direction(point, reference)
        position = project(point["longitude"], point["latitude"]) if point else None
        access.append({
            "id": item["access_id"], "name": item["name"], "category": item["category"], "role": item["role"],
            "floor": item.get("floor"), "compass": bearing, "position": position,
            "useUnverified": item.get("current_curb_use") == "unverified",
            "maps": maps_link(point["latitude"], point["longitude"]) if point else None,
            **labels.get(item["access_id"], {}),
        })
    return access, outlines


def link_access_to_floor(mall):
    # These aliases match names visible on the references to the operator's access listing.
    aliases = {
        "central-park-mall": {
            "TRAVL Point Central Park Mall": "PREMIUM SHUTTLE POWERED BY TRAVL",
        },
        "grand-indonesia": {
            "Arjuna Lobby Grand Indonesia West Mall": "Arjuna Lobby",
            "Rama Lobby Grand Indonesia East Mall": "Rama Lobby",
        },
        "kota-kasablanka": {
            "Lobby utama mall kota Kasablanka": "Main Lobby",
        },
        "summarecon-mall-kelapa-gading": {
            "Mall Kelapa Gading 3 Main Entrance": "Lobby 3",
            "Mall Kelapa Gading 2 Main Entrance": "Lobby 2",
        },
    }.get(mall["id"], {})
    by_name = {}
    for floor in mall["floors"].values():
        for place in floor["places"]:
            if place["facility"] and "x" in place and place.get("coordinateSource") != "geographic":
                by_name.setdefault(place["name"].casefold(), []).append(place)
    for access in mall["access"]:
        matches = by_name.get(aliases.get(access["name"], access["name"]).casefold(), [])
        if len(matches) == 1:
            place = matches[0]
            access["place"] = place["id"]
            place["access"] = access["id"]
            if access["compass"]:
                place["compass"] = access["compass"]
        elif access["floor"]:
            label = re.sub(r"^basement(\d+)$", r"b\1", section_key(access["floor"]))
            floors = [floor for floor in mall["floors"].values() if section_key(floor["label"]) == label]
            if len(floors) == 1:
                floor = floors[0]
                place = {"id": digest(access["id"]), "name": access["name"], "category": access["category"],
                         "floor": floor["id"], "unit": "", "facility": True, "besttime": None,
                         "maps": access["maps"], "compass": access["compass"], "access": access["id"]}
                floor["places"].append(place)
                mall["places"][place["id"]] = place
                access["place"] = place["id"]


def directory_mall(raw, categories):
    mall_id = raw["id"]
    google = raw["google_maps"]
    maps = {item["id"]: item for item in raw["maps"]}
    floors, places = {}, {}
    floor_keys = {}
    pins_by_place = {}
    geographic = {}
    for item in maps.values():
        if item.get("map_scope") == "art_locator":
            continue
        group = item["section"], item["floor"]
        asset = item["asset"]
        frame = item.get("canvas", {})
        box = asset.get("view_box", [])
        ratio = (frame["width"] / frame["height"] if frame and frame.get("height") else
                 box[2] / box[3] if box and box[3] else 1.6)
        floors[item["id"]] = {
            "id": item["id"], "label": item["floor"], "section": item["section"], "places": [],
            "source": web_url(item["source_url"]), "ratio": ratio,
        }
        floor_keys.setdefault(group, item["id"])

    for record in raw["floor_index"]:
        group = record.get("section"), record.get("floor")
        if group not in floor_keys:
            floor_keys[group] = digest(repr(group))
    for facility, entries in ((False, raw["locations"]), (True, raw["facilities"])):
        for entry in entries:
            group = entry.get("section"), entry.get("floor")
            map_id = ((entry.get("indoor_point") or {}).get("map_id") if facility else entry.get("map_id"))
            floor_id = map_id if map_id in floors and map_id in maps else floor_keys.setdefault(group, digest(repr(group)))
            floor = floors.setdefault(floor_id, {"id": floor_id, "section": group[0],
                                                 "label": group[1], "places": []})
            record_id = entry["facility_id" if facility else "record_id"]
            place_id = digest(record_id)
            pins_by_place[record_id] = place_id
            link = web_url((entry.get("indoor_map_link") or {}).get("url"))
            if map_id and map_id in maps and map_id != floor_id:
                link = link or web_url(maps[map_id]["source_url"])
            point = entry.get("indoor_point" if facility else "pin")
            geo = entry.get("geographic_point")
            if geo:
                geographic[place_id] = geo
            unit = ((point or {}).get("unit") if facility else
                    "viewer_unit" if mall_id == "central-park-mall" else "frame_fraction")
            position = map_position(point, maps.get(map_id), unit) if map_id == floor_id else {}
            connector = entry.get("svg_element_id") if facility and entry["category"] == "lift" else None
            if mall_id == "central-park-mall" and facility and entry["category"] == "lift":
                name = entry["name"].strip().casefold()
                if name in CENTRAL_PARK_LIFT_BANKS:
                    connector = name
            venue = field(entry, "besttime_venue_id") if not facility and entry.get("besttime_venue_id") is not None else None
            place = {
                "id": place_id, "name": entry["name"], "unit": entry.get("unit") or "",
                "category": entry["category"], "floor": floor_id, "facility": facility, "besttime": venue,
                "indoor": link, "source": web_url(entry.get("source_url") or raw["directory_url"]), **position,
                "maps": maps_link(geo["latitude"], geo["longitude"]) if geo else None,
                **({"geographic": {key: geo[key] for key in ("latitude", "longitude")}} if geo else {}),
                "compass": lobby_compass(entry["name"], geo, google) if facility else None,
                "connector": connector,
            }
            floor["places"].append(place)
            places[place_id] = place

    outlines = [item for item in raw.get("mapped_building_outlines", [])
                if item["geometry"]["type"] == "Polygon" and item["geometry"]["coordinates"]]
    footprints = [item["geometry"]["coordinates"][0] for item in outlines]
    wing_footprints = {}
    if mall_id == "pondok-indah-mall":
        wing_footprints = {
            section_key(item["name"].replace("Street Gallery Pondok Indah Mall", "Street Gallery")): ring
            for item, ring in zip(outlines, footprints) if item.get("name")
        }
    add_floor_shapes(floors, footprints, geographic, google["lat"], wing_footprints)
    access, access_outlines = build_access_map(footprints, raw["access_points"], google)
    return {
        "id": mall_id, "name": raw["name"], "floors": floors, "places": places,
        "entrances": [], "traffic_point": raw.get("traffic_point"),
        "besttime": field(raw, "besttime_venue_id") if raw.get("besttime_venue_id") is not None else None,
        "dataset": True, "categories": categories,
        "google": web_url(google.get("google_maps_url")) or maps_link(google["lat"], google["lng"]),
        "address": google.get("address"), "source": web_url(raw["directory_url"]),
        "footprints": footprints, "latitude": google["lat"],
        "access": access, "accessOutlines": access_outlines,
        "pinPlaces": pins_by_place,
    }


def load_jakarta(data_dir):
    by_id, categories = {}, {}
    for path in sorted((data_dir / "mallmate-per-mall").glob("*.json")):
        raw = json.loads(path.read_bytes())
        if not isinstance(raw, dict) or not {"id", "name", "locations"} <= raw.keys():
            continue
        by_id[raw["id"]] = raw
        categories = {**categories, **raw.get("category_taxonomy", {})}
    malls = {mall_id: directory_mall(raw, categories) for mall_id, raw in by_id.items()}
    for mall in malls.values():
        add_reference_floor_plans(mall, data_dir)
        link_access_to_floor(mall)
    return malls

import hashlib
import heapq
import json
import math

from demo_mall import DIRECTORY, ROUTING


def records(data, key, *, optional=False):
    value = data.get(key, [] if optional else None)
    if not isinstance(value, list) or any(not isinstance(record, dict) for record in value):
        raise ValueError(f"{key} must be an array of objects")
    return value


def field(record, key, default=None):
    value = record.get(key, default)
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{key} must be a non-empty string")
    return value.strip()


def number(value, low, high):
    return type(value) in (int, float) and low <= value <= high


def position(record):
    if not all(number(record.get(axis), 0, 100) for axis in ("x", "y")):
        raise ValueError("x and y must be numbers from 0 to 100")
    return {axis: record[axis] for axis in ("x", "y")}


def index(items, item):
    key = item["id"]
    if key in items:
        raise ValueError(f"duplicate ID {key!r}")
    items[key] = item
    return item


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()[:20]


def directory(raw):
    name = field(raw, "mall")
    floors, places, entrances = {}, {}, []
    for floor in records(raw, "floors"):
        label = field(floor, "label", floor.get("name", floor.get("floor")))
        floor_id = field(floor, "id", label)
        entry = index(floors, {"id": floor_id, "label": label, "places": []})
        for group in ("tenants", "facilities"):
            for place in records(floor, group, optional=True):
                title = field(place, "name")
                unit = str(place.get("unit") or "")
                category = field(place, "category", place.get("type", "other")).lower()
                place_id = field(place, "id", digest(f"{floor_id}/{unit}/{title}"))
                entry["places"].append(index(places, {
                    "id": place_id, "name": title, "unit": unit, "floor": floor_id,
                    "category": category, "facility": group == "facilities",
                    "besttime": field(place, "besttime_venue_id") if "besttime_venue_id" in place else None,
                    **position(place),
                }))
    if not floors:
        raise ValueError("at least one floor is required")
    for entrance in records(raw, "entrances", optional=True):
        item = {"name": field(entrance, "name")}
        if "lat" in entrance or "lng" in entrance:
            if not number(entrance.get("lat"), -90, 90) or not number(entrance.get("lng"), -180, 180):
                raise ValueError("parking entrance lat/lng are out of range")
            item.update(lat=entrance["lat"], lng=entrance["lng"])
        entrances.append(item)
    return {
        "id": field(raw, "id", digest(name)), "name": name,
        "floors": floors, "places": places, "entrances": entrances,
        "besttime": field(raw, "besttime_venue_id") if "besttime_venue_id" in raw else None,
    }


def graph(raw, mall):
    nodes, edges = {}, []
    calibrated = raw.get("calibrated", True)
    if not isinstance(calibrated, bool):
        raise ValueError("calibrated must be a boolean")
    for node in records(raw, "nodes"):
        floor = field(node, "floor")
        if floor not in mall["floors"]:
            raise ValueError(f"unknown floor {floor!r}")
        index(nodes, {"id": field(node, "id"), "floor": floor, **position(node)})
    if not nodes:
        raise ValueError("at least one routing node is required")
    for edge in records(raw, "edges"):
        start, end = field(edge, "from"), field(edge, "to")
        if start not in nodes or end not in nodes or start == end:
            raise ValueError(f"invalid edge {start!r} to {end!r}")
        kind = field(edge, "kind", "walk")
        if kind not in {"walk", "lift", "escalator", "stairs"}:
            raise ValueError(f"unknown edge kind {kind!r}")
        if (nodes[start]["floor"] == nodes[end]["floor"]) != (kind == "walk"):
            raise ValueError("walk edges stay on one floor and vertical edges change floors")
        meters = edge.get("meters") if calibrated else None
        if calibrated:
            if not number(meters, 0 if kind != "walk" else 0.01, 10000):
                raise ValueError(f"invalid distance for {start!r} to {end!r}")
            weight = meters / 1.25 if kind == "walk" else edge.get("seconds")
        else:
            weight = edge.get("weight")
        if not number(weight, 0.001, 86400):
            raise ValueError(f"invalid routing weight for {start!r} to {end!r}")
        landmarks = edge.get("landmarks", [])
        if not isinstance(landmarks, list) or any(not isinstance(name, str) for name in landmarks):
            raise ValueError("landmarks must be an array of strings")
        one_way = edge.get("one_way", False)
        if not isinstance(one_way, bool):
            raise ValueError("one_way must be a boolean")
        edges.append({
            "from": start, "to": end, "kind": kind, "meters": meters, "weight": weight,
            "seconds": weight if calibrated else None,
            "name": field(edge, "name") if "name" in edge else None,
            "one_way": one_way, "landmarks": landmarks,
        })
    anchors = raw.get("anchors", {})
    if not isinstance(anchors, dict):
        raise ValueError("anchors must be an object")
    anchors = {mall.get("pinPlaces", {}).get(place, place): node for place, node in anchors.items()}
    for place, node in anchors.items():
        if (place not in mall["places"] or not isinstance(node, str) or node not in nodes
                or mall["places"][place]["floor"] != nodes[node]["floor"]):
            raise ValueError(f"invalid anchor for {place!r}")
    ratios = {floor["id"]: floor.get("ratio", 1) for floor in mall["floors"].values()}
    return {"nodes": nodes, "edges": edges, "anchors": anchors, "calibrated": calibrated,
            "ratios": ratios}


def read_file(path, parser, *args):
    try:
        data = json.loads(path.read_text(encoding="utf-8-sig"))
        if not isinstance(data, dict):
            raise ValueError("expected a JSON object")
        return parser(data, *args)
    except (ValueError, OSError) as error:
        raise ValueError(f"{path.name}: {error}") from error


def load_mall(data_dir):
    directory_path = data_dir / "mall-directory.json"
    routing_path = data_dir / "mall-routing.json"
    if not directory_path.exists():
        if routing_path.exists():
            raise ValueError("mall-routing.json: add mall-directory.json first")
        mall = directory(DIRECTORY)
        return mall, graph(ROUTING, mall), True
    mall = read_file(directory_path, directory)
    routing = read_file(routing_path, graph, mall) if routing_path.exists() else None
    return mall, routing, False


def nearest_node(nodes, floor, x, y):
    return min(
        (node for node in nodes.values() if node["floor"] == floor),
        key=lambda node: math.hypot(node["x"] - x, node["y"] - y),
        default=None,
    )


def heading(start, end, ratio=1):
    return math.atan2(end["y"] - start["y"], (end["x"] - start["x"]) * ratio)


def route(graph, start, end, step_free, initial_heading=None, *, escalator_only=False):
    nodes = graph["nodes"]
    neighbors = {node: [] for node in nodes}
    allowed = {"walk", "lift"} if step_free else {"walk", "escalator"} if escalator_only else None
    for edge in graph["edges"]:
        if allowed is not None and edge["kind"] not in allowed:
            continue
        neighbors[edge["from"]].append(edge)
        if not edge["one_way"]:
            neighbors[edge["to"]].append({**edge, "from": edge["to"], "to": edge["from"]})

    costs, previous, queue = {start: 0}, {}, [(0, start)]
    while queue:
        cost, node = heapq.heappop(queue)
        if node == end:
            break
        if cost > costs[node]:
            continue
        for edge in neighbors[node]:
            target = edge["to"]
            new_cost = cost + edge["weight"]
            if new_cost < costs.get(target, math.inf):
                costs[target], previous[target] = new_cost, edge
                heapq.heappush(queue, (new_cost, target))
    if end not in costs:
        return None

    path = []
    node = end
    while node != start:
        edge = previous[node]
        path.append(edge)
        node = edge["from"]
    steps = []
    angle = initial_heading
    for edge in reversed(path):
        point, target = nodes[edge["from"]], nodes[edge["to"]]
        step = {**edge, "start": point, "end": target}
        if edge["kind"] == "walk":
            new_angle = heading(point, target, graph["ratios"][point["floor"]])
            delta = math.degrees(math.remainder(new_angle - angle, 2 * math.pi)) if angle is not None else 0
            step["turn"] = ("around" if abs(delta) >= 150 else "right" if delta > 35
                            else "left" if delta < -35 else "straight")
            step["heading"] = math.degrees(new_angle)
            angle = new_angle
        else:
            angle = None
        steps.append(step)
    return {
        "steps": steps, "arrival": nodes[end], "calibrated": graph["calibrated"],
        "seconds": round(costs[end]) if graph["calibrated"] else None,
        "meters": round(sum(edge["meters"] for edge in steps if edge["kind"] == "walk"))
        if graph["calibrated"] else None,
    }

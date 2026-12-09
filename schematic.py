"""Build a floor-local envelope and inferred travel paths from directory points."""

from collections import deque
from functools import cache
from heapq import heapify, heappop, heappush
from math import atan2, hypot, pi

SIZE = 40


def cell(place, size=SIZE):
    return tuple(min(size - 1, int(place[axis] * size / 100)) for axis in ("x", "y"))


def between(a, b):
    """Sample a straight segment densely enough for the grid."""
    count = max(abs(a[0] - b[0]), abs(a[1] - b[1]))
    if not count:
        return [a]
    return [(round(a[0] + (b[0] - a[0]) * i / count),
             round(a[1] + (b[1] - a[1]) * i / count)) for i in range(count + 1)]


def floor_shape(places):
    points = sorted({cell(place) for place in places if "x" in place})
    if not points:
        return []
    # Join nearby point clusters before buffering them. A distant shop does not
    # flatten the entire outline into a bounding rectangle.
    root = points[0]
    remaining = {p: (hypot(p[0] - root[0], p[1] - root[1]), root) for p in points[1:]}
    centers = set(points)
    while remaining:
        b = min(remaining, key=lambda p: (remaining[p], p))
        _, a = remaining.pop(b)
        centers.update(between(a, b))
        for p, best in remaining.items():
            distance = hypot(p[0] - b[0], p[1] - b[1])
            if distance < best[0]:
                remaining[p] = distance, b
    radius = 3 if len(points) >= 12 else 4
    filled = {(x + dx, y + dy) for x, y in centers for dx in range(-radius, radius + 1)
              for dy in range(-radius, radius + 1)
              if dx * dx + dy * dy <= radius * radius and 0 <= x + dx < SIZE and 0 <= y + dy < SIZE}
    return ["".join("1" if (x, y) in filled else "0" for x in range(SIZE)) for y in range(SIZE)]


def footprint_shape(rings):
    def contains(x, y, ring):
        inside = False
        for (ax, ay), (bx, by) in zip(ring, ring[1:] + ring[:1]):
            if (ay > y) != (by > y) and x < ax + (bx - ax) * (y - ay) / (by - ay):
                inside = not inside
        return inside

    return [
        "".join("1" if any(contains((x + .5) * 100 / SIZE, (y + .5) * 100 / SIZE, ring)
                           for ring in rings) else "0" for x in range(SIZE))
        for y in range(SIZE)
    ]


def point(pixel, floor, size=SIZE):
    return {"x": (pixel[0] + .5) * 100 / size, "y": (pixel[1] + .5) * 100 / size, "floor": floor}


def route_point(place):
    return {key: place[key] for key in ("x", "y", "floor")}


def clear_segment(a, b, open_cells):
    line = between(a, b)
    return all(p in open_cells for p in line) and all(
        (u[0], v[1]) in open_cells and (v[0], u[1]) in open_cells for u, v in zip(line, line[1:]))


def neighbors(pixel):
    x, y = pixel
    return (x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)


def floor_path(floor, start, end):
    if floor.get("walkable"):
        return planned_floor_path(floor, start, end)
    available = {(x, y) for y, row in enumerate(floor["shape"]) for x, value in enumerate(row) if value == "1"}
    a, b = cell(start), cell(end)
    if a not in available or b not in available:
        return None
    blocked = {cell(place) for place in floor["places"] if "x" in place}
    open_cells = (available - blocked) | {a, b}
    visited = {a: None}
    pending = deque([a])
    while pending and b not in visited:
        pixel = pending.popleft()
        for target in neighbors(pixel):
            if target in open_cells and target not in visited:
                visited[target] = pixel
                pending.append(target)
    if b not in visited:
        return None
    return route_points(floor, start, end, b, visited, open_cells)


def route_points(floor, start, end, cursor, visited, open_cells, size=SIZE, *, keep_approaches=False):
    path = []
    while cursor is not None:
        path.append(cursor)
        cursor = visited[cursor]
    path.reverse()
    simplified = []
    index = 0
    while index < len(path):
        simplified.append(path[index])
        if index == len(path) - 1:
            break
        index = next(i for i in range(len(path) - 1, index, -1)
                     if clear_segment(path[index], path[i], open_cells))
    positions = [point(pixel, floor["id"], size)
                 for pixel in (simplified if keep_approaches else simplified[1:-1])]
    return [route_point(value) for value in [start, *positions, end]]


def plan_approaches(floor, place, open_cells, size):
    origin = cell(place, size)
    if origin in open_cells:
        return {origin: 0}
    room = next((room for room in floor["geometry"]["rooms"] if room.get("place") == place["id"]), None)
    outline = room["outline"] if room else []

    def inside_unit(pixel):
        p = point(pixel, floor["id"], size)
        x, y = p["x"], p["y"]
        return sum((ay > y) != (by > y) and x < ax + (bx - ax) * (y - ay) / (by - ay)
                   for (ax, ay), (bx, by) in zip(outline, outline[1:] + outline[:1])) % 2

    @cache
    def can_exit(pixel):
        if pixel in open_cells:
            return True
        if not outline:
            # Facility symbols can cover a few cells near the corridor entrance.
            radius = 5 if place["facility"] else 2
            return hypot(pixel[0] - origin[0], pixel[1] - origin[1]) <= radius
        # Rasterizing the border can cover a cell whose center is just outside it.
        return any(inside_unit(p) for p in (pixel, *neighbors(pixel)))

    distances = {pixel: hypot((pixel[0] - origin[0]) * floor["ratio"], pixel[1] - origin[1])
                 for pixel in open_cells if max(abs(pixel[0] - origin[0]), abs(pixel[1] - origin[1])) <= size / 5}
    approaches = {}
    by_direction = {}
    for pixel in sorted(distances, key=lambda pixel: (distances[pixel], pixel)):
        dx, dy = pixel[0] - origin[0], pixel[1] - origin[1]
        direction = round(4 * atan2(dy, dx) / pi) % 8
        if by_direction.get(direction, 0) >= 6:
            continue
        if all(can_exit(p) for p in between(origin, pixel)[1:]):
            approaches[pixel] = distances[pixel]
            by_direction[direction] = by_direction.get(direction, 0) + 1
    return approaches


def planned_floor_path(floor, start, end):
    mask = floor["walkable"]
    size = len(mask)
    open_cells = {(x, y) for y, row in enumerate(mask) for x, value in enumerate(row) if value == "1"}
    costs = plan_approaches(floor, start, open_cells, size)
    exits = plan_approaches(floor, end, open_cells, size)
    if not costs or not exits:
        return None
    visited = dict.fromkeys(costs)
    pending = [(cost, pixel) for pixel, cost in costs.items()]
    heapify(pending)
    best = float("inf"), None
    while pending:
        cost, pixel = heappop(pending)
        if cost >= best[0]:
            break
        if cost != costs[pixel]:
            continue
        if pixel in exits and cost + exits[pixel] < best[0]:
            best = cost + exits[pixel], pixel
        for neighbor in neighbors(pixel):
            if neighbor not in open_cells:
                continue
            distance = cost + (floor["ratio"] if pixel[0] != neighbor[0] else 1)
            if distance < costs.get(neighbor, float("inf")):
                costs[neighbor], visited[neighbor] = distance, pixel
                heappush(pending, (distance, neighbor))
    if best[1] is None:
        return None
    return route_points(floor, start, end, best[1], visited, open_cells, size, keep_approaches=True)


def walking_steps(path):
    if len(path) < 2 or path[0] == path[-1]:
        return []
    return [{"kind": "walk", "turn": "straight", "meters": None, "start": path[0],
             "end": path[-1], "points": path, "landmarks": []}]


def walk_length(floor, path):
    ratio = floor.get("ratio", 1)
    return sum(hypot((a["x"] - b["x"]) * ratio, a["y"] - b["y"]) for a, b in zip(path, path[1:]))


def directory_floor(floor):
    source = floor.get("directoryMap")
    if not source:
        return None
    positions = source["positions"]
    return {"id": floor["id"], **source,
            "places": [{**place, **positions[place["id"]]} for place in floor["places"] if place["id"] in positions]}


def route_result(floor, steps, arrival, *, map_source=None, remaining=None):
    result = {"steps": steps, "arrival": route_point(arrival), "calibrated": False, "inferred": True,
              "coordinateSource": floor.get("coordinateSource"), "meters": None, "seconds": None}
    if map_source:
        result["mapSource"] = map_source
    if remaining:
        result["remaining"] = remaining
    return result


def indoor_transfer_route(floors, start, end, kind, escalator_links=()):
    floor_places = {start["floor"]: [start]}
    if "x" in end:
        floor_places.setdefault(end["floor"], []).append(end)
    banks = {}
    landings = {}
    for lower, upper in escalator_links:
        landings.setdefault(lower, []).append(upper)
        landings.setdefault(upper, []).append(lower)
    for floor in floors.values():
        if floor.get("coordinateSource") not in {"floorplan", "indoor"}:
            continue
        for place in floor["places"]:
            if place["category"] != kind or "x" not in place:
                continue
            if kind == "lift" and place.get("connector"):
                key = (floor.get("section"), place["connector"])
                banks.setdefault(key, []).append(place)
            elif place["id"] not in landings:
                continue
            if place["id"] not in {start["id"], end["id"]}:
                floor_places.setdefault(floor["id"], []).append(place)

    for bank in banks.values():
        for place in bank:
            landings[place["id"]] = [other["id"] for other in bank if other["floor"] != place["floor"]]

    vertices = {place["id"]: place for places in floor_places.values() for place in places}
    start_id, end_id = start["id"], end["id"]
    costs, previous = {start_id: (0, 0, 0)}, {}
    pending = [(0, 0, 0, start_id)]
    destination_landing = None

    def visit(origin, target, cost, steps):
        if target not in costs or cost < costs[target]:
            costs[target] = cost
            previous[target] = origin, steps
            heappush(pending, (*cost, target))

    def path_to(target):
        legs = []
        while target != start_id:
            target, steps = previous[target]
            legs.append(steps)
        return [step for leg in reversed(legs) for step in leg]

    while pending:
        rides, first_walk, distance, current_id = heappop(pending)
        if (rides, first_walk, distance) != costs[current_id]:
            continue
        current = vertices[current_id]
        if current_id == end_id:
            return path_to(current_id), end
        floor_id = current["floor"]
        if floor_id == end["floor"] and rides and destination_landing is None:
            destination_landing = current
            if "x" not in end:
                break
        for target in floor_places[floor_id]:
            if target["id"] == current_id:
                continue
            path = floor_path(floors[floor_id], current, target)
            if path is None:
                continue
            total = distance + walk_length(floors[floor_id], path)
            visit(current_id, target["id"], (rides, first_walk if rides else total, total), walking_steps(path))

        for landing_id in landings.get(current_id, ()):
            landing = vertices[landing_id]
            visit(current_id, landing_id, (rides + 1, first_walk, distance), [{
                "kind": kind, "name": current["name"], "landmarks": [],
                "start": route_point(current), "end": route_point(landing),
            }])
    if destination_landing:
        return path_to(destination_landing["id"]), destination_landing
    return None


def nearest_transfer(floor, start, kinds, serving=()):
    options = []
    for place in floor["places"]:
        if not place["facility"] or place["category"] not in kinds or "x" not in place:
            continue
        path = floor_path(floor, start, place)
        if path is not None:
            options.append((place, path))
    return min(options, key=lambda option: (option[0].get("connector") not in serving,
                                            option[0]["category"] != "lift", walk_length(floor, option[1])),
               default=None)


def suggest_nearest_lift(mall, start):
    floor = mall["floors"][start["floor"]]
    if "x" not in start or floor.get("coordinateSource") not in {"floorplan", "indoor"}:
        return None
    if result := nearest_transfer(floor, start, {"lift"}):
        lift, path = result
        return {**route_result(floor, walking_steps(path), lift), "destination": lift["id"]}
    return None


def suggest_route(mall, start, end, step_free=False, *, escalator_only=False):
    first, last = (mall["floors"][place["floor"]] for place in (start, end))
    if first is last:
        if "x" in start and "x" in end and (path := floor_path(first, start, end)) is not None:
            return route_result(first, walking_steps(path), end)
        native = directory_floor(first)
        if native and {start["id"], end["id"]} <= native["positions"].keys():
            origin = {**start, **native["positions"][start["id"]]}
            target = {**end, **native["positions"][end["id"]]}
            if (path := floor_path(native, origin, target)) is not None:
                return route_result(native, walking_steps(path), target, map_source="directory")
        return None
    if "x" not in start or first.get("coordinateSource") not in {"floorplan", "indoor"}:
        return None
    # Wing maps at the same physical level are not a vertical transfer.
    if first["label"] != last["label"]:
        escalator_links = mall.get("escalatorLinks", [])
        transfers = [] if escalator_only else [("lift", ())]
        if not step_free and escalator_links:
            transfers.append(("escalator", escalator_links))
        partial_route = None
        for kind, links in transfers:
            if result := indoor_transfer_route(mall["floors"], start, end, kind, links):
                steps, arrival = result
                if arrival is end:
                    return route_result(first, steps, arrival)
                if partial_route is None:
                    partial_route = route_result(first, steps, arrival,
                                                 remaining={"action": "find_store", "name": arrival["name"]})
                    if "x" not in end:
                        return partial_route
        if partial_route:
            return partial_route
        serving = {place["connector"] for place in last["places"]
                   if place["category"] == "lift" and place.get("connector")
                   and first.get("section") == last.get("section")}
        kinds = {"escalator"} if escalator_only else {"lift"} if step_free else {"lift", "escalator"}
        if result := nearest_transfer(first, start, kinds, serving):
            transfer, path = result
            return route_result(first, walking_steps(path), transfer, remaining={
                "action": "listed_transfer" if transfer.get("connector") in serving else "check_transfer",
                "name": transfer["name"], "kind": transfer["category"],
            })
    return None

from contextlib import closing
import os
from pathlib import Path
import sqlite3
import tempfile
from time import time

from dotenv import load_dotenv
from flask import Flask, abort, g, jsonify, redirect, render_template, request, send_from_directory, url_for

from estimates import Providers, REPORT_SCORES, overview
from jakarta import load_jakarta
from mall_map import graph as parse_graph, heading, load_mall, nearest_node, number, read_file, route
from schematic import suggest_nearest_lift, suggest_route
from store_logos import attach_store_logos

ROOT = Path(__file__).resolve().parent
if os.getenv("VERCEL") != "1":
    load_dotenv(ROOT / ".env", encoding="utf-8-sig", interpolate=False)


def init_database(path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(path)) as db, db:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS queue_reports (
                mall_id TEXT NOT NULL,
                tenant_id TEXT NOT NULL,
                value TEXT NOT NULL CHECK(value IN ('empty', 'short', 'long')),
                reported_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_recent_reports
                ON queue_reports(mall_id, tenant_id, reported_at);
        """)


def recent_reports(path, mall_id, tenant_id=None):
    sql = """
        SELECT tenant_id, COUNT(*), AVG(CASE value
            WHEN 'empty' THEN ? WHEN 'short' THEN ? WHEN 'long' THEN ? END)
        FROM queue_reports WHERE mall_id = ? AND reported_at >= ?
    """
    params = [REPORT_SCORES[key] for key in ("empty", "short", "long")]
    params.extend((mall_id, int(time()) - 1800))
    if tenant_id is not None:
        sql += " AND tenant_id = ?"
        params.append(tenant_id)
    with closing(sqlite3.connect(path)) as db:
        return {tenant: (count, average) for tenant, count, average
                in db.execute(sql + " GROUP BY tenant_id", params)}


def include_floor_connectors(mall, graph):
    for edge in graph["edges"]:
        if edge["kind"] == "walk":
            continue
        for node_id in (edge["from"], edge["to"]):
            node = graph["nodes"][node_id]
            floor = mall["floors"][node["floor"]]
            kind = edge["kind"]
            if any(place["facility"] and place["category"] == kind and "x" in place
                   and abs(place["x"] - node["x"]) < 1 and abs(place["y"] - node["y"]) < 1
                   for place in floor["places"]):
                continue
            place_id = f"connector-{kind}-{node_id}"
            place = {**node, "id": place_id, "name": edge["name"] or kind.capitalize(),
                     "category": kind, "facility": True, "unit": "", "besttime": None}
            mall["places"][place_id] = place
            floor["places"].append(place)
            graph["anchors"][place_id] = node_id


def create_app(data_dir=None, db_path=None, *, provider=None):
    hosted = os.getenv("VERCEL") == "1"
    default_db = (Path(tempfile.gettempdir()) if hosted else ROOT / "instance") / "mallmate.sqlite3"
    db_path = Path(db_path) if db_path is not None else default_db
    data_dir = Path(data_dir) if data_dir is not None else ROOT / "data"
    provider = provider if provider is not None else Providers()
    catalogs = load_jakarta(data_dir)
    malls, graphs, demo = catalogs, {}, False
    if not catalogs:
        base, graph, demo = load_mall(data_dir)
        malls = {base["id"]: base}
        graphs[base["id"]] = graph
    logo_folder = ROOT / "templates" / "logos"
    logo_files = attach_store_logos(malls, logo_folder)
    for mall_id, mall in catalogs.items():
        path = data_dir / f"{mall_id}-routing.json"
        if path.exists():
            graphs[mall_id] = read_file(path, parse_graph, mall)
            include_floor_connectors(mall, graphs[mall_id])
    default_id = next(iter(malls))
    init_database(db_path)
    app = Flask(__name__, static_folder=None if hosted else "public", static_url_path="")
    app.config["MAX_CONTENT_LENGTH"] = 8192

    @app.before_request
    def select_mall():
        if request.endpoint not in {"mall_info", "mall_overview", "place_details", "report", "directions"}:
            return
        mall_id = request.args.get("mall", default_id)
        if mall_id not in malls:
            return jsonify(error="unknown_mall"), 404
        g.mall = malls[mall_id]
        g.graph = graphs.get(mall_id)

    @app.get("/")
    def home():
        if request.args.get("mall", default_id) not in malls:
            return redirect(url_for("home"))
        return render_template("index.html")

    @app.get("/tenant-logos/<filename>")
    def tenant_logo(filename):
        if filename not in logo_files:
            abort(404)
        return send_from_directory(logo_folder, filename, max_age=86400)

    @app.get("/api/mall")
    def mall_info():
        mall = g.mall
        floors = [
            {**{k: v for k, v in floor.items() if k != "walkable"},
             "places": [{k: v for k, v in place.items() if k != "besttime"} for place in floor["places"]]}
            for floor in mall["floors"].values()
        ]
        return jsonify(id=mall["id"], name=mall["name"], demo=demo, temporaryReports=hosted,
                       floors=floors, routing=g.graph, dataset=mall.get("dataset", False),
                       malls=[{"id": item["id"], "name": item["name"]} for item in malls.values()],
                       categories=mall.get("categories", {}),
                       google=mall.get("google"), address=mall.get("address"), access=mall.get("access", []),
                       accessOutlines=mall.get("accessOutlines", []),
                       source=mall.get("source"))

    @app.get("/api/overview")
    def mall_overview():
        mall = g.mall
        reports = recent_reports(db_path, mall["id"])
        tenants = [place for place in mall["places"].values() if not place["facility"]]
        # Bound the number of live provider lookups on the home page.
        tenants.sort(key=lambda place: (not bool(place["besttime"]), place["id"] not in reports))
        crowd, parking = overview(provider, mall, tenants[:7], reports, include_parking=True)
        busy = sorted(crowd, key=lambda tenant: crowd[tenant]["score"], reverse=True)[:3]
        return jsonify(parking=parking, busy=[{"id": tenant, **crowd[tenant]} for tenant in busy])

    def details(place):
        mall = g.mall
        if place["facility"]:
            return jsonify(crowd=None)
        reports = recent_reports(db_path, mall["id"], place["id"])
        scores = overview(provider, mall, [place], reports, include_trend=True)
        return jsonify(crowd=scores[place["id"]])

    @app.get("/api/places/<path:place_id>")
    def place_details(place_id):
        places = g.mall["places"]
        if place_id not in places:
            return jsonify(error="unknown_place"), 404
        return details(places[place_id])

    @app.post("/api/reports")
    def report():
        mall = g.mall
        places = mall["places"]
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            return jsonify(error="invalid_report"), 400
        place_id, value = data.get("place"), data.get("value")
        if (not isinstance(place_id, str) or place_id not in places or places[place_id]["facility"]
                or not isinstance(value, str) or value not in REPORT_SCORES):
            return jsonify(error="invalid_report"), 400
        with closing(sqlite3.connect(db_path)) as db, db:
            db.execute("INSERT INTO queue_reports VALUES (?, ?, ?, ?)",
                       (mall["id"], place_id, value, int(time())))
        return details(places[place_id])

    @app.post("/api/route")
    def directions():
        graph = g.graph
        places = g.mall["places"]
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            return jsonify(error="invalid_route"), 400
        origin = data.get("origin")
        step_free = data.get("stepFree", False)
        transfer = data.get("transfer", "auto")
        nearest_lift = data.get("nearestLift", False)
        if (not isinstance(origin, dict) or not isinstance(step_free, bool) or not isinstance(nearest_lift, bool)
                or transfer not in ("auto", "lift", "escalator") or (step_free and transfer == "escalator")
                or (not nearest_lift and not isinstance(data.get("destination"), str))):
            return jsonify(error="invalid_route"), 400
        step_free = step_free or transfer == "lift"
        escalator_only = transfer == "escalator"
        target = places.get(data.get("destination")) if not nearest_lift else None
        origin_id = origin.get("place")
        if g.mall.get("dataset") or nearest_lift:
            start_place = places.get(origin_id) if isinstance(origin_id, str) else None
            floor_id = origin.get("floor")
            position = (isinstance(floor_id, str) and floor_id in g.mall["floors"]
                        and number(origin.get("x"), 0, 100) and number(origin.get("y"), 0, 100))
            if start_place is None and position and origin_id is None:
                start_place = {"id": "_visitor", "facility": False, "floor": floor_id,
                               "x": origin["x"], "y": origin["y"]}
            if start_place is None or (target is None and not nearest_lift):
                return jsonify(error="invalid_route"), 400
            if nearest_lift:
                inferred = suggest_nearest_lift(g.mall, start_place)
                return jsonify(inferred) if inferred is not None else (jsonify(error="no_mapped_lift"), 409)
            if not graph or target["id"] not in graph["anchors"] or (not position and origin_id not in graph["anchors"]):
                inferred = suggest_route(g.mall, start_place, target, step_free, escalator_only=escalator_only)
                floors = g.mall["floors"]
                changes_level = floors[start_place["floor"]]["label"] != floors[target["floor"]]["label"]
                error = "no_escalator_route" if escalator_only and changes_level else "routing_unavailable"
                return jsonify(inferred) if inferred is not None else (jsonify(error=error), 409)
        if not graph:
            return jsonify(error="routing_unavailable"), 409
        end = graph["anchors"].get(data["destination"])
        if not end:
            return jsonify(error="invalid_route"), 400
        nodes = graph["nodes"]
        initial = None
        if isinstance(origin.get("place"), str):
            place_id = origin["place"]
            start = graph["anchors"].get(place_id)
            if (start and "x" in places[place_id]
                    and (places[place_id]["x"], places[place_id]["y"]) != (nodes[start]["x"], nodes[start]["y"])):
                initial = heading(places[place_id], nodes[start], graph["ratios"][nodes[start]["floor"]])
        elif (isinstance(origin.get("floor"), str)
              and number(origin.get("x"), 0, 100) and number(origin.get("y"), 0, 100)):
            node = nearest_node(nodes, origin["floor"], origin["x"], origin["y"])
            start = node["id"] if node else None
        else:
            start = None
        if not start:
            return jsonify(error="invalid_route"), 400
        result = route(graph, start, end, step_free, initial, escalator_only=escalator_only)
        if result is None and escalator_only and g.mall.get("dataset"):
            result = suggest_route(g.mall, start_place, target, escalator_only=True)
        if result is None:
            error = "no_step_free" if step_free else "no_escalator_route" if escalator_only else "no_route"
            return jsonify(error=error), 404
        return jsonify(result)

    @app.after_request
    def prevent_stale_api(response):
        if request.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    return app


app = create_app()

if __name__ == "__main__":
    app.run()

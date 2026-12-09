from contextlib import closing
from datetime import datetime
import json
from itertools import combinations
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from time import time

from app import create_app
from estimates import JAKARTA, Providers, band, crowd, forecast_at, measure
from jakarta import directory_mall, load_jakarta
from schematic import suggest_route


class DemoTest(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.data = Path(temp.name)
        self.db = self.data / "reports.sqlite3"
        self.provider = Providers()
        self.provider.private_key = self.provider.public_key = self.provider.tomtom_key = None
        self.client = self.make_client()

    def make_client(self):
        app = create_app(self.data, self.db, provider=self.provider)
        app.testing = True
        return app.test_client()

    def add_directory(self):
        data = {
            "id": "example", "mall": "Example Mall", "besttime_venue_id": "mall",
            "entrances": [{"name": "A", "lat": -6.2, "lng": 106.8},
                          {"name": "B", "lat": -6.3, "lng": 106.9}],
            "floors": [{"id": "g", "label": "Ground", "tenants": [
                {"id": "cafe", "name": "Café", "category": "cafe", "x": 10, "y": 30,
                 "besttime_venue_id": "coffee"},
                {"id": "shop", "name": "Shop", "category": "fashion", "x": 80, "y": 30},
            ]}],
        }
        (self.data / "mall-directory.json").write_text(json.dumps(data), encoding="utf-8")

    def test_demo_and_directions(self):
        self.assertEqual(self.client.get("/").status_code, 200)
        self.assertTrue(self.client.get("/api/mall").json["demo"])
        self.assertEqual(self.client.get("/api/overview").json["parking"]["traffic"]["source"], "demo")
        payload = {"origin": {"place": "uniqlo"}, "destination": "kopi"}
        for step_free, connector in [(False, "escalator"), (True, "lift")]:
            response = self.client.post("/api/route", json={**payload, "stepFree": step_free})
            self.assertEqual(response.status_code, 200)
            self.assertIn(connector, {step["kind"] for step in response.json["steps"]})
            self.assertEqual(response.json["arrival"]["floor"], "1")
        point = {"floor": "g", "x": 21, "y": 39}
        self.assertEqual(self.client.post("/api/route", json={**payload, "origin": point}).status_code, 200)

    def test_import_and_disconnected_route(self):
        self.add_directory()
        client = self.make_client()
        public_data = client.get("/api/mall").json
        self.assertEqual(public_data["name"], "Example Mall")
        self.assertIsNone(public_data["routing"])
        self.assertNotIn("besttime", public_data["floors"][0]["places"][0])
        payload = {"origin": {"place": "shop"}, "destination": "cafe"}
        self.assertEqual(client.post("/api/route", json=payload).status_code, 409)
        graph = {
            "nodes": [{"id": "a", "floor": "g", "x": 10, "y": 30},
                      {"id": "b", "floor": "g", "x": 80, "y": 30}],
            "edges": [], "anchors": {"cafe": "a", "shop": "b"},
        }
        graph_path = self.data / "mall-routing.json"
        graph_path.write_text(json.dumps(graph), encoding="utf-8")
        self.assertEqual(self.make_client().post("/api/route", json=payload).json["error"], "no_route")
        graph["edges"].append({"from": "a", "to": "b", "meters": 35, "one_way": True})
        graph_path.write_text(json.dumps(graph), encoding="utf-8")
        response = self.make_client().post("/api/route", json={"origin": {"place": "cafe"}, "destination": "shop"})
        self.assertEqual(response.json["meters"], 35)
        graph_path.write_text("{", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "mall-routing.json"):
            self.make_client()

    def test_report_reopen_and_expiry(self):
        for payload in [{"place": "wc", "value": "long"}, {"place": "kopi", "value": []}]:
            self.assertEqual(self.client.post("/api/reports", json=payload).status_code, 400)
        self.assertEqual(self.client.post("/api/reports", json={"place": "kopi", "value": "long"})
                         .json["crowd"]["reports"], 1)
        self.assertEqual(self.make_client().get("/api/places/kopi").json["crowd"]["reports"], 1)
        with closing(sqlite3.connect(self.db)) as db, db:
            db.execute("UPDATE queue_reports SET reported_at = ?", (int(time()) - 1801,))
        self.assertEqual(self.client.get("/api/places/kopi").json["crowd"]["reports"], 0)

    def test_live_sources_and_fallback(self):
        self.add_directory()
        self.provider.public_key = self.provider.private_key = self.provider.tomtom_key = "test"

        def fetch(url, params, method="GET"):
            if url.endswith("/live"):
                if params["venue_id"] == "coffee":
                    raise TimeoutError()
                self.assertEqual(method, "POST")
                return {"status": "OK", "analysis": {
                    "venue_live_busyness": 80, "venue_live_busyness_available": True,
                }}
            if url.endswith("/raw2"):
                return {"status": "OK", "analysis": {
                    "week_raw": [{"day_int": day, "day_raw": [68] * 24} for day in range(7)],
                }}
            if params["point"] == "-6.2,106.8":
                return {"flowSegmentData": {"currentSpeed": 30, "freeFlowSpeed": 40}}
            return {"flowSegmentData": {}}

        client = self.make_client()
        with patch.object(self.provider, "_fetch", side_effect=fetch) as requests:
            self.assertEqual(client.get("/api/places/cafe").json["crowd"]["source"], "forecast")
            result = client.get("/api/overview").json["parking"]
            self.assertEqual(result["mall"]["source"], "live")
            self.assertEqual(result["traffic"]["source"], "mixed")
            self.assertEqual(result["best"]["name"], "A")
            self.assertEqual(result["best"]["score"], 25)
            calls = requests.call_count
            client.get("/api/overview")
            self.assertEqual(requests.call_count, calls)

    def test_tomtom_samples_the_configured_mall_roads(self):
        dataset = Path(__file__).resolve().parents[1] / "data"
        self.provider.tomtom_key = "test-key"
        client = create_app(dataset, self.db, provider=self.provider).test_client()
        points = {
            "kota-kasablanka": "-6.2236,106.8427",
            "summarecon-mall-kelapa-gading": "-6.157284,106.908447",
            "pacific-place-mall": "-6.224452,106.809645",
            "central-park-mall": "-6.177745,106.791015",
            "grand-indonesia": "-6.1952,106.8197",
        }

        def fetch(url, params):
            if params["point"] == points["central-park-mall"]:
                return {"flowSegmentData": {"roadClosure": True}}
            return {"flowSegmentData": {"currentSpeed": 20, "freeFlowSpeed": 40}}

        with patch.object(self.provider, "_fetch", side_effect=fetch) as request:
            for mall, point in points.items():
                with self.subTest(mall=mall):
                    result = client.get("/api/overview", query_string={"mall": mall}).json["parking"]
                    request.assert_called_with("https://api.tomtom.com/traffic/services/4/flowSegmentData/relative0/10/json",
                                               {"key": "test-key", "point": point, "unit": "kmph", "openLr": "false"})
                    self.assertEqual(result["traffic"]["source"], "tomtom")
                    closed = mall == "central-park-mall"
                    self.assertEqual(result["traffic"]["closed"], closed)
                    self.assertEqual(result["traffic"]["score"], 100 if closed else 50)
                    self.assertEqual(result["entrances"], [])
                    self.assertIsNone(result["best"])
            for archived in ("pondok-indah-mall", "lippo-mall-puri"):
                self.assertEqual(client.get("/api/overview", query_string={"mall": archived}).status_code, 404)
            self.assertEqual(request.call_count, len(points))

        self.provider.tomtom_key = None
        with patch.object(self.provider, "_fetch") as request:
            result = client.get("/api/overview?mall=central-park-mall").json["parking"]
            self.assertEqual(result["traffic"]["source"], "demo")
            request.assert_not_called()

    def test_estimate_boundaries(self):
        self.assertEqual([band(n) for n in [0, 30, 31, 60, 61, 85, 86, 100]],
                         ["quiet", "quiet", "moderate", "moderate", "busy", "busy", "packed", "packed"])
        now = datetime(2026, 12, 9, 4, tzinfo=JAKARTA)
        self.assertEqual(forecast_at({1: list(range(24))}, now), 22)
        result = crowd({"category": "fashion"}, ({"live": 30}, None), measure(70, "demo"),
                       None, (100, 90), now)
        self.assertEqual(result["score"], 60)

    def test_per_mall_catalog_and_scoped_reports(self):
        dataset = Path(__file__).resolve().parents[1] / "data"
        app = create_app(dataset, self.db, provider=self.provider)
        client = app.test_client()
        default = client.get("/api/mall").json
        self.assertTrue(default["dataset"])
        self.assertTrue(any("x" in place for floor in default["floors"] for place in floor["places"]))
        self.assertTrue(all("image" not in floor for floor in default["floors"]))
        catalog_ids = {path.stem for path in (dataset / "mallmate-per-mall").glob("*.json")}
        self.assertEqual({mall["id"] for mall in default["malls"]}, catalog_ids)
        for archived in ("pondok-indah-mall", "lippo-mall-puri"):
            query = {"mall": archived}
            self.assertEqual(client.get("/api/mall", query_string=query).json, {"error": "unknown_mall"})
            self.assertEqual(client.post("/api/route", query_string=query).status_code, 404)
            self.assertEqual(client.get("/", query_string=query).location, "/")
        self.assertEqual(client.get("/api/mall?mall=demo-mall").status_code, 404)
        self.assertEqual(client.get("/api/mall?mall=plaza-indonesia").status_code, 404)
        self.assertEqual(client.get("/api/pins").status_code, 404)
        pacific = client.get("/api/mall?mall=pacific-place-mall").json["access"]
        names = [entry["name"] for entry in pacific if entry.get("direction")]
        self.assertEqual(names, ["Southeast Entrance 1", "West Entrance", "Southeast Entrance 2"])
        central = client.get("/api/mall?mall=central-park-mall").json
        store = next(place["id"] for floor in central["floors"] for place in floor["places"]
                     if not place["facility"] and place["category"] == "fnb")
        detail = client.get(f"/api/places/{store}?mall=central-park-mall")
        self.assertEqual(detail.status_code, 200)
        response = client.post("/api/reports?mall=central-park-mall", json={"place": store, "value": "long"})
        self.assertEqual(response.json["crowd"]["reports"], 1)
        self.assertEqual(client.get(f"/api/places/{store}?mall=grand-indonesia").status_code, 404)
        grand = client.get("/api/mall?mall=grand-indonesia").json
        origin, target = next(
            candidates[:2] for floor in grand["floors"]
            if len(candidates := [place for place in floor["places"] if "x" not in place and
                                  place["id"] not in floor.get("directoryMap", {}).get("positions", {})]) > 1
        )
        self.assertEqual(client.post("/api/route?mall=grand-indonesia", json={
            "origin": {"place": origin["id"]}, "destination": target["id"],
        }).status_code, 409)
        with closing(sqlite3.connect(self.db)) as db:
            self.assertEqual(db.execute("SELECT mall_id, tenant_id FROM queue_reports").fetchone(),
                             ("central-park-mall", store))

    def test_jakarta_per_mall_files_load_without_combined_catalog(self):
        dataset = Path(__file__).resolve().parents[1] / "data"
        directory = self.data / "mallmate-per-mall"
        directory.mkdir()
        mall_ids = set()
        for path in (dataset / directory.name).glob("*.json"):
            source = path.read_bytes()
            mall_ids.add(json.loads(source)["id"])
            (directory / path.name).write_bytes(source)
        for plan in (dataset / directory.name).glob("*/floor-plans.json"):
            target = directory / plan.parent.name / plan.name
            target.parent.mkdir()
            target.write_bytes(plan.read_bytes())
        primary = load_jakarta(dataset)
        fallback = load_jakarta(self.data)
        self.assertEqual(fallback, {mall_id: primary[mall_id] for mall_id in mall_ids})

    def test_combined_catalog_does_not_add_options_or_override_per_mall_coordinates(self):
        dataset = Path(__file__).resolve().parents[1] / "data"
        directory = self.data / "mallmate-per-mall"
        directory.mkdir()
        path = dataset / directory.name / "central-park-mall.json"
        local = json.loads(path.read_bytes())
        legacy_only = {**local, "id": "legacy-only"}
        (self.data / "mallmate-jakarta.json").write_text(
            json.dumps({"malls": [local, legacy_only]}), encoding="utf-8"
        )
        store = next(place for place in local["locations"] if place["pin"])
        store["pin"] = {"x": 555, "y": 270}
        (directory / path.name).write_text(json.dumps(local), encoding="utf-8")
        malls = load_jakarta(self.data)
        self.assertEqual(set(malls), {local["id"]})
        mall = malls[local["id"]]
        mapped = mall["places"][mall["pinPlaces"][store["record_id"]]]
        self.assertEqual((mapped["x"], mapped["y"]), (50, 50))

    def test_central_park_two_floor_route(self):
        dataset = Path(__file__).resolve().parents[1] / "data"
        directory = self.data / "mallmate-per-mall"
        directory.mkdir()
        filename = "central-park-mall.json"
        (directory / filename).write_bytes((dataset / directory.name / filename).read_bytes())
        graph = {
            "calibrated": False,
            "nodes": [{"id": "ground", "floor": "GFCP2", "x": 55, "y": 36},
                      {"id": "mezzanine", "floor": "LMCP2", "x": 64, "y": 33}],
            "edges": [{"from": "ground", "to": "mezzanine", "kind": "escalator", "weight": 1}],
            "anchors": {"central-park-mall/directory/376": "ground",
                        "central-park-mall/directory/367": "mezzanine"},
        }
        (self.data / "central-park-mall-routing.json").write_text(json.dumps(graph), encoding="utf-8")
        client = self.make_client()
        url_suffix = "?mall=central-park-mall"
        mall = client.get("/api/mall" + url_suffix).json
        places = [p for floor in mall["floors"] for p in floor["places"]]
        connectors = [p for p in places if p["category"] == "escalator" and p["floor"] in {"GFCP2", "LMCP2"}]
        self.assertEqual({p["floor"] for p in connectors}, {"GFCP2", "LMCP2"})
        self.assertTrue(all(p["id"] in mall["routing"]["anchors"] for p in connectors))
        uniqlo = next(p["id"] for p in places if p["name"] == "UNIQLO")
        ramen = next(p["id"] for p in places if p["name"] == "RAMEN YA! (Central Park 2)")
        response = client.post("/api/route" + url_suffix, json={"origin": {"place": uniqlo}, "destination": ramen})
        result = response.json
        self.assertEqual(response.status_code, 200)
        self.assertIsNone(result["meters"])
        self.assertIsNone(result["seconds"])
        transition = next(step for step in result["steps"] if step["kind"] == "escalator")
        self.assertEqual((transition["start"]["floor"], transition["end"]["floor"]), ("GFCP2", "LMCP2"))
        response = client.post("/api/route" + url_suffix, json={
            "origin": {"place": uniqlo}, "destination": ramen, "stepFree": True,
        })
        self.assertEqual(response.json["error"], "no_step_free")

    def test_escalator_option_across_the_active_malls(self):
        dataset = Path(__file__).resolve().parents[1] / "data"
        client = create_app(dataset, self.db, provider=self.provider).test_client()
        examples = (
            ("central-park-mall", "UNIQLO", "RAMEN YA! (Central Park 2)",
             [("GROUND FLOOR", "LOWER GROUND MEZZANINE")]),
            ("grand-indonesia", "Love, Bonito", "Converse", [("1", "2")]),
            ("kota-kasablanka", "Zara", "Gyu-Kaku", [("G", "UG")]),
            ("pacific-place-mall", "Princess Nail", "Hugo Boss",
             [("B1 Floor", "Lower Ground"), ("Lower Ground", "Ground Floor")]),
            ("summarecon-mall-kelapa-gading", "iBox", "Braun Buffel", [("lantai dasar", "lantai 1")]),
        )
        for mall_id, origin, destination, expected in examples:
            with self.subTest(mall=mall_id):
                query = {"mall": mall_id}
                mall = client.get("/api/mall", query_string=query).json
                floors = {floor["id"]: floor["label"] for floor in mall["floors"]}
                places = {name: next(place for floor in mall["floors"] for place in floor["places"]
                                     if place["name"] == name and "x" in place) for name in (origin, destination)}
                payload = {"origin": {"place": places[origin]["id"]}, "destination": places[destination]["id"]}
                reply = client.post("/api/route", json={**payload, "transfer": "escalator"}, query_string=query)
                self.assertEqual(reply.status_code, 200)
                result = reply.json
                self.assertNotIn("remaining", result)
                steps = result["steps"]
                transfers = [step for step in steps if step["kind"] != "walk"]
                self.assertTrue(all(step["kind"] == "escalator" for step in transfers))
                self.assertEqual([(floors[step["start"]["floor"]], floors[step["end"]["floor"]])
                                  for step in transfers], expected)
                self.assertTrue(all(step["kind"] == "walk" and len(step["points"]) > 2 for step in (steps[0], steps[-1])))
                accessible = client.post("/api/route", json={**payload, "transfer": "lift"}, query_string=query).json
                self.assertIn("lift", [step["kind"] for step in accessible["steps"]])
                self.assertNotIn("escalator", [step["kind"] for step in accessible["steps"]])

    def test_pacific_place_coordinate_route(self):
        dataset = Path(__file__).resolve().parents[1] / "data"
        client = create_app(dataset, self.db, provider=self.provider).test_client()
        query = "?mall=pacific-place-mall"
        mall = client.get("/api/mall" + query).json
        basement = next(floor for floor in mall["floors"] if floor["id"] == "lb")
        self.assertGreater(len(set(basement["shape"])), 4)
        places = [place for floor in mall["floors"] for place in floor["places"]]
        start = next(place for place in places if place["name"] == "Princess Nail")
        end = next(place for place in places if place["name"] == "Hugo Boss")
        response = client.post("/api/route" + query, json={"origin": {"place": start["id"]}, "destination": end["id"]})
        self.assertTrue(response.json["inferred"])
        steps = response.json["steps"]
        self.assertEqual([step["kind"] for step in steps], ["walk", "lift", "walk"])
        self.assertEqual((steps[1]["start"]["floor"], steps[1]["end"]["floor"]), ("lb", "lg"))
        self.assertGreater(len(steps[0]["points"]), 2)
        self.assertEqual(basement["coordinateSource"], "floorplan")
        self.assertTrue(basement["geometry"]["rooms"])

    def test_all_catalog_malls_have_maps_and_a_same_floor_route(self):
        dataset = Path(__file__).resolve().parents[1] / "data"
        malls = load_jakarta(dataset)
        client = create_app(dataset, self.db, provider=self.provider).test_client()
        self.assertEqual(len(malls), 5)
        for mall_id, mall in malls.items():
            with self.subTest(mall=mall_id):
                query = f"?mall={mall_id}"
                self.assertTrue(all(floor["shape"] for floor in mall["floors"].values()))
                for floor in mall["floors"].values():
                    positioned = [place for place in floor["places"] if "x" in place and not place["facility"]]
                    for start, end in combinations(positioned, 2):
                        result = client.post("/api/route" + query, json={
                            "origin": {"place": start["id"]}, "destination": end["id"],
                        })
                        if result.status_code == 200:
                            break
                    else:
                        continue
                    break
                else:
                    self.fail("No same-floor route for positioned stores")

    def test_lobby_compass_appears_in_access_data(self):
        dataset = Path(__file__).resolve().parents[1] / "data"
        client = create_app(dataset, self.db, provider=self.provider).test_client()
        query = "?mall=grand-indonesia"
        result = client.get("/api/mall" + query).json
        access = {item["name"]: item for item in result["access"]}
        self.assertEqual(access["Amarta Lobby"]["compass"], "West")
        self.assertEqual(access["Shinta Lobby"]["compass"], "Southeast")
        self.assertIsNone(access["Pandawa Lobby, West Mall"]["compass"])
        self.assertIsNone(access["Pandawa Lobby, West Mall"]["position"])
        indoor = {place["id"]: (floor["label"], place) for floor in result["floors"] for place in floor["places"]}
        floor, lobby = indoor[access["Shinta Lobby"]["place"]]
        self.assertEqual((floor, lobby["name"], lobby["compass"]), ("Ground", "Shinta Lobby", "Southeast"))
        self.assertIn("x", lobby)

    def test_mall_access_and_floor_directories_for_all_catalogs(self):
        dataset = Path(__file__).resolve().parents[1] / "data"
        client = create_app(dataset, self.db, provider=self.provider).test_client()
        for path in sorted((dataset / "mallmate-per-mall").glob("*.json")):
            raw = json.loads(path.read_bytes())
            mall = client.get("/api/mall", query_string={"mall": raw["id"]}).json
            with self.subTest(mall=raw["id"]):
                self.assertEqual(sum(not p["facility"] for floor in mall["floors"] for p in floor["places"]),
                                 len(raw["locations"]))
                plotted = [p for p in mall["access"] if p["position"] is not None]
                self.assertEqual(len(plotted), sum(bool(p["point"]) for p in raw["access_points"]))
                self.assertTrue(all(0 <= value <= 100 for p in plotted for value in p["position"]))
                self.assertEqual({p["id"] for p in mall["access"]}, {p["access_id"] for p in raw["access_points"]})
                self.assertTrue(mall["accessOutlines"])
        central = client.get("/api/mall?mall=central-park-mall").json
        central_ground = next(floor for floor in central["floors"] if floor["id"] == "GF")
        self.assertEqual(sum(p["category"] == "emergency_exit" and "x" in p for p in central_ground["places"]), 9)
        kota = client.get("/api/mall?mall=kota-kasablanka").json
        dropoff = next(p for p in kota["access"] if p["name"] == "Yellow Lobby drop-off area")
        basement = next(floor for floor in kota["floors"] if floor["label"] == "B1")
        place = next(p for p in basement["places"] if p["id"] == dropoff["place"])
        self.assertNotIn("x", place)
        ground = next(floor for floor in kota["floors"] if floor["label"] == "G")
        unit = [p for p in ground["places"] if p["name"] in {"Kitchenette", "Djournal Coffee"}]
        self.assertEqual(len(unit), 2)
        self.assertEqual((unit[0]["x"], unit[0]["y"]), (unit[1]["x"], unit[1]["y"]))

    def test_kota_interactive_floor_geometry_and_corridor_route(self):
        dataset = Path(__file__).resolve().parents[1] / "data"
        client = create_app(dataset, self.db, provider=self.provider).test_client()
        query = "?mall=kota-kasablanka"
        data = client.get("/api/mall" + query).json
        plans = {floor["label"]: floor for floor in data["floors"] if floor["coordinateSource"] == "floorplan"}
        self.assertEqual(set(plans), {"LG", "G", "UG", "1st", "2nd", "3rd"})
        self.assertTrue(all("referencePlan" not in floor for floor in data["floors"]))
        for floor in plans.values():
            self.assertGreater(len(floor["geometry"]["outline"]), 10)
            self.assertTrue(floor["geometry"]["voids"])
            self.assertTrue(floor["geometry"]["rooms"])
        ug = plans["UG"]
        gyu = next(place for place in ug["places"] if place["name"] == "Gyu-Kaku")
        self.assertEqual(gyu["unit"], "FSU-02")
        self.assertTrue(55 < gyu["x"] < 61 and 88 < gyu["y"] < 93)
        room = next(room for room in ug["geometry"]["rooms"] if room.get("place") == gyu["id"])
        self.assertEqual(room["label"][:2], [gyu["x"], gyu["y"]])
        ground = {place["name"]: place for place in plans["G"]["places"]}
        start, end = ground["H&M"], ground["Zara"]
        response = client.post("/api/route" + query, json={"origin": {"place": start["id"]}, "destination": end["id"]})
        self.assertEqual(response.status_code, 200)
        result = response.json
        self.assertEqual(result["coordinateSource"], "floorplan")
        points = result["steps"][0]["points"]
        self.assertGreater(len(points), 2)
        mall = load_jakarta(dataset)["kota-kasablanka"]
        mask = mall["floors"][plans["G"]["id"]]["walkable"]
        self.assertTrue(all(mask[int(point["y"] * len(mask) / 100)][int(point["x"] * len(mask) / 100)] == "1"
                            for point in points[1:-1]))
        for floor in plans.values():
            corridors = floor["geometry"]["corridors"]
            self.assertEqual(corridors["size"], len(mask))
            self.assertTrue(corridors["runs"])

    def test_kota_walks_to_lift_and_continues_on_destination_floor(self):
        dataset = Path(__file__).resolve().parents[1] / "data"
        client = create_app(dataset, self.db, provider=self.provider).test_client()
        query = "?mall=kota-kasablanka"
        mall = client.get("/api/mall" + query).json
        floors = {floor["id"]: floor["label"] for floor in mall["floors"]}
        places = {place["name"]: place for floor in mall["floors"] for place in floor["places"]}
        for origin, destination, landings in (
            ("Gyu-Kaku", "Zara", [("UG", "G")]),
            ("Zara", "Wayang Bistro", [("G", "2nd"), ("2nd", "3rd")]),
        ):
            with self.subTest(origin=origin, destination=destination):
                response = client.post("/api/route" + query, json={
                    "origin": {"place": places[origin]["id"]},
                    "destination": places[destination]["id"], "stepFree": True,
                })
                self.assertEqual(response.status_code, 200)
                steps = response.json["steps"]
                self.assertEqual([step["kind"] for step in steps], ["walk", "lift"] * len(landings) + ["walk"])
                self.assertEqual([(floors[step["start"]["floor"]], floors[step["end"]["floor"]])
                                  for step in steps if step["kind"] == "lift"], landings)
                for previous, following in zip(steps, steps[1:]):
                    self.assertEqual(previous["end"], following["start"])
                self.assertTrue(all(len(step["points"]) > 2 for step in steps if step["kind"] == "walk"))

    def test_lippo_and_summarecon_use_supplied_floor_shapes_and_routes(self):
        dataset = Path(__file__).resolve().parents[1] / "data"
        for mall, coverage, names, steps in (
            ("lippo-mall-puri", 5, ("ADIDAS", "NEW BALANCE"), ["walk"]),
            ("summarecon-mall-kelapa-gading", 15, ("iBox", "Braun Buffel"), ["walk", "lift", "walk"]),
        ):
            with self.subTest(mall=mall):
                source = dataset / "archived-malls" if mall == "lippo-mall-puri" else dataset
                client = create_app(source, self.db, provider=self.provider).test_client()
                query = f"?mall={mall}"
                data = client.get("/api/mall" + query).json
                plans = [floor for floor in data["floors"] if floor["coordinateSource"] == "floorplan"]
                self.assertEqual(len(plans), coverage)
                self.assertTrue(all(floor["geometry"]["rooms"] and floor["geometry"]["corridors"]["runs"]
                                    for floor in plans))
                if mall == "summarecon-mall-kelapa-gading":
                    duplicate = next(floor for floor in data["floors"] if floor["id"] == "mkg-5/lantai-3")
                    self.assertEqual(duplicate["coordinateSource"], "indoor")
                places = [place for floor in plans for place in floor["places"]]
                self.assertEqual(len({place["id"] for place in places}), len(places))
                start, end = (next(place for place in places if place["name"] == name and "x" in place) for name in names)
                response = client.post("/api/route" + query, json={
                    "origin": {"place": start["id"]}, "destination": end["id"],
                })
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json["coordinateSource"], "floorplan")
                self.assertEqual([step["kind"] for step in response.json["steps"]], steps)

    def test_mall_layout_enriches_directory_without_replacing_listings_or_positions(self):
        dataset = Path(__file__).resolve().parents[1] / "data"
        malls = load_jakarta(dataset)
        for mall_id, actual in malls.items():
            raw = json.loads((dataset / "mallmate-per-mall" / f"{mall_id}.json").read_bytes())
            directory = directory_mall(raw, {})
            self.assertEqual({p["id"]: (p["name"], p["unit"]) for p in actual["places"].values() if not p["facility"]},
                             {p["id"]: (p["name"], p["unit"]) for p in directory["places"].values() if not p["facility"]})
            for place in directory["places"].values():
                if "x" in place and "x" not in actual["places"][place["id"]]:
                    floor = actual["floors"][actual["places"][place["id"]]["floor"]]
                    point = floor["directoryMap"]["positions"][place["id"]]
                    self.assertEqual((point["x"], point["y"]), (place["x"], place["y"]))

        kota = malls["kota-kasablanka"]
        marugame, roti = (next(p for p in kota["places"].values() if p["name"] == name and
                                kota["floors"][p["floor"]]["label"] == "LG")
                          for name in ("Marugame Udon", "Roti'O"))
        route = suggest_route(kota, marugame, roti)
        self.assertEqual(route["mapSource"], "directory")
        self.assertEqual(route["coordinateSource"], "geographic")
        self.assertTrue(route["steps"][0]["points"])

    def test_additional_plans_preserve_levels_and_resolve_mapped_lifts(self):
        dataset = Path(__file__).resolve().parents[1] / "data"
        malls = load_jakarta(dataset)
        for mall_id, count in (("central-park-mall", 23), ("grand-indonesia", 12), ("pacific-place-mall", 9)):
            with self.subTest(mall=mall_id):
                floors = [floor for floor in malls[mall_id]["floors"].values() if floor.get("geometry")]
                self.assertEqual(len(floors), count)
                self.assertTrue(all(floor["geometry"]["rooms"] and floor["geometry"]["corridors"]["runs"] for floor in floors))

        grand = malls["grand-indonesia"]
        level = next(floor for floor in grand["floors"].values() if floor["label"] == "1")
        stores = {place["name"]: place for place in level["places"]}
        self.assertEqual(stores["Love, Bonito"]["section"], "West Mall")
        self.assertEqual(stores["Digimap"]["section"], "East Mall")
        self.assertLess(stores["Love, Bonito"]["x"], stores["Digimap"]["x"])

        converse = next(place for place in grand["places"].values() if place["name"] == "Converse")
        route = suggest_route(grand, stores["Love, Bonito"], converse)
        self.assertEqual(route["coordinateSource"], "floorplan")
        self.assertEqual([step["kind"] for step in route["steps"]], ["walk", "lift", "walk"])
        self.assertEqual(route["steps"][1]["name"], "East lift near Central Department Store")
        self.assertTrue(all(len(route["steps"][i]["points"]) > 2 for i in (0, 2)))

    def test_nearest_lift_with_destination_service_and_partial_guidance(self):
        def place(id, floor, x=None, connector=None):
            return {"id": id, "name": id, "floor": floor, "category": "lift" if connector else "food",
                    "facility": bool(connector), "connector": connector, **({"x": x, "y": 50} if x is not None else {})}

        start, end = place("start", "g", 10), place("end", "1", 90)
        floors = {
            "g": [start, place("other", "g", 15, "other"), place("near", "g", 25, "near"),
                  place("far", "g", 55, "far")],
            "1": [end, place("near landing", "1", 20, "near"), place("far landing", "1", 85, "far")],
            "2": [place("other landing", "2", 15, "other")],
        }
        mall = {"floors": {id: {"id": id, "label": id, "section": None, "coordinateSource": "indoor",
                                "ratio": 1, "shape": ["1" * 40] * 40, "places": places}
                           for id, places in floors.items()}}
        route = suggest_route(mall, start, end)
        self.assertEqual([s["name"] for s in route["steps"] if s["kind"] == "lift"], ["near"])
        unmapped = place("unmapped", "1")
        route = suggest_route(mall, start, unmapped)
        self.assertEqual(route["remaining"], {"action": "find_store", "name": "near landing"})

        dataset = Path(__file__).resolve().parents[1] / "data"
        client = create_app(dataset / "archived-malls", self.db, provider=self.provider).test_client()
        query = "?mall=lippo-mall-puri"
        data = client.get("/api/mall" + query).json
        stores = {p["name"]: p for f in data["floors"] for p in f["places"]}
        payload = {"origin": {"place": stores["DAIRY QUEEN"]["id"]}, "destination": stores["NEW BALANCE"]["id"]}
        result = client.post("/api/route" + query, json=payload).json
        self.assertEqual(result["remaining"]["action"], "check_transfer")
        self.assertEqual(result["remaining"]["kind"], "escalator")
        self.assertEqual([step["kind"] for step in result["steps"]], ["walk"])
        self.assertEqual(client.post("/api/route" + query, json={**payload, "stepFree": True}).status_code, 409)

    def test_central_park_named_lifts_and_walk_from_a_map_point(self):
        dataset = Path(__file__).resolve().parents[1] / "data"
        client = create_app(dataset, self.db, provider=self.provider).test_client()
        query = "?mall=central-park-mall"
        mall = client.get("/api/mall" + query).json
        places = {place["name"]: place for floor in mall["floors"] for place in floor["places"]}
        origin = {"place": places["SEPHORA"]["id"]}
        response = client.post("/api/route" + query, json={"origin": origin, "destination": places["NIKE"]["id"]})
        self.assertEqual(response.status_code, 200)
        self.assertEqual([step["kind"] for step in response.json["steps"]], ["walk", "lift", "walk"])
        self.assertEqual(response.json["steps"][1]["name"], "PANORAMIC LIFT")

        uniqlo = places["UNIQLO"]
        payload = {"origin": {"place": uniqlo["id"]}, "destination": places["RAMEN YA! (Central Park 2)"]["id"]}
        response = client.post("/api/route" + query, json=payload)
        self.assertEqual(response.status_code, 200)
        steps = response.json["steps"]
        self.assertEqual([step["kind"] for step in steps], ["walk", "lift", "walk"])
        self.assertEqual(steps[1]["name"], "LIFT (Central Park 2)")
        self.assertEqual((steps[1]["start"]["floor"], steps[1]["end"]["floor"]), ("GFCP2", "LMCP2"))
        self.assertTrue(all(len(steps[i]["points"]) > 2 for i in (0, 2)))

        position = steps[0]["points"][1]
        response = client.post("/api/route" + query, json={"origin": position, "nearestLift": True})
        self.assertEqual(response.status_code, 200)
        floor = next(floor for floor in mall["floors"] if floor["id"] == uniqlo["floor"])
        lift = next(place for place in floor["places"] if place["name"] == "LIFT (Central Park 2)")
        self.assertEqual(response.json["destination"], lift["id"])
        self.assertEqual(response.json["steps"][0]["start"], position)
        self.assertEqual(response.json["steps"][0]["kind"], "walk")

    def test_supplied_store_logos_are_available_across_malls(self):
        dataset = Path(__file__).resolve().parents[1] / "data"
        client = create_app(dataset, self.db, provider=self.provider).test_client()
        for mall in client.get("/api/mall").json["malls"]:
            with self.subTest(mall=mall["id"]):
                data = client.get(f"/api/mall?mall={mall['id']}").json
                self.assertTrue(any(place.get("logo") for floor in data["floors"] for place in floor["places"]))
                self.assertFalse(any(place.get("logo") for floor in data["floors"] for place in floor["places"]
                                     if place["facility"]))
        data = client.get("/api/mall?mall=kota-kasablanka").json
        ug = next(floor for floor in data["floors"] if floor["label"] == "UG")
        gyu = next(place for place in ug["places"] if place["name"] == "Gyu-Kaku")
        with client.get(f"/tenant-logos/{gyu['logo']}") as response:
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.mimetype, "image/png")
        self.assertEqual(client.get("/tenant-logos/no-such-logo.png").status_code, 404)

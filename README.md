# MallMate

MallMate Jakarta is a browser-based hackathon demo for five Jakarta malls. Pick a start and destination, explore indoor floor maps, and check estimated queues and parking.

## Run locally

With Python 3.12 on Windows PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe app.py
```

Open `http://127.0.0.1:5000` and select a mall. Choose a start and destination, then select **Tampilkan rute** to start and **Lanjut** to advance.

To try coordinate-based routing, select **Pacific Place Mall** and route from **Princess Nail** to **Hugo Boss**. MallMate draws the path on B1, suggests a lift to Ground Floor, and draws the remaining path there. The lift link is inferred from matching lift identifiers. Confirm the connection and the walking path on site.

## Deploy to Vercel

Import this repo into Vercel with the **Flask** framework preset and the repository root as the project root. Deploy with the default build settings. You can also run `vercel` from the repo root with the Vercel CLI. Static assets are served from `public/`. Redeploy after changing mall JSON or environment variables.

Queue reports use SQLite. Local reports persist in `instance/mallmate.sqlite3`. On Vercel, the database lives in the function's writable `/tmp` directory. Reports can disappear on a cold start or redeploy and can differ across function instances. The website shows a demo notice. [Vercel Flask deployment](https://vercel.com/docs/frameworks/backend/flask) · [Vercel function filesystem](https://vercel.com/docs/functions/runtimes)

## Mall directories and floor plans

`data/mallmate-per-mall/*.json` supplies the mall selector, directory listings, floor assignments, and original coordinates. Open a mall folder under `data/mallmate-per-mall/<mall-id>/` to find its PDF and the derived `floor-plans.json`. Each plan records its PDF page and the applicable level. The app uses the derived geometry and matched coordinates in both map views.

| Mall | Supplied floor plans |
| --- | --- |
| Central Park | 23 plans across Central Park, Central Park 2, and Tribeca |
| Grand Indonesia | 12 levels with mapped positions across West Mall, East Mall, and Skybridge |
| Kota Kasablanka | LG, G, UG, and Levels 1–3 |
| Pacific Place | B1, Lower Ground, Ground, and Levels 1–6 |
| Summarecon Mall Kelapa Gading | 15 distinct floor plans |

The archived directories and reference plans are stored under `data/archived-malls/`.

**Floor directory** lists every store assigned to the selected floor. Select any row to show its unit, highlight its mapped position when available, or use it as a route endpoint. Directory records that share a documented unit share that unit’s map position. Summarecon’s MKG-5 Level 3 uses its directory coordinates because the supplied PDF repeats the Ground plan for that level.

Use the facility filter to highlight toilets, lifts, escalators, lobbies, and other amenities. Open **Mall access points** under the floor plan to see indoor access locations and a north-up map of published outdoor access coordinates. **Show on floor plan** opens the corresponding level when a matching facility or a floor is documented.

Select **3D** above a floor map to view the same outline, shops, facilities, and route from an angle. Drag to orbit, scroll or pinch to zoom, and select a shop to use it in the planner. The 2D view remains available on browsers without WebGL 2. The 3D viewer uses local, pinned Three.js 0.180.0 files in `public/vendor/three/`. [Three.js installation guide](https://threejs.org/manual/pages/installation.html)

Choose **Automatic**, **Lift (step-free)**, or **Escalator** under **Floor transfer**. MallMate draws walking arrows to the selected transfer, names its landing, and continues on the destination floor when the plans support the connection. Where the connection is uncertain, the planner can guide you to a reachable escalator or lift and ask you to check service. Corridor paths and approaches to store entrances are approximate. An optional local path graph takes precedence for covered stores. Routes without sufficient coordinates use floor, section, and unit guidance.

**Nearest lift** draws the walking route from a selected directory location to a mapped lift on the same floor. Central Park’s East, West, and Panoramic lift banks use the same names across the supplied directory levels.

MallMate matches the PNG pack in `templates/logos/` to store names and uses the logos on the 2D and 3D maps. Stores without a matching file use a bundled fallback logo where available or a name label. [Wikimedia Commons BOSS logos](https://commons.wikimedia.org/wiki/Category:SVG_logos_of_Hugo_Boss) · [Wikimedia Commons UNIQLO logos](https://commons.wikimedia.org/wiki/Category:SVG_logos_of_Uniqlo) · [Princess Nail storefront from Pacific Place](https://www.pacificplace.co.id/directory/princess-nail-uG4bC)

## Add a custom routing demo

A standalone demo with an empty `data/mallmate-per-mall/` directory can use a custom `data/mall-directory.json`. Restart locally or redeploy after changing the file. Coordinates are numeric percentages from 0 to 100 with the origin at the top left. Use stable string IDs so the routing graph and queue reports stay linked to the same places.

```json
{
  "id": "example-mall",
  "mall": "Example Mall",
  "floors": [
    {
      "id": "g",
      "label": "G",
      "tenants": [
        {"id": "cafe", "name": "Example Café", "unit": "G-01", "category": "cafe", "x": 25, "y": 35}
      ],
      "facilities": [
        {"id": "wc", "name": "Toilets", "category": "toilet", "x": 65, "y": 35}
      ]
    }
  ]
}
```

Optional fields include the mall and tenants’ `besttime_venue_id`, a mall-level `entrances` array of objects with `name` and optional numeric `lat` and `lng`, and each place’s `unit`. Categories such as `fashion`, `cafe`, `food`, and `toilet` match the quick filters. If your directory exporter uses a different nested format, map its fields to this format before dropping in the file.

For turn-by-turn directions, add `mall-routing.json` alongside the directory. Use the same floor IDs and coordinate space. Each place with directions needs a door node in `anchors`.

```json
{
  "nodes": [
    {"id": "cafe-door", "floor": "g", "x": 25, "y": 44},
    {"id": "wc-door", "floor": "g", "x": 65, "y": 44}
  ],
  "edges": [
    {"from": "cafe-door", "to": "wc-door", "meters": 32}
  ],
  "anchors": {"cafe": "cafe-door", "wc": "wc-door"}
}
```

Walk edges can include a `landmarks` array of names. Edges work both ways unless `one_way` is true. Cross-floor edges require `kind` set to `lift`, `escalator`, or `stairs`, a positive `seconds` estimate including the expected wait, and `meters` (use 0 for vertical links). An optional `name` identifies the connector.

To add a route to one of the Jakarta malls, name the graph `data/<mall-id>-routing.json`. Anchors can use the dataset's original `record_id` or `facility_id`. When the drawing has no verified scale, set `"calibrated": false` and give each edge a positive `weight` in place of distances and seconds. The app then labels the path approximate and omits distance and duration.

## Optional live signals

For local development, put your keys in the project root’s `.env` file and restart the app. Git ignores this file. For Vercel, set the same variable names in the project’s environment settings.

```dotenv
BESTTIME_PUBLIC_KEY=
BESTTIME_PRIVATE_KEY=
TOMTOM_API_KEY=
```

| Variable | Used for | Mall data required |
| --- | --- | --- |
| `BESTTIME_PUBLIC_KEY` | Hourly forecasts | Existing BestTime venue IDs |
| `BESTTIME_PRIVATE_KEY` | Current busyness | Existing BestTime venue IDs with live coverage |
| `TOMTOM_API_KEY` | Live road congestion in the parking view | A mall’s `traffic_point` or custom entrance coordinates |

Set `besttime_venue_id` in the corresponding `data/mallmate-per-mall/<mall-id>.json` for each BestTime venue you want to use. Put the mall’s venue ID at the top level or a store’s venue ID inside its `locations` entry.

The TomTom points are configured for all five active malls in their per-mall JSON files. Each point samples the nearest road segment. The **Road congestion** meter shows **TomTom live** after a successful response and uses a simulated estimate when live data is unavailable.

The app labels simulated fallbacks and live or forecast signals separately. The home crowd list considers up to seven tenants, prioritizing BestTime venue IDs and recent reports. Details use the selected tenant’s available signals. Parking and café waits are estimates. [BestTime API reference](https://documentation.besttime.app/) · [TomTom Flow Segment Data](https://docs.tomtom.com/traffic-api/documentation/tomtom-maps/v1/traffic-flow/flow-segment-data)

## Run the tests

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

The tests use temporary SQLite files and mocked provider responses.

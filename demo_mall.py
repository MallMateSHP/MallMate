DIRECTORY = {
    "id": "demo-mall", "mall": "MallMate Demo Mall",
    "entrances": [{"name": "East"}, {"name": "West"}],
    "floors": [
        {"id": "g", "label": "G", "tenants": [
            {"id": "uniqlo", "name": "UNIQLO", "unit": "G-01", "category": "fashion", "x": 20, "y": 31},
            {"id": "zara", "name": "Zara", "unit": "G-02", "category": "fashion", "x": 48, "y": 31},
            {"id": "sephora", "name": "Sephora", "unit": "G-03", "category": "beauty", "x": 48, "y": 72},
            {"id": "food-hall", "name": "Food Hall", "unit": "G-04", "category": "food", "x": 75, "y": 72},
        ], "facilities": [
            {"id": "lift-g", "name": "Lift B", "category": "lift", "x": 80, "y": 31},
            {"id": "esc-g", "name": "Escalator A", "category": "escalator", "x": 20, "y": 72},
        ]},
        {"id": "1", "label": "L1", "tenants": [
            {"id": "kopi", "name": "Kopi Kenangan", "unit": "L1-01", "category": "cafe", "x": 50, "y": 30},
            {"id": "books", "name": "Bookshop", "unit": "L1-02", "category": "shopping", "x": 25, "y": 30},
            {"id": "cinema", "name": "Cinema", "unit": "L1-03", "category": "entertainment", "x": 50, "y": 72},
        ], "facilities": [
            {"id": "lift-1", "name": "Lift B", "category": "lift", "x": 80, "y": 30},
            {"id": "esc-1", "name": "Escalator A", "category": "escalator", "x": 20, "y": 72},
            {"id": "wc", "name": "Toilets", "category": "toilet", "x": 80, "y": 72},
        ]},
    ],
}

ROUTING = {
    "nodes": [
        {"id": node, "floor": floor, "x": x, "y": y}
        for floor, points in {
            "g": [("g-west", 20, 50), ("g-mid", 48, 50), ("g-east", 80, 50),
                  ("g-door", 20, 39), ("g-lift", 80, 39), ("g-esc", 20, 62)],
            "1": [("1-west", 20, 50), ("1-mid", 50, 50), ("1-east", 80, 50),
                  ("1-lift", 80, 39), ("1-esc", 20, 62)],
        }.items() for node, x, y in points
    ],
    "edges": [
        {"from": start, "to": end, "meters": meters, **extra}
        for start, end, meters, extra in [
            ("g-door", "g-west", 4, {}),
            ("g-west", "g-mid", 22, {"landmarks": ["Zara", "Sephora"]}),
            ("g-mid", "g-east", 23, {}),
            ("g-east", "g-lift", 4, {}),
            ("g-west", "g-esc", 4, {}),
            ("1-west", "1-mid", 20, {}),
            ("1-mid", "1-east", 20, {}),
            ("1-east", "1-lift", 4, {}),
            ("1-west", "1-esc", 4, {}),
            ("g-lift", "1-lift", 0, {"kind": "lift", "seconds": 60, "name": "Lift B"}),
            ("g-esc", "1-esc", 0, {"kind": "escalator", "seconds": 28, "name": "Escalator A"}),
        ]
    ],
    "anchors": {
        "uniqlo": "g-door", "zara": "g-mid", "sephora": "g-mid", "food-hall": "g-east",
        "lift-g": "g-lift", "esc-g": "g-esc", "kopi": "1-mid", "books": "1-west",
        "cinema": "1-mid", "lift-1": "1-lift", "esc-1": "1-esc", "wc": "1-east",
    },
}

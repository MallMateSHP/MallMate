from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
import json
import os
from threading import Lock
from time import monotonic
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

from mall_map import number

JAKARTA = ZoneInfo("Asia/Jakarta")
DEMO_HOURS = [12, 10, 8, 8, 8, 10, 14, 18, 23, 32, 44, 55,
              68, 73, 70, 66, 65, 72, 80, 77, 63, 51, 32, 19]
REPORT_SCORES = {"empty": 10, "short": 50, "long": 90}


def band(score):
    return next(label for top, label in ((30, "quiet"), (60, "moderate"), (85, "busy"), (100, "packed"))
                if score <= top)


def measure(score, source):
    score = round(max(0, min(100, score)))
    return {"score": score, "band": band(score), "source": source}


def demo_mall(hour):
    return min(100, DEMO_HOURS[hour.hour] + (9 if hour.weekday() >= 5 else 0))


def tenant_baseline(score, place, hour):
    if place["category"] in {"cafe", "coffee", "food", "restaurant"}:
        return score + (12 if hour.hour in (12, 13, 18, 19, 20) else -6)
    return score


def this_hour(now):
    return now.replace(minute=0, second=0, microsecond=0)


class Providers:
    def __init__(self):
        self.public_key = os.getenv("BESTTIME_PUBLIC_KEY")
        self.private_key = os.getenv("BESTTIME_PRIVATE_KEY")
        self.tomtom_key = os.getenv("TOMTOM_API_KEY")
        self.cache = {}
        self.lock = Lock()

    def _fetch(self, url, params, method="GET"):
        request = Request(f"{url}?{urlencode(params)}", method=method)
        with urlopen(request, timeout=3) as response:
            return json.load(response)

    def _cached(self, key, fetch):
        with self.lock:
            cached = self.cache.get(key)
            if cached and cached[0] > monotonic():
                return cached[1]
        try:
            value = fetch()
        except (OSError, ValueError, TypeError, AttributeError, KeyError):
            value = None
        with self.lock:
            self.cache[key] = (monotonic() + (300 if value is not None else 30), value)
        return value

    def forecast(self, venue):
        if not (venue and self.public_key):
            return None

        def fetch():
            data = self._fetch("https://besttime.app/api/v1/forecasts/week/raw2",
                               {"venue_id": venue, "api_key_public": self.public_key})
            if data.get("status") != "OK":
                return None
            return {day["day_int"]: day["day_raw"] for day in data["analysis"]["week_raw"]
                    if type(day["day_int"]) is int and isinstance(day["day_raw"], list)}

        return self._cached(("forecast", venue), fetch)

    def live(self, venue):
        if not (venue and self.private_key):
            return None

        def fetch():
            data = self._fetch("https://besttime.app/api/v1/forecasts/live",
                               {"venue_id": venue, "api_key_private": self.private_key}, "POST")
            if data.get("status") != "OK":
                return None
            analysis = data["analysis"]
            live = analysis.get("venue_live_busyness")
            forecast = analysis.get("venue_forecasted_busyness")
            return {
                "live": live if analysis.get("venue_live_busyness_available") is True and number(live, 0, 100) else None,
                "forecast": forecast if analysis.get("venue_forecast_busyness_available") is True
                and number(forecast, 0, 100) else None,
            }

        return self._cached(("live", venue), fetch)

    def traffic(self, location):
        if not self.tomtom_key:
            return None
        lat, lng = location.get("lat"), location.get("lng")
        if not number(lat, -90, 90) or not number(lng, -180, 180):
            return None
        point = lat, lng

        def fetch():
            data = self._fetch("https://api.tomtom.com/traffic/services/4/flowSegmentData/relative0/10/json",
                               {"key": self.tomtom_key, "point": f"{lat},{lng}",
                                "unit": "kmph", "openLr": "false"})["flowSegmentData"]
            if data.get("roadClosure") is True:
                return 100, True
            speed, free = data["currentSpeed"], data["freeFlowSpeed"]
            if number(speed, 0, 500) and number(free, 0.01, 500):
                return max(0, 100 * (1 - speed / free)), False
            return None

        return self._cached(("traffic", point), fetch)


def forecast_at(week, hour):
    if not week:
        return None
    day = hour - timedelta(days=hour.hour < 6)
    values = week.get(day.weekday(), [])
    index = (hour.hour - 6) % 24
    if index < len(values) and number(values[index], 0, 100):
        return values[index]
    return None


def current_signals(provider, venue):
    return provider.live(venue) or {}, provider.forecast(venue)


def base_measure(current, week, hour, fallback):
    for value, source in ((current.get("live"), "live"),
                          (current.get("forecast"), "forecast"),
                          (forecast_at(week, hour), "forecast")):
        if value is not None:
            return measure(value, source)
    return fallback


def crowd(place, signals, mall_signal, mall_week, reports, now, *, include_trend=False):
    current, week = signals
    source = "mall" if mall_signal["source"] != "demo" else "demo"
    base = base_measure(current, week, now, measure(tenant_baseline(mall_signal["score"], place, now), source))
    count, average = reports
    weight = min(0.5, count * 0.1)
    result = measure(base["score"] * (1 - weight) + (average or 0) * weight, base["source"])
    result["reports"] = count
    if place["category"] in {"cafe", "coffee"}:
        result["wait"] = round(10 * (result["score"] / 100) ** 4)
    if include_trend:
        trend = []
        for offset in range(-2, 5):
            hour = this_hour(now) + timedelta(hours=offset)
            value = forecast_at(week, hour)
            fallback = forecast_at(mall_week, hour)
            estimate = (measure(value, "forecast") if value is not None else
                        measure(tenant_baseline(fallback if fallback is not None else demo_mall(hour), place, hour),
                                "mall" if fallback is not None else "demo"))
            trend.append({"hour": hour.strftime("%H:%M"), **estimate})
        result["trend"] = trend
    return result


def entrance_signal(provider, entrance, index):
    result = provider.traffic(entrance)
    score, closed = result if result is not None else (min(95, 28 + 44 * index), False)
    return {**entrance, **measure(score, "tomtom" if result is not None else "demo"), "closed": closed}


def parking(mall_signal, mall_week, entrances, now, *, road_segment=None):
    open_entrances = [item for item in entrances if not item["closed"]]
    best = min(open_entrances, key=lambda entry: entry["score"], default=None)
    traffic = sum(item["score"] for item in entrances) / len(entrances) if entrances else 50
    sources = {entry["source"] for entry in entrances}
    traffic_source = "mixed" if len(sources) > 1 else next(iter(sources), "demo")
    traffic_signal = measure(traffic, traffic_source)
    if road_segment is not None:
        traffic, closed = road_segment
        traffic_signal = {**measure(traffic, "tomtom"), "closed": closed}
    windows = []
    for offset in range(1, 5):
        hour = this_hour(now) + timedelta(hours=offset)
        forecast = forecast_at(mall_week, hour)
        score = demo_mall(hour) if forecast is None else forecast
        window_source = "demo" if forecast is None else "forecast"
        windows.append({"hour": hour.strftime("%H:%M"), **measure(0.6 * score + 0.4 * traffic, window_source)})
    return {
        **measure(0.6 * mall_signal["score"] + 0.4 * traffic, "estimated"),
        "mall": mall_signal, "traffic": traffic_signal,
        "entrances": entrances, "best": best, "quietest": min(windows, key=lambda item: item["score"]),
    }


def overview(provider, mall, places, reports, *, include_parking=False, include_trend=False):
    now = datetime.now(JAKARTA)
    with ThreadPoolExecutor(max_workers=8) as pool:
        mall_request = pool.submit(current_signals, provider, mall["besttime"])
        place_requests = [pool.submit(current_signals, provider, place["besttime"]) for place in places]
        entrance_requests = [
            pool.submit(entrance_signal, provider, entrance, i)
            for i, entrance in enumerate(mall["entrances"]) if include_parking
        ]
        traffic_point = mall.get("traffic_point")
        road_request = pool.submit(provider.traffic, traffic_point) if include_parking and traffic_point else None
        current, week = mall_request.result()
        mall_signal = base_measure(current, week, now, measure(demo_mall(now), "demo"))
        scores = {
            place["id"]: crowd(place, request.result(), mall_signal, week,
                               reports.get(place["id"], (0, None)), now, include_trend=include_trend)
            for place, request in zip(places, place_requests)
        }
        if not include_parking:
            return scores
        road_segment = road_request.result() if road_request else None
        return scores, parking(mall_signal, week, [request.result() for request in entrance_requests], now,
                               road_segment=road_segment)

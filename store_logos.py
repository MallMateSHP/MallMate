from collections import defaultdict
from html import unescape
import re
from unicodedata import normalize


def slug(name):
    plain = normalize("NFKD", unescape(name)).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", plain).strip("-")


def compact(key):
    return "".join(word for word in key.split("-") if word != "and")


def attach_store_logos(malls, folder):
    names, folded = defaultdict(list), defaultdict(list)
    files = set()
    for file in sorted(folder.glob("*.png")):
        key = re.sub(r"-[0-9a-f]{9}$", "", file.stem)
        if not key:
            continue
        files.add(file.name)
        names[key].append(file.name)
        folded[compact(key)].append(file.name)

    for mall in malls.values():
        for place in mall["places"].values():
            if place["facility"]:
                continue
            name = unescape(place["name"]).strip()
            shortened = re.sub(r"\s*(?:\([^)]*\)|\bPIM\s*[123])$", "", name, flags=re.IGNORECASE)
            keys = [slug(name), slug(shortened)]
            for key in dict.fromkeys(keys):
                matches = names.get(key) or folded.get(compact(key), [])
                if len(matches) == 1:
                    place["logo"] = matches[0]
                    break
    return files

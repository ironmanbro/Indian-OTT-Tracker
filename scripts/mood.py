"""Mood scores: how mentally demanding (load) and how intense a movie feels, each 0..1."""
import json


def compute_mood(genres, themes, runtime, weights):
    load, intensity = weights["base"]
    for g in genres:
        dl, di = weights["genres"].get(g, (0, 0))
        load, intensity = load + dl, intensity + di
    for t in themes:
        dl, di = weights["themes"].get(t, (0, 0))
        load, intensity = load + dl, intensity + di
    load += (runtime - 120) * weights["runtime_per_min_over_120"]
    clamp = lambda v: round(min(1.0, max(0.0, v)), 2)
    return clamp(load), clamp(intensity)


def load_overrides(path):
    """{imdb_id: {"load": x, "intensity": y}}; a missing file means no overrides."""
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return {}


def apply_overrides(movie, overrides):
    o = overrides.get(movie.get("imdb_id"))
    if o:
        movie["load"], movie["intensity"] = o["load"], o["intensity"]
    return movie

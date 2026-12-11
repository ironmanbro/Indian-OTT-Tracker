import json
import os

from mood import apply_overrides, compute_mood

W = json.load(open(os.path.join(os.path.dirname(__file__), "..", "mood_weights.json"), encoding="utf-8"))


def test_comedy_family_is_easy_and_calm():
    load, intensity = compute_mood(["Comedy", "Family"], [], 100, W)
    assert load < 0.35 and intensity < 0.35


def test_thriller_mystery_is_demanding_and_intense():
    load, intensity = compute_mood(["Thriller", "Mystery"], [], 140, W)
    assert load > 0.65 and intensity > 0.65


def test_values_clamped():
    load, intensity = compute_mood(["Thriller", "Mystery", "Crime", "Horror", "War"] * 2, [], 300, W)
    assert load <= 1.0 and intensity <= 1.0
    load, intensity = compute_mood(["Comedy", "Family", "Romance", "Animation", "Music"] * 2, [], 60, W)
    assert load >= 0.0 and intensity >= 0.0


def test_keyword_raises_load():
    base = compute_mood(["Drama"], [], 120, W)[0]
    assert compute_mood(["Drama"], ["nonlinear-timeline"], 120, W)[0] > base


def test_override_wins():
    mv = {"imdb_id": "tt1", "load": 0.5, "intensity": 0.5}
    out = apply_overrides(mv, {"tt1": {"load": 0.9, "intensity": 0.1}})
    assert (out["load"], out["intensity"]) == (0.9, 0.1)
    assert apply_overrides({"imdb_id": "tt2", "load": 0.5, "intensity": 0.5}, {"tt1": {"load": 0.9, "intensity": 0.1}})["load"] == 0.5

"""Recompute mood scores (load, intensity) in a catalogue file offline. Re-run after editing weights or overrides."""
import argparse
import json
import os

from mood import apply_overrides, compute_mood, load_overrides

HERE = os.path.dirname(os.path.abspath(__file__))


def rescore(path):
    with open(os.path.join(HERE, "mood_weights.json"), encoding="utf-8") as f:
        weights = json.load(f)
    overrides = load_overrides(os.path.join(HERE, "..", "data", "mood_overrides.json"))
    with open(path, encoding="utf-8") as f:
        payload = json.load(f)
    for m in payload["movies"]:
        m["load"], m["intensity"] = compute_mood(m.get("genres") or [], m.get("themes") or [], m.get("runtime") or 0, weights)
        apply_overrides(m, overrides)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    os.replace(tmp, path)  # atomic, same as sync save()
    return len(payload["movies"])


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--file", default=os.path.join(HERE, "..", "public", "india_movies.json"))
    print(f"rescored {rescore(ap.parse_args().file)} movies")

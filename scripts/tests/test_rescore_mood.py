import json

from rescore_mood import rescore


def test_rescore_sets_unit_mood(tmp_path):
    p = tmp_path / "c.json"
    p.write_text(json.dumps({"region": "IN", "movies": [
        {"id": "1", "genres": ["Comedy"], "themes": [], "runtime": 100},
        {"id": "2", "genres": ["Thriller", "Crime"], "themes": ["murder"], "runtime": 150},
    ]}), encoding="utf-8")
    assert rescore(str(p)) == 2
    d = json.loads(p.read_text(encoding="utf-8"))
    assert d["region"] == "IN"
    for m in d["movies"]:
        assert 0 <= m["load"] <= 1 and 0 <= m["intensity"] <= 1

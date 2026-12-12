from sync_india_movies import to_show

SHOW = {
    "id": 7, "name": "Panchayat", "original_name": "Panchayat", "first_air_date": "2020-04-03", "original_language": "hi",
    "genres": [{"name": "Comedy"}, {"name": "Action & Adventure"}], "number_of_seasons": 3, "number_of_episodes": 24,
    "episode_run_time": [], "last_episode_to_air": {"runtime": 35}, "external_ids": {"imdb_id": "tt1"},
    "keywords": {"results": [{"name": "Small Town"}]}, "created_by": [{"name": "A"}],
    "watch/providers": {"results": {"IN": {"flatrate": [{"provider_name": "Amazon Prime Video"}]}}},
}


def test_to_show_shape():
    s = to_show(SHOW)
    assert (s["id"], s["title"], s["year"], s["seasons"], s["runtime"]) == ("tv-7", "Panchayat", 2020, 3, 35)
    assert s["genres"] == ["Comedy", "Action", "Adventure"]
    assert (s["imdb_id"], s["director"], s["themes"]) == ("tt1", "A", ["small-town"])


def test_to_show_skips_soaps_talk_and_daily_serials():
    assert to_show({**SHOW, "genres": [{"name": "Soap"}]}) is None
    assert to_show({**SHOW, "type": "Talk Show"}) is None
    assert to_show({**SHOW, "number_of_episodes": 900}) is None

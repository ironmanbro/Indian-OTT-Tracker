from sync_india_movies import to_movie, trim_overview


def detail(**o):
    d = {
        "id": 7, "title": "Film", "genres": [{"name": "Drama"}], "runtime": 120, "release_date": "2020-01-01",
        "watch/providers": {"results": {"IN": {"flatrate": [{"provider_name": "Netflix"}]}}},
        "credits": {"cast": [{"name": "A"}, {"name": "B"}], "crew": [{"job": "Director", "name": "D"}]},
        "keywords": {"keywords": []},
    }
    return {**d, **o}


def test_overview_comes_from_the_detail_response():
    assert to_movie(detail(overview="  A quiet  story.\n"))["overview"] == "A quiet story."
    assert to_movie(detail())["overview"] is None
    assert to_movie(detail(overview=""))["overview"] is None


def test_overview_trimmed_to_280_at_a_word():
    long = ("word " * 100).strip()
    out = trim_overview(long)
    assert len(out) <= 280 and out.endswith("…") and not out[:-1].endswith(" ")
    assert trim_overview("x" * 280) == "x" * 280

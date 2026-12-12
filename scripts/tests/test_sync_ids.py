from sync_india_movies import indian_ids


class FakeClient:
    """Returns the same two pages for every language except where `pages` says otherwise."""

    def __init__(self, pages):
        self.pages, self.calls = pages, []

    def discover(self, params):
        self.calls.append(params)
        results = self.pages.get((params["with_original_language"], params["page"]), [])
        return {"results": [{"id": i} for i in results]}


def test_indian_ids_dedupes_and_orders():
    c = FakeClient({("hi", 1): [1, 2], ("hi", 2): [3], ("ta", 1): [2, 4], ("ta", 2): [1, 5]})
    assert indian_ids(c, 2) == [1, 2, 3, 4, 5]
    p = c.calls[0]
    assert p["with_origin_country"] == "IN" and p["watch_region"] == "IN" and p["vote_count.gte"] == 10
    assert {x["with_original_language"] for x in c.calls} == {"hi", "ta", "te", "ml", "kn", "bn", "mr"}

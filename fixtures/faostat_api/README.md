# Recorded-style FAOSTAT API responses (synthetic)

Hand-written stand-ins for the API's responses, used by `pipeline/tests/test_faostat_api.py` with `httpx.MockTransport`.
They are **synthetic**: the real response shapes have not been read (the Developer Portal's "API documentation" tab is not
exported yet), so field names here are placeholders, not a statement of the API's format. They hold no credential or token.
Excluded from production builds by the fixtures allowlist.

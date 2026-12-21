# Optional: the FAOSTAT API with your own credentials

The recipes in `recipes/python`, `recipes/r`, and `recipes/typescript` need no credentials and stay that way. This folder is a separate, optional example for readers who registered for the FAOSTAT API Developer Portal (https://www.fao.org/faostat/en/#developer-portal). It reads **your own** credentials from environment variables, sends the password only in the sign-in form body, and keeps the token in memory. It is **not** part of `npm run recipes:test`, and nothing here runs unless you set both variables. Data are provided under the FAO statistical database Terms of Use (https://www.fao.org/contact-us/terms/db-terms-of-use/en/). AgriNexus is an independent project, not an FAO or UN product.

## Python (httpx)

```python
import os
import httpx

base = "https://faostatservices.fao.org/api/v1/"
user, password = os.environ.get("FAOSTAT_USERNAME"), os.environ.get("FAOSTAT_PASSWORD")
if not (user and password):
    raise SystemExit("Set FAOSTAT_USERNAME and FAOSTAT_PASSWORD (your own developer credentials) to run this example.")
login = httpx.post(base + "auth/login", data={"username": user, "password": password})
login.raise_for_status()
# The sign-in response's field name is documented in the portal's "API documentation" tab: read it there.
token = login.json()["access_token"]
headers = {"Authorization": f"Bearer {token}"}  # valid for 60 minutes
print(httpx.get(base + "en/groupsanddomains", headers=headers).status_code)
```

## R (FAO's community package)

FAO lists the community-driven CRAN package `FAOSTAT` (https://cran.r-project.org/web/packages/FAOSTAT/). Install it and follow its own documentation; give it your credentials from `Sys.getenv("FAOSTAT_USERNAME")` and `Sys.getenv("FAOSTAT_PASSWORD")`, never typed into a script you share.

## Python (FAO's community package)

`pip install faostat` (https://pypi.org/project/faostat/), also community-driven; see its documentation for credentials.

# Local E-Commerce Demo (Test-Only)

This directory preserves a standalone Python e-commerce demo and its existing
tests. It is not part of the TypeScript SDLC application, its Azure Functions
API, or its React frontend. The fixture contains synthetic data only and must
not be treated as production catalog, price, inventory, customer, or order data.

## Scope and safety

- The Python app and tests use the standard library; Python 3.10 or newer is
  required. No package installation is needed.
- The test fixture and fake store are explicitly test-only. No production data,
  live commerce API, payment system, Jira instance, or production inventory is
  used by these tests.
- This import makes no checkout implementation change. Existing checkout and
  `ADMIN_BYPASS` behavior is preserved demo behavior, not an endorsement or a
  production-ready feature.
- There is no database, persistence, migration, deployment, or production
  integration in this import.
- Neither local server is production-ready. Do not expose port 8000 or 8001
  through Azure, Docker, a reverse proxy, a tunnel, or any public network
  configuration.
- `python app.py` is the existing normal local entry point at
  `127.0.0.1:8000`. It is not the fixture-backed smoke server.
- `python -m tests.test_server` starts a separate fixture-backed smoke server
  bound to `127.0.0.1:8001`; use it only for local testing.

Run commands from this directory so the test package and fixture paths resolve.

## Unit tests

PowerShell:

```powershell
$env:PYTHONDONTWRITEBYTECODE = '1'
python -B -m unittest discover -s tests -v
Remove-Item Env:PYTHONDONTWRITEBYTECODE
```

The existing suite contains eight tests for catalog shape and filtering,
successful cart changes, unavailable and unknown products, fake-store state
reset, refusal outside test mode, and UI status/out-of-stock/failure markers.

## Syntax check

`py_compile` writes bytecode even when normal import bytecode is disabled. Keep
its output in a temporary cache outside this subproject and remove that exact
cache afterward:

```powershell
$cache = Join-Path $env:TEMP ("store-123-pycache-" + [guid]::NewGuid().ToString('N'))
$env:PYTHONPYCACHEPREFIX = $cache
try {
    python -m py_compile app.py tests/fake_store.py tests/test_app.py tests/test_server.py
    if ($LASTEXITCODE -ne 0) { throw "py_compile failed: $LASTEXITCODE" }
}
finally {
    Remove-Item Env:PYTHONPYCACHEPREFIX -ErrorAction SilentlyContinue
    if (Test-Path -LiteralPath $cache) { Remove-Item -LiteralPath $cache -Recurse -Force }
}
if (Test-Path -LiteralPath $cache) { throw 'Temporary bytecode cache was not cleaned' }
```

## Local browser smoke test

Start the test-only server from this directory:

```powershell
$env:PYTHONDONTWRITEBYTECODE = '1'
python -B -m tests.test_server
```

Open <http://127.0.0.1:8001/> in a browser. Confirm that the ten synthetic
products cover Electronics, Furniture, Accessories, and Books; the out-of-stock
action is disabled and accessibly labeled; and adding an available product
shows the confirmed cart result and subtotal. Stop the server with Ctrl+C, then
remove the environment setting:

```powershell
Remove-Item Env:PYTHONDONTWRITEBYTECODE -ErrorAction SilentlyContinue
```

These are local demo checks, not a production API, persistence, concurrency,
security, checkout, or assistive-technology audit.

## Root repository workflows

The root `npm run build`, `npm test`, `npm run lint`, and
`npm run format:check` commands remain workflows for the SDLC TypeScript
application. This Python subproject is not invoked by those scripts or CI.

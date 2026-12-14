# Backend e2e harness (test/)

Run the suite:

```bash
cd 03_SOURCE_CODE/backend
./node_modules/.bin/jest --config test/jest-e2e.json --runInBand
```

## Timeout contract (D-68)

`jest-e2e.json` sets `"testTimeout": 60000`. Do **not** rely on jest's 5 s default and do
not add a local `jest.setTimeout(...)` to a new spec — the config value covers every test
and every `beforeAll`/hook.

Why: most specs hash 4 × argon2 and drive a 10–15 call HTTP chain (the delivery full chain
measured 2 223 ms on an idle box). Under load those tests crossed the 5 s default and failed
with `Exceeded timeout of 5000 ms for a test`, intermittently and in a load-dependent set of
suites — filed as D-68 and reproduced as 11/11 timeout failures on a 4-worker run.

`test/e2e-harness-contract.e2e-spec.ts` pins the contract: the config value must be exactly
60000, and a 5.5 s operation with no explicit per-test timeout must survive.

## Conventions

- Unique fixtures per run (`test/helpers/unique.ts`): a fixed `school_code`, `gateway_ref`
  or `event_id` makes a spec green once and red on every re-run against the shared dev DB.
- Run the suite against the portable Postgres on `localhost:5433` (the `.env` default).
  Never override `DATABASE_URL` for a normal run.
- A failing spec must reproduce ISOLATED before it is called a regression.

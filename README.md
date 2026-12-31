# Penny Post

A mock expense workspace for Greptile TREX. Save a draft, submit it, switch to the reviewer, request a correction, and approve the resubmitted claim. Role switching is part of the isolated demo session.

## Local setup

Requires Node.js 24 or newer.

```sh
TREX_EXPENSE_POLICY=standard npm run setup
npm start
```

Open [http://127.0.0.1:3102](http://127.0.0.1:3102). Use **Reset demo** for the original claims and role.

## TREX environment

- **Build settings** — Add `TREX_EXPENSE_POLICY=standard` as an environment variable. Run `npm run setup` to snapshot the seeded claims and policy in SQLite. Setup rejects missing or unsupported policy values.
- **Review instructions** — Run `npm start` from the repo root and open `http://127.0.0.1:3102`. The server reads the policy from the prepared database. Use a clean session or **Reset demo**.
- **Setup experiment** — Set the build variable to `strict` and rebuild. The policy drops from **$150.00** to **$75.00**, and the seeded **$84.00** claim is blocked at submission. Use `standard` for the PR tests.

## Sample flow

1. Open **Client site visit** and click **Submit for review**. Verify the status is **In review**.
2. Choose **Switch to reviewer**, enter **Please attach the transit receipt.**, and click **Request changes**.
3. Switch to submitter and reload. Verify **Changes requested** and the exact reviewer note.
4. Add the receipt reference to **Business purpose**, save, and click **Resubmit for review**.
5. Switch to reviewer and approve. Verify the claim stays **Approved** for both roles after reload.

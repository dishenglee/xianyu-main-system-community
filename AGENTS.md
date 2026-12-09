# Contributor Notes

## Product Boundary

- This public community edition supports a single-instance desktop app and an explicitly configured Docker-hosted web management UI.
- Do not reintroduce product-account login, device activation, license gates, or per-user tenant isolation.
- The API defaults to loopback. Non-loopback binding is allowed only with the explicit `APP_ALLOW_PUBLIC_BIND=true` opt-in used by Docker deployments.
- The Docker web UI and API are unauthenticated and grant full local-admin access. Public deployment is intentionally user-selected; document that anyone who can reach the service can operate it and access its stored account data.
- Xianyu account credentials are separate from product authentication. Keep account cookies local and never commit them.
- Do not include local databases, secrets, signing material, logs, or release artifacts in commits.

## Engineering

- Read the surrounding code and tests before changing behavior.
- Keep changes focused and follow existing Rust, TypeScript, and Tauri patterns.
- Add or update focused tests for behavior changes. Run the relevant Rust tests and `npm --prefix frontend-v2 run build` before reporting completion.
- Preserve unrelated user changes. Do not use destructive git commands.
- Use Chinese commit messages for repository commits.

## Frontend

- The supported product experiences are the Tauri application and the same-origin web UI served by the Docker backend.
- Keep desktop and mobile navigation consistent with the existing route map.
- Avoid changing API behavior, data permissions, or product flows beyond the explicit task.

## Packaging

- Do not create or publish production release artifacts unless the user explicitly requests a release.
- Never package local user data or credentials.
- Keep GitHub automation manual unless explicitly approved for a specific workflow.

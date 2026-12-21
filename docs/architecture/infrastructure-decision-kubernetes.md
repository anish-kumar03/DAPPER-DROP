# Architecture Decision Record: No Kubernetes for Initial Launch

- Status: **Accepted** (`2026-12-20`)
- Scope: Initial production launch of Dapper Drop (`https://dapperdrop.online`)

## Decision

Dapper Drop will **not** deploy Kubernetes (managed EKS/GKE/AKS or self-hosted k3s) or maintain Kubernetes cluster manifests for initial launch. The default target is **Hostinger Managed Node.js Web App** (with **Docker Compose + Nginx on a KVM VPS** as the documented alternative).

## Rationale

1. **Single Application Workload**: Dapper Drop runs as a single Next.js App Router service backed by managed Supabase (PostgreSQL, Auth, Storage, Cron/Edge Functions). There is no microservice mesh requiring cluster orchestration.
2. **Operational Complexity & Cost**: Kubernetes adds control-plane costs, ingress/cert-manager/RBAC/upgrade maintenance, and security surface area without measurable benefit at launch traffic levels.
3. **Fast, Safe Rollbacks**: Managed Hostinger Git deploys (or single-host Docker Compose) provide simple rollback, log inspection, and predictable INR hosting budgets.

## Future Re-Evaluation Triggers

Revisit Kubernetes (or ECS/Cloud Run/managed containers) **only** if concrete production metrics demonstrate at least two of the following:

1. Multiple independently deployed backend services (e.g., dedicated search cluster, async workers, media transcoding pipeline, recommendation service) with separate release cadences.
2. Sustained traffic requiring multi-node horizontal autoscaling beyond a single Cloud Pro / KVM 4–8 instance (`> 500 req/s` sustained or multi-region active-active failover).
3. Complex scheduled batch orchestration exceeding serverless Supabase Edge Function / cron limits.
4. Dedicated platform/SRE capacity and budget to operate cluster upgrades, network policies, observability, and disaster recovery safely.

---
title: "PocketBase Abandons GitHub: Creator Migrates to Self-Hosted Git"
description: "Popular open-source backend PocketBase has officially migrated off GitHub to a self-hosted repository. Creator Gani Georgiev announced development is relocating with no immediate mirror planned."
canonical: https://www.trendingtechdaily.com/dev/pocketbase-abandons-github-self-hosted-migration
last-updated: 2026-11-29
---

# PocketBase Abandons GitHub: Creator Migrates to Self-Hosted Git

*By TrendingTech Dev Desk · November 29, 2026 · 3 min read · Category: [Developer Tools & Architecture](https://www.trendingtechdaily.com/dev)*

> Popular open-source backend PocketBase has officially migrated off GitHub to a self-hosted repository. Creator Gani Georgiev announced development is relocating with no immediate mirror planned.

In an unexpected shakeup within the open-source software ecosystem, PocketBase—the wildly popular single-file backend built with Go and SQLite—has officially moved off GitHub. Project creator and primary maintainer Gani Georgiev disclosed the relocation in a brief community notice on [GitHub Issue #7872](https://github.com/pocketbase/pocketbase/issues/7872), declaring that all subsequent development will take place exclusively on a self-hosted Git instance hosted at [his personal domain](https://ganigeorgiev.com/pocketbase).

The migration comes without an immediate fallback; Georgiev confirmed that there will be no active GitHub mirror maintained for the time being. For thousands of engineering teams and indie builders who rely on [PocketBase](https://pocketbase.io) as an agile alternative to heavier Backend-as-a-Service (BaaS) architectures like Firebase or Supabase, the decision abruptly detaches the project from the centralized social coding hub that fueled its meteoric rise to tens of thousands of stars.

From a technical standpoint, the Go toolchain handles decentralized hosting natively through vanity imports and custom module paths, meaning build pipelines will not instantaneously break if configured properly. However, severing ties with GitHub dramatically transforms the operational reality of the project. Issue tracking, pull requests, automated security scans, and community discourse are deeply ingrained within GitHub's proprietary tooling. Transitioning to an independent, self-hosted Git interface drastically raises the friction for prospective contributors, trading community-driven collaboration for uncompromising maintainer sovereignty.

While Georgiev kept the initial announcement intentionally sparse, the exit taps into a simmering frustration across the independent open-source world. Maintainers are increasingly exhausted by GitHub's aggressive platform lock-in, the non-consensual harvesting of public codebases for AI training models, and an escalating deluge of low-effort, LLM-generated bug reports and PR spam. For solo maintainers managing high-profile utilities, self-hosting code provides immediate relief from platform noise, reclaiming total authority over distribution and code integrity.

The move also raises critical supply chain considerations for enterprise adoption. Corporate infrastructure audits frequently mandate enterprise-grade uptime, automated vulnerability scanning, and verifiable repository provenance—benchmarks that platform giants like Microsoft provide out of the box. Transitioning core dependency infrastructure to a personal domain introduces logistical variables around mirror uptime, server availability, and defense against targeted denial-of-service disruptions.

PocketBase’s departure marks a notable inflection point for modern software distribution. It demonstrates that a premier open-source tool can actively decouple from Big Tech’s walled garden to chart an autonomous course. Whether this bold pivot signals the start of a broader maintainer exodus or remains an isolated act of indie defiance, the development community is watching closely to see if PocketBase's momentum can survive beyond GitHub’s orbit.

## Primary Sources

- [New home - https://ganigeorgiev.com/pocketbase · Issue #7872 · pocketbase/pocketbase · GitHub](https://github.com/pocketbase/pocketbase/issues/7872) (github.com)
- [PocketBase Self-Hosted Repository](https://ganigeorgiev.com/pocketbase) (Gani Georgiev)

---
[Agent Index (llms.txt)](https://www.trendingtechdaily.com/llms.txt) · [More in Developer Tools & Architecture](https://www.trendingtechdaily.com/dev)
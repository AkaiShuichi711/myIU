# Thesis diagrams

This folder contains editable Mermaid source for the figures listed in the thesis. The figure numbers below follow the thesis list of figures; the source diagram numbers refer to their sections in [`system-design.html`](../system-design.html).

| Thesis figure | Diagram | Mermaid source |
|---|---|---|
| 3.1 | DFD Level 0 — Context Diagram (source 4.3) | [3.1-dfd-level0-context.mmd](3.1-dfd-level0-context.mmd) |
| 3.2 | Architecture Diagram — C4 Container Level (source 2.1) | [3.2-architecture-c4-container.mmd](3.2-architecture-c4-container.mmd) |
| 3.3 | DFD Level 1 — Process Decomposition (source 4.4) | [3.3-dfd-level1-process.mmd](3.3-dfd-level1-process.mmd) |
| 3.4 | Entity-Relationship Diagram — Core Academic Domain (source 4.1) | [3.4-erd-core-academic.mmd](3.4-erd-core-academic.mmd) |
| 3.5 | Entity-Relationship Diagram — Platform and Support Domain (source 4.2) | [3.5-erd-platform-support.mmd](3.5-erd-platform-support.mmd) |
| 3.6 | Class Diagram — Core Academic Domain (source 3.1) | [3.6-class-core-academic.mmd](3.6-class-core-academic.mmd) |
| 3.7 | Use Case Diagram — Full System (source 1.4) | [3.7-use-case-full-system.mmd](3.7-use-case-full-system.mmd) |
| 3.8 | Activity Diagram — Student Authentication via Microsoft SSO (source 1.1) | [3.8-activity-student-sso.mmd](3.8-activity-student-sso.mmd) |
| 3.9 | Sequence Diagram — Microsoft SSO Login to JWT Issuance (source 3.2) | [3.9-sequence-microsoft-sso.mmd](3.9-sequence-microsoft-sso.mmd) |
| 3.10 | Activity Diagram — Assignment Submission and Grading Lifecycle (source 1.2) | [3.10-activity-assignment-lifecycle.mmd](3.10-activity-assignment-lifecycle.mmd) |
| 3.11 | Sequence Diagram — Assignment Submission and Grading (source 3.3) | [3.11-sequence-assignment-grading.mmd](3.11-sequence-assignment-grading.mmd) |
| 3.12 | Activity Diagram — Form Submission and Admin Approval (source 1.3) | [3.12-activity-form-admin-approval.mmd](3.12-activity-form-admin-approval.mmd) |
| 3.13 | Deployment Diagram — Cloudflare Pages, Render, and Neon (source 2.2) | [3.13-deployment-hosted-demo.mmd](3.13-deployment-hosted-demo.mmd) |

## Render or export

### Mermaid Live Editor

1. Open [Mermaid Live Editor](https://mermaid.live/).
2. Open a `.mmd` file in this folder and copy its complete contents.
3. Paste the source into the editor. Export as SVG or PNG when the rendered diagram is correct.

### Export from a terminal

From the repository root, Mermaid CLI can export a figure without changing the project dependencies:

```powershell
npx --yes @mermaid-js/mermaid-cli -i docs/diagrams/3.13-deployment-hosted-demo.mmd -o docs/diagrams/3.13-deployment-hosted-demo.svg
```

Replace the input/output file names to export another diagram. Use `.png` as the output extension if a raster image is required by the thesis toolchain.

The Mermaid files are the editable source of truth for diagrams; generated exports are not checked in by default. Keep the corresponding diagram in `system-design.html` synchronized when changing a thesis figure.

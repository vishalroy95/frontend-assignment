# All Work Dashboard

## Project Overview

This project redesigns an All Work screen for a work management application. It helps a team manage client jobs, deadlines, priorities, owners, and work status in one dashboard.

## Key User Questions

The dashboard is organized to answer:

1. What needs my attention right now?
2. What needs to be completed today and next?
3. Who owns the work, and which client is affected?

## Features

- KPI cards for overdue active jobs, blocked jobs, active jobs due today, and total active jobs.
- Separate overdue and blocked lists, with an explanation that a job can appear in both.
- Active jobs due today and upcoming, ordered by deadline.
- Search across work IDs, titles, clients, brands, work types, owner initials, names, and roles.
- Client, status, priority, and owner filters, plus sorting and clear filters.
- Light and dark themes, with the selected theme saved in the browser.
- Responsive desktop table and mobile card layouts.
- Empty and overloaded preview scenarios.

## Design Decisions

The summary cards and attention lists bring urgent work to the top of the page. Today and upcoming deadlines are grouped separately to support planning. Owners, clients, and their brands remain visible alongside each job so responsibility and affected accounts are easy to scan. Search and filters sit with the complete work list, keeping detailed records available without crowding the attention sections.

Completed jobs remain accessible in All Work, but are excluded from overdue, due-today, and upcoming active-work sections.

## Dataset

The dashboard reads two local JSON files:

- `data/work-items.json` contains the reference date in `today` and the work `items`. Each item includes an `id`, `title`, `client`, `brand`, `type`, `status`, `priority`, `owners` (team-member initials), and `due` date.
- `data/people-and-clients.json` maps team-member initials to names and roles, and lists clients with their brands.

Deadline calculations use the `today` value from the work-items file, not the computer's current date. The included dataset has 50 work items across five clients.

## Preview Scenarios

Open one of these paths while the local server is running:

- Normal dataset: `/`
- Empty dataset: `/?scenario=empty`
- Overloaded dataset: `/?scenario=overloaded`

Overloaded mode derives 250 records from the original 50 by making five copies with unique IDs. It does not modify the source JSON files.

## Tech Stack

- HTML
- CSS
- Vanilla JavaScript
- JSON data files

There is no build step or package installation.

## Run Locally

From the project directory, start Python's HTTP server:

```bash
py -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000). Serve the files over HTTP so the browser can fetch the JSON data; opening `index.html` directly with `file://` does not support that data-loading flow.

## Responsive Design and Accessibility

The layout adapts from a desktop sidebar and work table to a mobile navigation drawer and job cards. Filter controls wrap for narrower screens, and the table can scroll within its own container where needed. The interface includes labeled form controls, semantic table headers, accessible names for icon or utility buttons, keyboard focus styling, and reduced-motion support. These are implementation details, not a claim of full WCAG conformance; visual and assistive-technology behavior should be checked in target browsers.

## AI Usage

ChatGPT was used to help plan and review the work. Codex assisted with implementation. Changes were developed iteratively with human review and testing; AI-generated suggestions were checked against the repository and dataset.

## Known Limitations

- The profile menu button is present, but a profile menu has not been implemented.
- The interface has not been verified in a real browser at every viewport or with assistive technology as part of this project documentation update.
- Inter, JetBrains Mono, and Newsreader are requested from Google Fonts, so those typefaces depend on network access; local fallback fonts are defined in the CSS.

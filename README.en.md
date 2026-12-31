# Constance

**A self-hosted health measurement log for the web and Android.** [Version française complète](README.md)

![Constance home screen on desktop and phone](docs/captures/apercu.webp)

*Screenshots use fictional data. The interface is in French.*

## The problem

A single blood pressure reading says little. French health authorities recommend three readings in the morning and three in the evening for three days, then an average. On paper, that means eighteen readings to write down, average and pass on.

Constance guides the readings, computes the average, compares it with official reference values and prepares a PDF for the doctor. The user chooses what to share.

## Features

- Blood pressure, heart rate, oxygen, weight, BMI, blood glucose, waist, temperature, and children's growth
- Charts, reminders (Android notifications that work offline) and warnings for extreme values
- PDF and CSV export, and sharing with a doctor by email
- Vaccination record, preventive care schedule and practitioner contacts
- Two-factor authentication, login history, and an admin area with no access to health data

![Phone screens](docs/captures/mobile.webp)

## Design decisions

- **Sourced medical content.** Reference values cite French authorities, the WHO or learned societies, and [the log](docs/SOURCES.md) states what was read and what is the app's own choice.
- **Admins see no health data.** They manage accounts and anonymous totals, and tests check that access to records is refused.
- **Sharing is deliberate.** Nothing is preselected.
- **One codebase for web and Android**, with calculations shared with the server.
- **Few dependencies.** Plain JavaScript, no UI framework, custom SVG charts.

## Stack

Node.js 24, Fastify, PostgreSQL 17, Vite, Capacitor, Docker Compose and GitHub Actions. Tests cover shared logic, the API against a real database, and a full browser journey. See [SECURITY.md](SECURITY.md) and the [installation guide](docs/INSTALLATION.md), both in French.

## How it was built

Constance was developed with Claude Code, Anthropic's coding assistant, as the git history shows. The project's author set the requirements, privacy rules, scope and interface choices.

Constance is not a medical device: it does not diagnose and does not replace a doctor.

## License

[AGPL-3.0-or-later](LICENSE).

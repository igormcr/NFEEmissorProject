# NFEEmissorFront

Frontend for issuing Nota Fiscal de Serviço Eletrônica (NFS-e) — a
lightweight Expo + React web UI that uses the NFEEmissorBFF for authentication,
client management, certificate custody and fiscal operations.

## Overview

NFEEmissorFront is a TypeScript React/Expo frontend that provides an interface
to issue service electronic invoices (NFS-e). It focuses on
multi-client workflows, small business usability and keeping certificate
material out of the device.

## Key Features

- Issue NFS-e (service invoice) using the NFEEmissorNFSe integration through the BFF
- Manage service (NFS-e) and tomador presets
- Consult NFS-e by identifier and follow its processing status
- Cancel NFS-e through the BFF integration
- Authenticate with the BFF and keep the session across app restarts
- Register and select the client that will issue the NFS-e
- Upload A1 certificates to the BFF, associate them with clients and display
  certificate metadata/status
- Local certificate catalog for development/demo certificates; private
  certificate material is uploaded to the BFF
- Responsive UI with web support (React + Expo)

## Quickstart

Prerequisites:

- Node.js 18+ and npm or yarn
- (Optional) Expo CLI for native/mobile testing

Install dependencies:

```bash
npm install
# or
yarn install
```

Run the app in web mode:

```bash
npm start
# or
yarn start
```

The app expects the BFF at `http://localhost:3000` by default. To use another
URL, set `EXPO_PUBLIC_BFF_URL` before starting Expo:

```bash
EXPO_PUBLIC_BFF_URL=http://localhost:3000 npm start
```

Open the development URL in the browser to view the app.

## Project Structure (high level)

- `src/app/` : route pages and top-level screens (emitir, consultar, status, emitentes, etc.)
- `src/components/` : reusable components and UI primitives
- `src/lib/` : BFF API clients, authentication and certificate helpers
- `src/constants/`, `src/hooks/`, `src/types/` : shared utilities and types

See also: [SKILLS.md](SKILLS.md) and [CONTRIBUTING.md](CONTRIBUTING.md)

## Important Files

- [src/lib/nfe-api.ts](src/lib/nfe-api.ts) — API client for NFS-e and BFF interactions
- [src/lib/auth-api.ts](src/lib/auth-api.ts) — registration, login and current-user API
- [src/app/emitir.tsx](src/app/emitir.tsx) — issue NFS-e screen
- [src/app/consultar.tsx](src/app/consultar.tsx) — consult NFS-e screen
- [src/app/status-nfse.tsx](src/app/status-nfse.tsx) — NFS-e processing status screen
- [src/app/acoes.tsx](src/app/acoes.tsx) — NFS-e cancellation screen
- [src/app/clientes.tsx](src/app/clientes.tsx) — emitter, fiscal profile, and certificate onboarding

Certificate metadata and readiness come from the BFF. Bundled sample certificates are hidden unless
the development build explicitly sets `EXPO_PUBLIC_SHOW_TEST_CERTS=true`.

## Development notes

- Follow TypeScript types in `src/types/` for payload shapes
- Keep certificate handling secure: do not persist private keys or certificate
  passwords on the device or check them into source control
- The emission flow uses NFS-e through the BFF and `NFEEmissorNFSe`. Remaining
  NFS-e backlog items are tracked in `backlog-nfse-emissor.md` and depend on
  the provider and municipal rules

## License

This project includes a LICENSE file in the repository root. Follow its terms when contributing or distributing.

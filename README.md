<p align="center">
  <img src=".github/assets/logo.svg" width="150" alt="IDSM">
</p>

<p align="center">
  <strong>Website</strong>
</p>

<p align="center">
  <a href="https://github.com/surilindur/website/actions/workflows/ci.yml"><img alt="Workflow: CI" src="https://github.com/surilindur/website/actions/workflows/ci.yml/badge.svg?branch=main"></a>
  <a href="https://www.typescriptlang.org/"><img alt="TypeScript" src="https://img.shields.io/badge/%3C%2F%3E-TypeScript-%230074c1.svg"></a>
  <a href="https://opensource.org/licenses/AGPL-3.0"><img alt="License: AGPL-3.0" src="https://img.shields.io/badge/License-AGPL%203.0-%23663366.svg"></a>
</p>

The Integrated Database of Small Molecules (IDSM) [website](https://idsm.elixir-czech.cz/),
developed and maintained at [IOCB Prague](https://www.uochb.cz/)
as part of the [ELIXIR Czech](https://www.elixir-czech.cz/) infrastructure
to support life-sciences research.

**This is a prototype reimplementation. For the current production version, see https://github.com/idsm-src/website.**

## Development Setup

This repository contains the files necessary for opening it with
[Visual Studio Code Dev Containers](https://code.visualstudio.com/docs/devcontainers/containers).
Using development containers helps ensure the required dependencies and extensions are all present,
without having to make modifications to the host system.

After opening the repository in the container, install the dependencies:

```bash
yarn install --immutable
```

The application uses [shadcn](https://github.com/shadcn-ui/ui) components for its user interface.
These components are in `src/components/ui`, and should not be manually modified.
The components can be regenerated with the following command:

```bash
yarn shadcn add input button button-group command skeleton spinner table collapsible alert badge card separator tabs combobox select slider navigation-menu code-block
```

The application can be previewed locally with:

```bash
yarn run dev
```

The initial bundling and optimisation of dependencies may take a moment,
after which the application should be accessible through the browser.

## Issues

Please feel free to report any issues on the GitHub issue tracker.

## License

This code is copyrighted by [IOCB Prague](https://www.uochb.cz/)
and released under the [AGPL-3.0](https://opensource.org/licenses/AGPL-3.0).

# Product Template

A minimal product for OpenMetaPlatform (the platform behind OpenMetaDesign):
projects with one extra field, `notes`, shown in a Notes tab and edited in a
modal. Start a new product from here.

## Use

From the platform's repo (OpenMetaDesign for now):

    bin/use-product <path or git URL of this repo>
    cd app && meteor run

`bin/use-product` puts the product in `app/imports/product/`, the platform's
product slot. The contract it follows is in the platform's
`docs/platform/PRODUCT-CONTRACT.md`.

## Files

- `product.json`: name, title, version, and the platform API version it is
  written for (`platform`, major.minor: the platform refuses to start with
  another one).
- `both.js`: client and server: the project's `notes` field
  (`ProjectSchema.extend`), the brand, the texts.
- `server.js`: the method `tplEditNotes` (editors only, one version per edit).
- `client.js`: the templates, and `projectPage` (the Notes tab).
- `brand.js`: title, description, logos and favicon (inline SVG).
- `i18n/`: the product's texts (keys start with `tpl_`).
- `ui/`: the templates (names start with `Tpl`, CSS classes with `tpl-`).

Not a Meteor package: a package can't import the app's code. Its npm
dependencies go in the platform's `app/package.json` (this product has none).

[package]
name = "relax_showcase"
edition = "v0.13.3"
version = "0.1.0"

[dependencies]
ael = { path = ".gen/ael" }

[ael]
# Generated sources remain part of the pinned upstream revision.
ignore = ["libs/relax/compiler/std/gen/**", "libs/relax/front/gen/**"]

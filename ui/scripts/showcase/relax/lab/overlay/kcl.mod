[package]
name = "relax_lab"
edition = "v0.13.3"
version = "0.1.0"

[dependencies]
ael = { path = ".gen/ael" }

[ael]
# Same generated trees as the original Relax showcase.
ignore = ["libs/relax/compiler/std/gen/**", "libs/relax/front/gen/**"]

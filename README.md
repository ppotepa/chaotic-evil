# Chaotic Evil

A 2D game mod for the [Amigo](https://github.com/ppotepa/amigo) engine, with light 2.5D elements (depth-ordered parallax layers, and later on small 3D accents).

It's a story about the fight between good and evil. The protagonist is an unnamed person from Poland who is 22 when the story begins in 2006. The story runs until 2026, where the season finale takes place. See [docs/story.md](docs/story.md).

This repo is a git submodule of the engine at `mods/chaotic-evil`. The mod owns content only: scenes, scripts, assets. Engine behaviour belongs in Amigo plugins.

Some features this game needs may not exist in the engine yet. Note those gaps in `docs/engine-gaps.md` instead of working around them inside the mod.

## Run

From the Amigo repo root:

```sh
cargo run -p amigo-app -- --hosted --mods-root mods --mod=chaotic-evil --scene=main
```

## Layout

```text
mod.toml            manifest (id, dependencies, capabilities, scenes)
fonts/ui/           font alias (uses core/fonts/console-mono)
scenes/main/        starting scene (scene.yml + scene.rhai)
docs/               story premise, design notes, engine gaps
```

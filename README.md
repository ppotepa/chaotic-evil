# Chaotic Evil

You play Chaotic Evil. We call it **It**.

It is evil incarnate, a force that could have ruined many lives. It comes from Poland, is 22 when the story begins in 2006, and follows no rules. It believes it is unstoppable, and that any situation can be talked into shape with the right manipulative conversation.

It believes in nothing but itself. People, services, institutions, the law and morality are tools to It: used when convenient, dropped when not. It keeps archives on its friends. It tells each of them, often and openly, "you're my best friend". Then it uses the archives every time in the same way: to wreck someone's reputation and step forward as the prophet who saw it coming.

Chaotic Evil is a story about the fight between good and evil, told from the side of evil. It runs from 2006 to the season finale in 2026. See [docs/story.md](docs/story.md).

## About this repo

A 2D game with light 2.5D elements (depth-ordered parallax layers, later on small 3D accents), built as a mod for the [Amigo](https://github.com/ppotepa/amigo) engine. It is a git submodule of the engine at `mods/chaotic-evil`.

The mod owns content only: scenes, scripts, assets. Engine behaviour belongs in Amigo plugins. Some features this game needs may not exist in the engine yet. Note those gaps in [docs/engine-gaps.md](docs/engine-gaps.md) instead of working around them inside the mod.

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
docs/story.md       premise, protagonist, timeline, canon rules
docs/engine-gaps.md features the game needs that the engine lacks
```

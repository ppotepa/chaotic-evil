// Ending scene: a single slow drift of the ridge under the title card.
let elapsed = 0.0;

fn update(dt) {
    elapsed += dt;
    let sway = (elapsed * 0.2).sin();

    world.entities.set_position_2d("mike-ending-ridge", sway * 20.0, 0.0);

    ()
}

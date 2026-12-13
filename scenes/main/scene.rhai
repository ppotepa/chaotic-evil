// Fake 2.5D: sway the depth layers at different amplitudes (parallax).
let elapsed = 0.0;

fn update(dt) {
    elapsed += dt;
    let sway = (elapsed * 0.4).sin();

    world.entities.set_position_2d("chaotic-evil-far-ridge", sway * 12.0, 0.0);
    world.entities.set_position_2d("chaotic-evil-near-ridge", sway * 36.0, 0.0);

    ()
}

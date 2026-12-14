import 'dart:io';

import 'avatar-genome/lib/avatar_genome_io.dart';

void main() {
  const samples = [
    (
      'marek',
      AvatarPresentation.masculine,
      22,
      'short',
      'lightBrown',
      'hoodie',
    ),
    ('marta', AvatarPresentation.feminine, 25, 'jaw', 'darkBrown', 'sweater'),
    ('robert', AvatarPresentation.masculine, 30, 'veryShort', 'black', 'shirt'),
    ('ania', AvatarPresentation.feminine, 20, 'shoulder', 'brown', 'sweater'),
  ];
  final generator = AvatarGenerator();
  final codec = AvatarPngCodec(scale: 1);
  final output = Directory.fromUri(
    Platform.script.resolve('../docs/art/avatar-genome'),
  )..createSync(recursive: true);

  for (final (name, presentation, age, hairLength, hairColor, garment)
      in samples) {
    final request = AvatarRequest(
      seed: 'wierzbin-2006-$name',
      settings: GenomeSettings(presentation: presentation, age: age),
      rendering: const AvatarRenderSettings(
        size: 64,
        lightingDirection: AvatarLightingDirection.frontal,
        shadingStrength: 1,
        animateBackground: false,
        reducedMotion: true,
      ),
      overrides: {
        'ears.shape': 'humanOval',
        'hair.lengthStyle': hairLength,
        'colors.hairColor': hairColor,
        'clothing.garment': garment,
        'clothing.pattern': 'none',
        'skin.tone': name == 'robert' ? 'medium' : 'fairWarm',
        'skin.detail': 'none',
        'eyes.irisStyle': 'small',
        'v4.worldStyle': 'modern',
        'v4.randomMode': 'natural',
        'v4.complexity': 0,
        'v4.archetype': 'auto',
        'v4.background': 'solid',
        'v4.headwear': 'none',
        'v4.eyewear': name == 'robert' ? 'rectGlasses' : 'none',
        'v4.effect': 'none',
        'v4.aura': 'none',
        'v4.faceMask': 'none',
        'v4.armor': 'none',
        'v4.cape': 'none',
        'v4.cybernetics': 'none',
        'v4.marking': 'none',
        'v4.mouthProp': 'none',
        'v4.shoulderProp': 'none',
        'v4.neckJewelry': 'none',
      },
    );
    final result = generator.generate(request);
    if (!result.validation.isValid) {
      throw StateError('Invalid portrait for ${request.seed}');
    }
    File.fromUri(
      output.uri.resolve('$name.png'),
    ).writeAsBytesSync(codec.encode(result));
    stdout.writeln('${request.seed}: ${result.imageHash}');
  }
}

import { PNG } from "pngjs";
import { writeFileSync } from "node:fs";
function distance(x, y, a, b, c, d) {
  let t = Math.max(
    0,
    Math.min(
      1,
      ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2),
    ),
  );
  return Math.hypot(x - a - t * (c - a), y - b - t * (d - b));
}
for (const width of [180, 192, 512]) {
  const png = new PNG({ width, height: width });
  for (let i = 0; i < width * width; i++) {
    const x = ((i % width) + 0.5) / width,
      y = (Math.floor(i / width) + 0.5) / width;
    const a = Math.atan2(y - 0.5, x - 0.5),
      r = Math.hypot(x - 0.5, y - 0.5);
    const arc = Math.min(
      a > -0.28 || a < -1.25 ? Math.abs(r - 0.332) : 2,
      ...[-0.28, -1.25].map((t) =>
        Math.hypot(
          x - 0.5 - 0.332 * Math.cos(t),
          y - 0.5 - 0.332 * Math.sin(t),
        ),
      ),
    );
    const tick = Math.min(
      distance(x, y, 0.353, 0.491, 0.462, 0.602),
      distance(x, y, 0.462, 0.602, 0.692, 0.35),
    );
    const f = Math.max(
      0,
      Math.min(1, (0.044 - Math.min(arc, tick)) * width + 0.5),
    );
    const fg = tick < arc ? [249, 246, 255] : [192 - 44 * y, 161 - 52 * y, 255];
    const bg = [35 - 16 * y, 32 - 15 * y, 50 - 26 * y];
    png.data.set(
      [...bg.map((v, j) => Math.round(v * (1 - f) + fg[j] * f)), 255],
      4 * i,
    );
  }
  writeFileSync("public/icon-" + width + ".png", PNG.sync.write(png));
}

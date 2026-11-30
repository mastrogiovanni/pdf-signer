import test from "node:test";
import assert from "node:assert/strict";
import { constrainPlacement, imageCoordinates } from "../src/geometry.js";

const close = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);
test("moving and resizing stays inside the page and preserves proportions", () => {
  const result = constrainPlacement(
    { x: 590, y: -10, width: 900, height: 300 },
    600,
    800,
  );
  assert.deepEqual(result, { x: 0, y: 0, width: 600, height: 200 });
  const portrait = constrainPlacement(
    { x: 70, y: 740, width: 100, height: 1000 },
    600,
    800,
  );
  assert.deepEqual(portrait, { x: 70, y: 0, width: 80, height: 800 });
});

for (const rotation of [0, 90, 180, 270]) {
  test(`export coordinates invert a viewport rotated ${rotation}°, including crop offsets and UserUnit`, () => {
    const userUnit = 2,
      cropX = 35,
      cropY = 45,
      w = 500,
      h = 700;
    const convertToPdfPoint = (x, y) => {
      x /= userUnit;
      y /= userUnit;
      if (rotation === 0) return [cropX + x, cropY + h - y];
      if (rotation === 90) return [cropX + y, cropY + x];
      if (rotation === 180) return [cropX + w - x, cropY + y];
      return [cropX + w - y, cropY + h - x];
    };
    const p = { x: 100, y: 150, width: 180, height: 60 };
    const result = imageCoordinates(p, { convertToPdfPoint });
    close(result.width, 90);
    close(result.height, 30);
    const radians = (result.angle * Math.PI) / 180;
    // Reconstruct all four PDF image corners from the exported drawing transform.
    for (const [u, v, displayedX, displayedY] of [
      [0, 0, p.x, p.y + p.height],
      [1, 0, p.x + p.width, p.y + p.height],
      [0, 1, p.x, p.y],
      [1, 1, p.x + p.width, p.y],
    ]) {
      const expected = convertToPdfPoint(displayedX, displayedY);
      close(
        result.x +
          Math.cos(radians) * result.width * u -
          Math.sin(radians) * result.height * v,
        expected[0],
      );
      close(
        result.y +
          Math.sin(radians) * result.width * u +
          Math.cos(radians) * result.height * v,
        expected[1],
      );
    }
  });
}

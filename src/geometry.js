export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// Positions use the displayed page's coordinate system, independent of zoom.
export function constrainPlacement(placement, pageWidth, pageHeight) {
  const ratio = placement.width / placement.height;
  const width = Math.min(placement.width, pageWidth, pageHeight * ratio);
  const height = width / ratio;
  return {
    ...placement,
    width,
    height,
    x: clamp(placement.x, 0, pageWidth - width),
    y: clamp(placement.y, 0, pageHeight - height),
  };
}

// Invert the PDF.js viewport, including rotation, crop offsets and UserUnit.
export function imageCoordinates(placement, viewport) {
  const [x, y] = viewport.convertToPdfPoint(
    placement.x,
    placement.y + placement.height,
  );
  const [rightX, rightY] = viewport.convertToPdfPoint(
    placement.x + placement.width,
    placement.y + placement.height,
  );
  const [topX, topY] = viewport.convertToPdfPoint(placement.x, placement.y);
  return {
    x,
    y,
    width: Math.hypot(rightX - x, rightY - y),
    height: Math.hypot(topX - x, topY - y),
    angle: (Math.atan2(rightY - y, rightX - x) * 180) / Math.PI,
  };
}

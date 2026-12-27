import type { CSSProperties } from "react";
import Image from "next/image";
import coachPhoto from "./photos/coach.jpg";

// Las tres barras del logo como ventanas a una misma foto. Medidas sobre un lienzo de 860 x 690.
const CANVAS = { width: 860, height: 690 };
const BAR_HEIGHT = 216;
const BARS = [
  { x: 150, y: 0, width: 620 },
  { x: 0, y: 237, width: 860 },
  { x: 210, y: 474, width: 520 },
];
// Encuadre: el corte entre las dos primeras barras tapa el logo ajeno de la camiseta.
const PHOTO = { x: -112, y: -33, width: 1086, height: 724 };

function pct(value: number, total: number): string {
  return `${(value / total) * 100}%`;
}

export function PhotoBars({ className = "" }: { className?: string }) {
  return (
    <div className={`relative aspect-[860/690] ${className}`}>
      {BARS.map((bar, index) => (
        <div
          key={bar.y}
          className="landing-bar absolute overflow-hidden rounded-full"
          style={
            {
              left: pct(bar.x, CANVAS.width),
              top: pct(bar.y, CANVAS.height),
              width: pct(bar.width, CANVAS.width),
              height: pct(BAR_HEIGHT, CANVAS.height),
              "--bar-order": index,
            } as CSSProperties
          }
        >
          <div
            className="absolute"
            style={{
              left: pct(PHOTO.x - bar.x, bar.width),
              top: pct(PHOTO.y - bar.y, BAR_HEIGHT),
              width: pct(PHOTO.width, bar.width),
              height: pct(PHOTO.height, BAR_HEIGHT),
            }}
          >
            <Image
              src={coachPhoto}
              alt={index === 0 ? "Coach corrige la postura de una persona durante el entrenamiento" : ""}
              fill
              loading="eager"
              sizes="(min-width: 64rem) 75vw, 126vw"
              className="object-cover"
            />
          </div>
        </div>
      ))}
    </div>
  );
}

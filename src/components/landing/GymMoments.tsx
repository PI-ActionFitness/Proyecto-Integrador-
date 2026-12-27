import Image, { type StaticImageData } from "next/image";
import morningPhoto from "./photos/manana.jpg";
import nightPhoto from "./photos/noche.jpg";
import payrollPhoto from "./photos/quincena.jpg";

interface Moment {
  time: string;
  title: string;
  text: string;
  photo: StaticImageData;
  alt: string;
  className: string;
  sizes: string;
}

const HALF = "(min-width: 64rem) 45vw, 100vw";

// Las 7:00 p. m. son el inicio del recargo nocturno en PAYROLL_CONSTANTS.
const MOMENTS: Moment[] = [
  {
    time: "6:00 a. m.",
    title: "Empieza el turno",
    text: "Cada persona registra el suyo desde el celular.",
    photo: morningPhoto,
    alt: "Clase grupal de la mañana junto a los ventanales",
    className: "min-h-[30rem] lg:row-span-2 lg:min-h-[46rem]",
    sizes: "(min-width: 64rem) 55vw, 180vw",
  },
  {
    time: "7:00 p. m.",
    title: "Entra el recargo nocturno",
    text: "Nomiflex lo suma sin que hagas cuentas.",
    photo: nightPhoto,
    alt: "Persona de espaldas levantando una barra frente a un muro azul",
    className: "min-h-[22rem]",
    sizes: HALF,
  },
  {
    time: "Día 15",
    title: "Cierra la quincena",
    text: "Los desprendibles quedan listos para descargar.",
    photo: payrollPhoto,
    alt: "Dos personas revisando cuentas con papeles y portátiles",
    className: "min-h-[22rem]",
    sizes: HALF,
  },
];

// Las funciones contadas como tres momentos del gimnasio.
export function GymMoments() {
  return (
    <ul className="grid gap-5 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
      {MOMENTS.map((moment) => (
        <li key={moment.time} className={`gym-moment relative isolate flex flex-col justify-end overflow-hidden rounded-[2rem] p-6 sm:p-9 ${moment.className}`}>
          <Image src={moment.photo} alt={moment.alt} fill sizes={moment.sizes} className="-z-20 object-cover" />
          <p className="display-title text-[2.9rem] text-[#ffc21a] sm:text-6xl">{moment.time}</p>
          <h3 className="mt-3 text-2xl font-bold sm:text-3xl">{moment.title}</h3>
          <p className="mt-1.5 text-lg">{moment.text}</p>
        </li>
      ))}
    </ul>
  );
}

const P = {
  layers: "M12 3 2 8l10 5 10-5-10-5ZM2 12l10 5 10-5M2 16l10 5 10-5",
  gift: "M3 9h18v4H3zM5 13v8h14v-8M12 9v12M12 9c-12 0-5-12 0 0Zm0 0c12 0 5-12 0 0Z",
  book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  party: "M3 21 8 8l8 8-13 5ZM13 7l2-4m2 8 4-2M9 14l3 3m6-12 2-2",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  search: "M20 20l-4.2-4.2M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0z", user: "M12 12a4.2 4.2 0 1 0 0-8.4 4.2 4.2 0 0 0 0 8.4zM4 20.5c.9-3.6 4.1-5.4 8-5.4s7.1 1.8 8 5.4",
  bag: "M5.2 8h13.600l1 12.500H4.200zM8.5 10.500V7a3.5 3.5 0 0 1 7 0v3.5", heart: "M12 20.300S3.5 15.3 3.5 9.200A4.7 4.7 0 0 1 12 6.500a4.7 4.7 0 0 1 8.5 2.700c0 6.1-8.5 11.1-8.5 11.100z",
  menu: "M3.5 7h17M3.5 12h17M3.5 17h11", close: "M5.5 5.500l13 13M18.5 5.500l-13 13", arrow: "M4 12h15.500M13.5 6l6 6-6 6", chevron: "M6 9l6 6 6-6", check: "M4.5 12.500l5 5 10-11",
  filter: "M3.5 7h9M17 7h3.500M3.5 17H7M11.5 17h9M16.8 7a2.1 2.1 0 1 1-4.2 0 2.1 2.1 0 0 1 4.2 0zM11.4 17a2.1 2.1 0 1 1-4.2 0 2.1 2.1 0 0 1 4.2 0z",
  download: "M12 4v11M7.5 11l4.5 4.5 4.5-4.500M4.5 19.500h15", plus: "M12 5v14M5 12h14", minus: "M5 12h14", zoom: "M20 20l-4.2-4.200M18 10.500a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0zM10.5 7.500v6M7.5 10.500h6",
  trash: "M4.5 7h15M9.5 7V4.500h5V7M6.5 7l.8 12.500h9.400L17.5 7M10.3 10.500v5.500M13.7 10.500v5.5", file: "M6 3.500h8l4.5 4.500v12.500H6zM14 3.500V8h4.5", external: "M13.5 4.500h6v6M19.5 4.500l-9 9M17.5 14v5.500h-13v-13H10",
  star: "M12 3.800l2.5 5.2 5.7.8-4.1 4 1 5.700L12 16.800l-5.1 2.7 1-5.7-4.1-4 5.7-.8z", up: "M6 15l6-6 6 6", drag: "M9 6h.01M9 12h.01M9 18h.01M15 6h.01M15 12h.01M15 18h.01", warn: "M12 9v4.500M12 17h.01M12 3.800l9 16H3z", eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM14.7 12a2.7 2.7 0 1 1-5.4 0 2.7 2.7 0 0 1 5.4 0z",
} as const;
export type IconName = keyof typeof P;
export function Icon({ name, size = 22, className, filled, weight = 1.9 }: { name: IconName; size?: number; className?: string; filled?: boolean; weight?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={name === "drag" ? 3 : weight} strokeLinecap="round" strokeLinejoin="round" className={className}><path d={P[name]} /></svg>;
}

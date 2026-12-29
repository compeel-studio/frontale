/**
 * Monogramme Frontale : un F capital tracé à la plume, avec pleins et déliés.
 * Trois traits qui se superposent : la hampe pleine qui se termine en boucle,
 * le bras supérieur qui s'affine en délié, la barre en croissant qui traverse la hampe.
 * Prend la couleur du texte courant (currentColor).
 */
const STROKES = [
  "M26.5 9C22 20 19.5 34 18.5 46C18.1 52 15 56.5 8 57.5C16 59.5 23.5 56 25 48C27 36 30.5 21.5 35 11Z",
  "M27 9.8C38 3.8 50 5 58 9.5C58.8 11.5 58.4 13.8 57 16C57.2 12.8 56 11.5 53.5 10.8C44 8.8 36.5 11.5 31 17L28 15Z",
  "M9.5 38.5C21 33.5 33 35 49.5 26C38.5 39 22 41 9.5 38.5Z",
]

export function Monogram({ className }: { className?: string }) {
  return (
    <svg viewBox="6 3 54 57" fill="currentColor" className={className} aria-hidden focusable="false">
      {STROKES.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}

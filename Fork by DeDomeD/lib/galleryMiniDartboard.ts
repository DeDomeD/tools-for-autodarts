/** Mini-Steeldart-SVG für Galerie-Vorschau (viewBox 0 0 100 100). */
export function galleryMiniDartboardSvg() {
  const cx = 50;
  const cy = 50;
  const n = 20;
  const rBed = 47;
  const rWire = 48.5;
  const parts: string[] = [];
  for (let i = 0; i < n; i += 1) {
    const a0 = ((-90 + (i * 360) / n) * Math.PI) / 180;
    const a1 = ((-90 + ((i + 1) * 360) / n) * Math.PI) / 180;
    const x0 = cx + rBed * Math.cos(a0);
    const y0 = cy + rBed * Math.sin(a0);
    const x1 = cx + rBed * Math.cos(a1);
    const y1 = cy + rBed * Math.sin(a1);
    const fill = i % 2 === 0 ? "#e9e0cc" : "#1a1510";
    parts.push(
      `<path d="M ${cx} ${cy} L ${x0.toFixed(2)} ${y0.toFixed(2)} A ${rBed} ${rBed} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z" fill="${fill}" stroke="#0d0a08" stroke-width="0.2"/>`
    );
  }
  return `<svg class="communityPreviewDartboardSvg" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      ${parts.join("")}
      <circle cx="${cx}" cy="${cy}" r="${rWire}" fill="none" stroke="#0a0806" stroke-width="0.55"/>
      <circle cx="${cx}" cy="${cy}" r="34" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="0.35"/>
      <circle cx="${cx}" cy="${cy}" r="40" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="0.35"/>
      <circle cx="${cx}" cy="${cy}" r="9.2" fill="#174f2d" stroke="#071208" stroke-width="0.22"/>
      <circle cx="${cx}" cy="${cy}" r="3.4" fill="#c42828" stroke="#2a0606" stroke-width="0.18"/>
      <circle class="communityPreviewDartHit" cx="58.5" cy="33.5" r="1.35" fill="var(--preview-accent)" opacity="0.95"/>
      <circle class="communityPreviewDartHit" cx="39" cy="58" r="1.15" fill="#8fdf8a" opacity="0.9"/>
    </svg>`;
}

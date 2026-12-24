/** Il cielo che si rivede uscendo dall'Inferno: scende dall'alto davanti alla scena, dietro alle scritte. */
export function cieloStellato(c: CanvasRenderingContext2D, w: number, h: number, quale = 0, velo = true): void {
  if (velo) {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(7,12,38,.9)');
    g.addColorStop(0.45, 'rgba(12,20,56,.55)');
    g.addColorStop(1, 'rgba(12,20,56,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }
  const caso = (n: number): number => {
    const q = Math.sin(n * 127.1 + quale * 311.7) * 43758.5453;
    return q - Math.floor(q);
  };
  const u = Math.min(w, h * 1.6) / 1000;
  for (let i = 0; i < 90; i++) {
    const y = caso(i + 0.3) ** 1.25 * h, grande = caso(i + 0.7) ** 5, r = (1.1 + grande * 3.6) * u, x = caso(i) * w;
    c.globalAlpha = (0.55 + 0.45 * grande) * Math.max(0, 1 - (y / h) ** 2);
    c.fillStyle = ['#ffffff', '#ffe9b8', '#cfe0ff'][i % 3];
    c.beginPath();
    if (grande < 0.35) c.arc(x, y, r, 0, 7);
    else for (let k = 0; k < 8; k++) c.lineTo(x + Math.sin((k * Math.PI) / 4) * r * (k % 2 ? 0.55 : 3.4), y - Math.cos((k * Math.PI) / 4) * r * (k % 2 ? 0.55 : 3.4)); // le più grandi hanno le punte
    c.fill();
  }
  c.globalAlpha = 1;
}

// plane.js — the Kestrel PK-RAIN drawn from chase view: cream-and-scarlet
// seaplane with pontoons, struts, spinning prop blur, seed-spray nozzles and
// a canopy glint. It banks, pitches and shudders with the flight model.

export function drawKestrel(ctx, W, H, plane, t) {
  const cx = W / 2;
  const cy = H * 0.585 - plane.pitch * H * 0.16;
  const s = Math.min(W, H) / 720; // design units at 720p
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.82);
  ctx.scale(s, s);
  const shudder = plane.stalled ? Math.sin(t * 47) * 2.4 : Math.sin(t * 31) * 0.5;
  ctx.translate(0, shudder);

  // Seed spray: a silver fan from the wing nozzles while the tank empties.
  if (plane.spray > 0) {
    const g = ctx.createLinearGradient(0, 6, 0, 150);
    g.addColorStop(0, 'rgba(190,235,255,0.85)');
    g.addColorStop(1, 'rgba(190,235,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-150, 4); ctx.lineTo(150, 4); ctx.lineTo(230, 155); ctx.lineTo(-230, 155);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2;
    for (let i = -6; i <= 6; i++) {
      ctx.beginPath(); ctx.moveTo(i * 22, 6);
      ctx.lineTo(i * 34 + Math.sin(t * 22 + i) * 6, 128 + Math.abs(i) * 4); ctx.stroke();
    }
  }

  // Sea-skim rooster tail off the pontoons.
  if (plane.skim > 0) {
    ctx.strokeStyle = 'rgba(235,250,255,0.9)'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(side * 52, 66);
        ctx.quadraticCurveTo(side * (86 + i * 16), 44 - i * 7, side * (128 + i * 26), 78 + i * 9);
        ctx.stroke();
      }
    }
  }

  // Main wing, slightly dihedral, scarlet tips and rain-roundels.
  const wing = ctx.createLinearGradient(-215, 0, 215, 0);
  wing.addColorStop(0, '#d63c2f'); wing.addColorStop(0.16, '#f7ead2');
  wing.addColorStop(0.5, '#fff8e8'); wing.addColorStop(0.84, '#f7ead2');
  wing.addColorStop(1, '#d63c2f');
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(-218, -6); ctx.quadraticCurveTo(-110, -20, -26, -17);
  ctx.lineTo(26, -17); ctx.quadraticCurveTo(110, -20, 218, -6);
  ctx.quadraticCurveTo(214, 8, 196, 10); ctx.quadraticCurveTo(90, 2, 26, 4);
  ctx.lineTo(-26, 4); ctx.quadraticCurveTo(-90, 2, -196, 10);
  ctx.quadraticCurveTo(-214, 8, -218, -6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(120,60,40,0.35)'; ctx.lineWidth = 1.6; ctx.stroke();
  for (const side of [-1, 1]) {
    // Roundel: gold ring, teal drop — the Rainmaker mark.
    ctx.fillStyle = '#ffb703';
    ctx.beginPath(); ctx.arc(side * 152, -3, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0e7c86';
    ctx.beginPath();
    ctx.moveTo(side * 152, -14);
    ctx.quadraticCurveTo(side * 161, -1, side * 152, 7);
    ctx.quadraticCurveTo(side * 143, -1, side * 152, -14);
    ctx.fill();
    // Aileron hinge line and navigation light.
    ctx.strokeStyle = 'rgba(90,70,50,0.4)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(side * 96, 3); ctx.lineTo(side * 196, 8); ctx.stroke();
    ctx.fillStyle = side < 0 ? '#ff3b30' : '#2ee66b';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(side * 216, -3, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Tailplane and fin with the monsoon stripe.
  ctx.fillStyle = '#f7ead2';
  ctx.beginPath();
  ctx.moveTo(-86, 52); ctx.quadraticCurveTo(0, 42, 86, 52);
  ctx.quadraticCurveTo(80, 64, 0, 60); ctx.quadraticCurveTo(-80, 64, -86, 52);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d63c2f';
  ctx.beginPath();
  ctx.moveTo(-9, 58); ctx.quadraticCurveTo(-11, 6, 0, -2);
  ctx.quadraticCurveTo(11, 6, 9, 58); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffb703';
  ctx.beginPath();
  ctx.moveTo(-8, 34); ctx.lineTo(8, 34); ctx.lineTo(8.6, 44); ctx.lineTo(-8.6, 44);
  ctx.closePath(); ctx.fill();

  // Fuselage: tapered body seen from behind-above, scarlet spine stripe.
  const body = ctx.createLinearGradient(-30, 0, 30, 0);
  body.addColorStop(0, '#e8d9bc'); body.addColorStop(0.5, '#fffaf0'); body.addColorStop(1, '#e2d0ac');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -52);
  ctx.quadraticCurveTo(27, -44, 29, -8);
  ctx.quadraticCurveTo(28, 34, 15, 60);
  ctx.quadraticCurveTo(6, 70, 0, 70);
  ctx.quadraticCurveTo(-6, 70, -15, 60);
  ctx.quadraticCurveTo(-28, 34, -29, -8);
  ctx.quadraticCurveTo(-27, -44, 0, -52);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(120,60,40,0.3)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#d63c2f';
  ctx.beginPath();
  ctx.moveTo(-6.5, -50); ctx.quadraticCurveTo(0, -54, 6.5, -50);
  ctx.quadraticCurveTo(7, 10, 4.5, 62); ctx.lineTo(-4.5, 62);
  ctx.quadraticCurveTo(-7, 10, -6.5, -50);
  ctx.closePath(); ctx.fill();

  // Canopy with a sky glint and the pilot's helmet.
  const canopy = ctx.createLinearGradient(-18, -48, 18, -6);
  canopy.addColorStop(0, '#bfe9ff'); canopy.addColorStop(0.45, '#3d7ea6'); canopy.addColorStop(1, '#173d57');
  ctx.fillStyle = canopy;
  ctx.beginPath();
  ctx.moveTo(0, -50);
  ctx.quadraticCurveTo(19, -42, 18, -18);
  ctx.quadraticCurveTo(16, -2, 0, 2);
  ctx.quadraticCurveTo(-16, -2, -18, -18);
  ctx.quadraticCurveTo(-19, -42, 0, -50);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2b134';
  ctx.beginPath(); ctx.arc(0, -22, 8.5, 0, Math.PI * 2); ctx.fill(); // helmet
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-11, -42); ctx.quadraticCurveTo(-14, -26, -10, -12); ctx.stroke();

  // Registration along the rear fuselage.
  ctx.fillStyle = '#274b63';
  ctx.font = '700 12.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PK-RAIN', 0, 52);

  // Struts and twin pontoons.
  ctx.strokeStyle = '#8a6a48'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 20, 18); ctx.lineTo(side * 54, 60); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * 24, -6); ctx.lineTo(side * 54, 58); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * 118, 2); ctx.lineTo(side * 56, 58); ctx.stroke();
    const pont = ctx.createLinearGradient(side * 54 - 13, 0, side * 54 + 13, 0);
    pont.addColorStop(0, '#c9b48c'); pont.addColorStop(0.5, '#fdf3dc'); pont.addColorStop(1, '#b89a6c');
    ctx.fillStyle = pont;
    ctx.beginPath();
    ctx.moveTo(side * 54, 46);
    ctx.quadraticCurveTo(side * 68, 52, side * 67, 72);
    ctx.quadraticCurveTo(side * 66, 92, side * 54, 96);
    ctx.quadraticCurveTo(side * 42, 92, side * 41, 72);
    ctx.quadraticCurveTo(side * 40, 52, side * 54, 46);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d63c2f';
    ctx.fillRect(side * 54 - 12, 62, 24, 6);
  }

  // Propeller blur disc ahead of the nose, tips catching the sun.
  ctx.save();
  ctx.translate(0, -56);
  ctx.scale(1, 0.30);
  const disc = ctx.createRadialGradient(0, 0, 6, 0, 0, 86);
  disc.addColorStop(0, 'rgba(60,50,45,0.10)');
  disc.addColorStop(0.82, 'rgba(60,50,45,0.20)');
  disc.addColorStop(0.97, 'rgba(255,214,120,0.55)');
  disc.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = disc;
  ctx.beginPath(); ctx.arc(0, 0, 86, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(t * 39);
  ctx.fillStyle = 'rgba(52,42,38,0.55)';
  for (let i = 0; i < 3; i++) {
    ctx.rotate((Math.PI * 2) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.quadraticCurveTo(13, -30, 7, -82);
    ctx.quadraticCurveTo(0, -88, -7, -82); ctx.quadraticCurveTo(-13, -30, 0, 0);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#d63c2f';
  ctx.beginPath(); ctx.arc(0, -56, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffb703';
  ctx.beginPath(); ctx.arc(0, -56, 3.2, 0, Math.PI * 2); ctx.fill();

  // Exhaust wisps trailing from the cowl.
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 3;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 24, -34);
    ctx.quadraticCurveTo(side * 34, 6, side * 26 + Math.sin(t * 7 + side) * 5, 52);
    ctx.stroke();
  }
  ctx.restore();
}

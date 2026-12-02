import * as THREE from 'three';

export function createFloorAlphaFadeTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  // Smooth radial dissolution so the stage floor melts seamlessly into the infinite sky
  const grad = ctx.createRadialGradient(cx, cy, size * 0.14, cx, cy, size * 0.49);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.45, '#D4D4D4');
  grad.addColorStop(0.75, '#4A4A4A');
  grad.addColorStop(1, '#000000');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export function createChineseSigilTexture(
  primaryHex: string,
  secondaryHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Golden light blooming out from the central pedestal base
  const centerGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, size * 0.49);
  centerGrad.addColorStop(0, `${primaryHex}AA`);
  centerGrad.addColorStop(0.28, `${primaryHex}55`);
  centerGrad.addColorStop(0.55, `${secondaryHex}22`);
  centerGrad.addColorStop(0.85, `${primaryHex}08`);
  centerGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = centerGrad;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(cx, cy);

  // Outer soft glowing ring
  ctx.strokeStyle = primaryHex;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.45, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, size * 0.42, 0, Math.PI * 2);
  ctx.stroke();

  // 回纹 square fret blocks
  const fretCount = 48;
  for (let i = 0; i < fretCount; i++) {
    const a = (i / fretCount) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.strokeStyle = primaryHex;
    ctx.lineWidth = 2.2;
    ctx.globalAlpha = 0.55;
    ctx.strokeRect(-8, -size * 0.443, 16, 12);
    ctx.restore();
  }

  // 24 Radiating Golden Light Beams along the floor from the altar
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    const rayGrad = ctx.createLinearGradient(0, -size * 0.16, 0, -size * 0.46);
    rayGrad.addColorStop(0, `${primaryHex}AA`);
    rayGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.strokeStyle = rayGrad;
    ctx.lineWidth = i % 2 === 0 ? 4 : 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.16);
    ctx.lineTo(0, -size * 0.46);
    ctx.stroke();
    ctx.restore();
  }

  // 8-Petal Lotus geometry
  ctx.strokeStyle = primaryHex;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i / 8) * Math.PI * 2);
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.14);
    ctx.quadraticCurveTo(size * 0.075, -size * 0.24, 0, -size * 0.33);
    ctx.quadraticCurveTo(-size * 0.075, -size * 0.24, 0, -size * 0.14);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createTurntableTexture(
  primaryHex: string,
  secondaryHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.48;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(cx, cy);

  const sectors = 12;
  const blessingChars = ['福', '禄', '寿', '喜', '财', '吉', '顺', '旺', '安', '瑞', '盛', '运'];

  for (let i = 0; i < sectors; i++) {
    const startA = (i / sectors) * Math.PI * 2 - Math.PI / 2;
    const endA = ((i + 1) / sectors) * Math.PI * 2 - Math.PI / 2;
    const midA = (startA + endA) / 2;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, startA, endA);
    ctx.closePath();

    const secGrad = ctx.createRadialGradient(0, 0, radius * 0.2, 0, 0, radius);
    if (i % 2 === 0) {
      secGrad.addColorStop(0, '#7F1D1D');
      secGrad.addColorStop(0.65, '#B91C1C');
      secGrad.addColorStop(1, '#DC2626');
    } else {
      secGrad.addColorStop(0, '#450A0A');
      secGrad.addColorStop(0.65, '#7C2D12');
      secGrad.addColorStop(1, secondaryHex);
    }
    ctx.fillStyle = secGrad;
    ctx.fill();

    ctx.strokeStyle = primaryHex;
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.save();
    ctx.rotate(midA + Math.PI / 2);
    ctx.fillStyle = '#FEF08A';
    ctx.font = 'bold 48px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = primaryHex;
    ctx.shadowBlur = 12;
    ctx.fillText(blessingChars[i], 0, -radius * 0.72);
    ctx.restore();
  }

  ctx.strokeStyle = primaryHex;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(0, 0, radius - 6, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.36, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createRedEnvelopeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const width = 512;
  const height = 768;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Deep festive silk crimson gradient
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#E11D48');
  grad.addColorStop(0.35, '#C81E1E');
  grad.addColorStop(0.75, '#991B1B');
  grad.addColorStop(1, '#7F1D1D');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle vertical silk shimmer bands
  const sheen = ctx.createRadialGradient(width * 0.5, height * 0.48, 30, width * 0.5, height * 0.48, 340);
  sheen.addColorStop(0, 'rgba(254, 240, 138, 0.14)');
  sheen.addColorStop(0.55, 'rgba(239, 68, 68, 0.06)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, width, height);

  // Double gold-foil outer frame
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 10;
  ctx.strokeRect(20, 20, width - 40, height - 40);

  ctx.strokeStyle = 'rgba(254, 249, 195, 0.72)';
  ctx.lineWidth = 3;
  ctx.strokeRect(34, 34, width - 68, height - 68);

  // Corner gold accents
  const cornerSize = 26;
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 4;
  const corners: [number, number, number, number][] = [
    [34, 34, 1, 1],
    [width - 34, 34, -1, 1],
    [34, height - 34, 1, -1],
    [width - 34, height - 34, -1, -1],
  ];
  for (const [cx0, cy0, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx0, cy0 + sy * cornerSize);
    ctx.lineTo(cx0 + sx * cornerSize, cy0 + sy * cornerSize);
    ctx.lineTo(cx0 + sx * cornerSize, cy0);
    ctx.stroke();
  }

  // Top curved red envelope flap
  const flapGrad = ctx.createLinearGradient(0, 0, 0, 195);
  flapGrad.addColorStop(0, '#991B1B');
  flapGrad.addColorStop(1, '#DC2626');
  ctx.fillStyle = flapGrad;
  ctx.beginPath();
  ctx.moveTo(20, 20);
  ctx.lineTo(width - 20, 20);
  ctx.lineTo(width - 20, 138);
  ctx.quadraticCurveTo(width / 2, 224, 20, 138);
  ctx.closePath();
  ctx.fill();

  // Gold arc trim on the flap
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(20, 138);
  ctx.quadraticCurveTo(width / 2, 224, width - 20, 138);
  ctx.stroke();

  // Small top gold clasp medallion on flap tip
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.arc(width / 2, 180, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#991B1B';
  ctx.beginPath();
  ctx.arc(width / 2, 180, 9, 0, Math.PI * 2);
  ctx.fill();

  // Centerpiece: Large auspicious diamond (斗方) with prominent 福 character
  const cx = width / 2;
  const cy = 435;
  const diamondHalf = 148;

  // Soft gold aura ring behind the diamond
  const auraGrad = ctx.createRadialGradient(cx, cy, 70, cx, cy, 205);
  auraGrad.addColorStop(0, 'rgba(254, 240, 138, 0.42)');
  auraGrad.addColorStop(0.65, 'rgba(245, 158, 11, 0.14)');
  auraGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = auraGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 205, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI / 4);

  // Outer gold foil square border
  const sqGrad = ctx.createLinearGradient(-diamondHalf, -diamondHalf, diamondHalf, diamondHalf);
  sqGrad.addColorStop(0, '#FEF9C3');
  sqGrad.addColorStop(0.5, '#FBBF24');
  sqGrad.addColorStop(1, '#D97706');
  ctx.fillStyle = sqGrad;
  ctx.fillRect(-diamondHalf, -diamondHalf, diamondHalf * 2, diamondHalf * 2);

  // Inner vermilion diamond body so gold 福 has maximum contrast & glow
  const innerHalf = diamondHalf - 14;
  const innerGrad = ctx.createLinearGradient(-innerHalf, -innerHalf, innerHalf, innerHalf);
  innerGrad.addColorStop(0, '#B91C1C');
  innerGrad.addColorStop(0.5, '#991B1B');
  innerGrad.addColorStop(1, '#7F1D1D');
  ctx.fillStyle = innerGrad;
  ctx.fillRect(-innerHalf, -innerHalf, innerHalf * 2, innerHalf * 2);

  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 4;
  ctx.strokeRect(-innerHalf + 10, -innerHalf + 10, (innerHalf - 10) * 2, (innerHalf - 10) * 2);
  ctx.restore();

  // Bold upright golden 福 calligraphy inside the diamond
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;

  const fuGrad = ctx.createLinearGradient(cx, cy - 95, cx, cy + 95);
  fuGrad.addColorStop(0, '#FFFBEB');
  fuGrad.addColorStop(0.45, '#FEF08A');
  fuGrad.addColorStop(1, '#F59E0B');

  ctx.fillStyle = fuGrad;
  ctx.font = 'bold 198px "KaiTi", "STKaiti", "Noto Serif SC", "Songti SC", "PingFang SC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('福', cx, cy + 6);
  ctx.restore();

  // Auspicious bottom gold accent bar & subtle blessing
  ctx.fillStyle = '#FEF08A';
  ctx.globalAlpha = 0.9;
  ctx.font = 'bold 34px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('鸿运大吉', cx, height - 76);
  ctx.globalAlpha = 1;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createSkyLanternTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const width = 256;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#B91C1C');
  grad.addColorStop(0.45, '#F97316');
  grad.addColorStop(0.85, '#FDE047');
  grad.addColorStop(1, '#FFFBEB');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = 'rgba(127, 29, 29, 0.7)';
  ctx.font = 'bold 64px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('吉', width / 2, height * 0.48);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createSoftContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.75)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.35)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export function createBeamGradientTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 256, 0, 0);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.75)');
  grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.28)');
  grad.addColorStop(0.7, 'rgba(255, 255, 255, 0.06)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

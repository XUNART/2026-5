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
  const width = 256;
  const height = 384;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#EF4444');
  grad.addColorStop(0.5, '#DC2626');
  grad.addColorStop(1, '#991B1B');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#FBBF24';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, width - 20, height - 20);

  ctx.fillStyle = '#B91C1C';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(width, 0);
  ctx.lineTo(width, 105);
  ctx.quadraticCurveTo(width / 2, 175, 0, 105);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, 105);
  ctx.quadraticCurveTo(width / 2, 175, width, 105);
  ctx.stroke();

  const cx = width / 2;
  const cy = 148;
  const sealGrad = ctx.createRadialGradient(cx - 8, cy - 8, 4, cx, cy, 42);
  sealGrad.addColorStop(0, '#FEF08A');
  sealGrad.addColorStop(0.6, '#FBBF24');
  sealGrad.addColorStop(1, '#D97706');
  ctx.fillStyle = sealGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 40, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FFFBEB';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#991B1B';
  ctx.font = 'bold 42px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('福', cx, cy + 2);

  ctx.fillStyle = '#FBBF24';
  ctx.globalAlpha = 0.85;
  ctx.font = 'bold 26px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('鸿运大吉', cx, height - 52);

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

const { createCanvas, loadImage, registerFont } = require('canvas');
const path = require('path');

// ── Helper utilities ──────────────────────────────────────────────

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return {
    r: parseInt(h.substring(0, 2), 16),
    g: parseInt(h.substring(2, 4), 16),
    b: parseInt(h.substring(4, 6), 16),
  };
}

function darkenColor(hex, amount = 0.3) {
  const { r, g, b } = hexToRgb(hex);
  const f = 1 - amount;
  return `rgb(${Math.round(r * f)}, ${Math.round(g * f)}, ${Math.round(b * f)})`;
}

function lightenColor(hex, amount = 0.3) {
  const { r, g, b } = hexToRgb(hex);
  const f = amount;
  return `rgb(${Math.round(r + (255 - r) * f)}, ${Math.round(g + (255 - g) * f)}, ${Math.round(b + (255 - b) * f)})`;
}

function wrapText(ctx, text, maxWidth, font) {
  ctx.font = font;
  const words = text.split(' ');
  const lines = [];
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
}

function drawRoundedRect(ctx, x, y, w, h, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function coverImage(ctx, img, x, y, w, h) {
  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let sx, sy, sw, sh;

  if (imgRatio > boxRatio) {
    sh = img.height;
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
    sy = 0;
  } else {
    sw = img.width;
    sh = img.width / boxRatio;
    sx = 0;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function drawLogo(ctx, logoImg, x, y, maxW, maxH) {
  if (!logoImg) return;
  const ratio = Math.min(maxW / logoImg.width, maxH / logoImg.height);
  const w = logoImg.width * ratio;
  const h = logoImg.height * ratio;
  ctx.drawImage(logoImg, x, y, w, h);
}

function drawCtaButton(ctx, text, cx, cy, font, bgColor, textColor, paddingX = 40, paddingY = 16, radius = 8) {
  ctx.font = font;
  const metrics = ctx.measureText(text);
  const btnW = metrics.width + paddingX * 2;
  const btnH = parseInt(font) * 1.4 + paddingY * 2;
  const bx = cx - btnW / 2;
  const by = cy - btnH / 2;

  drawRoundedRect(ctx, bx, by, btnW, btnH, radius);
  ctx.fillStyle = bgColor;
  ctx.fill();

  ctx.fillStyle = textColor;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy);

  return { x: bx, y: by, w: btnW, h: btnH };
}

// ── Template 1: Full-Bleed Photo Overlay ──────────────────────────

function renderOverlay(ctx, w, h, data) {
  const { photo, headline, description, cta, logo, brandPrimary, brandSecondary, fonts, overlayOpacity } = data;

  // Background photo
  if (photo) {
    coverImage(ctx, photo, 0, 0, w, h);
  } else {
    ctx.fillStyle = brandPrimary || '#1a1a2e';
    ctx.fillRect(0, 0, w, h);
  }

  // Gradient overlay
  const opacity = overlayOpacity != null ? overlayOpacity : 0.55;
  const { r, g, b } = hexToRgb(brandPrimary || '#000000');
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${opacity * 0.3})`);
  grad.addColorStop(0.4, `rgba(${r}, ${g}, ${b}, ${opacity * 0.5})`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, ${opacity})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Logo top-left
  if (logo) {
    const logoSize = Math.round(w * 0.12);
    drawLogo(ctx, logo, w * 0.06, w * 0.06, logoSize, logoSize);
  }

  const isStory = h > w;
  const pad = w * 0.08;
  const textX = pad;
  const textW = w - pad * 2;

  // Headline
  const headlineSize = isStory ? Math.round(w * 0.09) : Math.round(w * 0.085);
  const headlineFont = `bold ${headlineSize}px ${fonts?.headline || 'Arial Black, Arial'}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  const headlineLines = wrapText(ctx, headline || 'Your Headline Here', textW, headlineFont);
  const headlineY = isStory ? h * 0.55 : h * 0.48;
  headlineLines.forEach((line, i) => {
    ctx.font = headlineFont;
    ctx.fillText(line, textX, headlineY + i * (headlineSize * 1.2));
  });

  // Description
  if (description) {
    const descSize = Math.round(headlineSize * 0.5);
    const descFont = `${descSize}px ${fonts?.body || 'Arial, sans-serif'}`;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    const descY = headlineY + headlineLines.length * (headlineSize * 1.2) + headlineSize * 0.5;
    const descLines = wrapText(ctx, description, textW, descFont);
    descLines.forEach((line, i) => {
      ctx.font = descFont;
      ctx.fillText(line, textX, descY + i * (descSize * 1.4));
    });
  }

  // CTA button
  if (cta) {
    const ctaSize = Math.round(headlineSize * 0.45);
    const ctaFont = `bold ${ctaSize}px ${fonts?.body || 'Arial, sans-serif'}`;
    const ctaY = isStory ? h * 0.88 : h * 0.88;
    drawCtaButton(ctx, cta, w / 2, ctaY, ctaFont, brandSecondary || '#e94560', '#ffffff', 50, 18, 10);
  }
}

// ── Template 2: Split Layout ──────────────────────────────────────

function renderSplit(ctx, w, h, data) {
  const { photo, headline, description, cta, logo, brandPrimary, brandSecondary, fonts } = data;
  const isStory = h > w;

  if (isStory) {
    // Story: photo top, text bottom
    const photoH = h * 0.5;

    if (photo) {
      coverImage(ctx, photo, 0, 0, w, photoH);
    } else {
      ctx.fillStyle = '#e0e0e0';
      ctx.fillRect(0, 0, w, photoH);
    }

    // Text panel
    ctx.fillStyle = brandPrimary || '#1a1a2e';
    ctx.fillRect(0, photoH, w, h - photoH);

    const pad = w * 0.08;
    const textW = w - pad * 2;
    const textStartY = photoH + h * 0.05;

    // Logo
    if (logo) {
      const logoSize = Math.round(w * 0.1);
      drawLogo(ctx, logo, pad, textStartY, logoSize, logoSize);
    }

    // Headline
    const headlineSize = Math.round(w * 0.08);
    const headlineFont = `bold ${headlineSize}px ${fonts?.headline || 'Arial Black, Arial'}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    const logoOffset = logo ? w * 0.12 : 0;
    const headlineY = textStartY + logoOffset;
    const headlineLines = wrapText(ctx, headline || 'Your Headline Here', textW, headlineFont);
    headlineLines.forEach((line, i) => {
      ctx.font = headlineFont;
      ctx.fillText(line, pad, headlineY + i * (headlineSize * 1.2));
    });

    // Description
    if (description) {
      const descSize = Math.round(headlineSize * 0.52);
      const descFont = `${descSize}px ${fonts?.body || 'Arial, sans-serif'}`;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      const descY = headlineY + headlineLines.length * (headlineSize * 1.2) + headlineSize * 0.4;
      const descLines = wrapText(ctx, description, textW, descFont);
      descLines.forEach((line, i) => {
        ctx.font = descFont;
        ctx.fillText(line, pad, descY + i * (descSize * 1.4));
      });
    }

    // CTA
    if (cta) {
      const ctaSize = Math.round(headlineSize * 0.45);
      const ctaFont = `bold ${ctaSize}px ${fonts?.body || 'Arial, sans-serif'}`;
      drawCtaButton(ctx, cta, w / 2, h * 0.9, ctaFont, brandSecondary || '#e94560', '#ffffff', 50, 18, 10);
    }
  } else {
    // Feed: photo left, text right
    const photoW = w * 0.48;

    if (photo) {
      coverImage(ctx, photo, 0, 0, photoW, h);
    } else {
      ctx.fillStyle = '#e0e0e0';
      ctx.fillRect(0, 0, photoW, h);
    }

    // Text panel
    ctx.fillStyle = brandPrimary || '#1a1a2e';
    ctx.fillRect(photoW, 0, w - photoW, h);

    const pad = w * 0.05;
    const textX = photoW + pad;
    const textW = w - photoW - pad * 2;

    // Logo
    if (logo) {
      const logoSize = Math.round(w * 0.08);
      drawLogo(ctx, logo, textX, h * 0.08, logoSize, logoSize);
    }

    // Headline
    const headlineSize = Math.round(w * 0.06);
    const headlineFont = `bold ${headlineSize}px ${fonts?.headline || 'Arial Black, Arial'}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    const headlineY = logo ? h * 0.22 : h * 0.15;
    const headlineLines = wrapText(ctx, headline || 'Your Headline Here', textW, headlineFont);
    headlineLines.forEach((line, i) => {
      ctx.font = headlineFont;
      ctx.fillText(line, textX, headlineY + i * (headlineSize * 1.25));
    });

    // Description
    if (description) {
      const descSize = Math.round(headlineSize * 0.55);
      const descFont = `${descSize}px ${fonts?.body || 'Arial, sans-serif'}`;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      const descY = headlineY + headlineLines.length * (headlineSize * 1.25) + headlineSize * 0.5;
      const descLines = wrapText(ctx, description, textW, descFont);
      descLines.forEach((line, i) => {
        ctx.font = descFont;
        ctx.fillText(line, textX, descY + i * (descSize * 1.4));
      });
    }

    // CTA
    if (cta) {
      const ctaSize = Math.round(headlineSize * 0.48);
      const ctaFont = `bold ${ctaSize}px ${fonts?.body || 'Arial, sans-serif'}`;
      drawCtaButton(ctx, cta, photoW + (w - photoW) / 2, h * 0.85, ctaFont, brandSecondary || '#e94560', '#ffffff', 40, 14, 8);
    }
  }
}

// ── Template 3: Card / Floating Style ─────────────────────────────

function renderCard(ctx, w, h, data) {
  const { photo, headline, description, cta, logo, brandPrimary, brandSecondary, fonts } = data;
  const isStory = h > w;

  // Solid background
  ctx.fillStyle = brandPrimary || '#1a1a2e';
  ctx.fillRect(0, 0, w, h);

  // Subtle pattern (diagonal lines)
  ctx.strokeStyle = `rgba(255,255,255,0.04)`;
  ctx.lineWidth = 1;
  for (let i = -h; i < w + h; i += 30) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + h, h);
    ctx.stroke();
  }

  const pad = w * 0.08;

  // Logo top-center
  if (logo) {
    const logoSize = Math.round(w * 0.1);
    drawLogo(ctx, logo, (w - logoSize) / 2, isStory ? h * 0.06 : h * 0.06, logoSize, logoSize);
  }

  // Headline above card
  const headlineSize = isStory ? Math.round(w * 0.075) : Math.round(w * 0.07);
  const headlineFont = `bold ${headlineSize}px ${fonts?.headline || 'Arial Black, Arial'}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  const headlineY = isStory ? h * 0.15 : h * 0.18;
  const headlineLines = wrapText(ctx, headline || 'Your Headline Here', w - pad * 2, headlineFont);
  headlineLines.forEach((line, i) => {
    ctx.font = headlineFont;
    ctx.fillText(line, w / 2, headlineY + i * (headlineSize * 1.2));
  });

  // Photo card
  const cardPad = w * 0.06;
  const cardW = w - cardPad * 2;
  const cardTopY = isStory ? h * 0.3 : h * 0.35;
  const cardH = isStory ? h * 0.42 : h * 0.38;
  const cardRadius = 20;

  // Card shadow
  ctx.shadowColor = 'rgba(0,0,0,0.3)';
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 10;
  drawRoundedRect(ctx, cardPad, cardTopY, cardW, cardH, cardRadius);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Photo inside card
  ctx.save();
  drawRoundedRect(ctx, cardPad, cardTopY, cardW, cardH, cardRadius);
  ctx.clip();
  if (photo) {
    coverImage(ctx, photo, cardPad, cardTopY, cardW, cardH);
  } else {
    ctx.fillStyle = '#e0e0e0';
    ctx.fillRect(cardPad, cardTopY, cardW, cardH);
  }
  ctx.restore();

  // Description below card
  if (description) {
    const descSize = Math.round(headlineSize * 0.52);
    const descFont = `${descSize}px ${fonts?.body || 'Arial, sans-serif'}`;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.textAlign = 'center';
    const descY = cardTopY + cardH + h * 0.04;
    const descLines = wrapText(ctx, description, w - pad * 3, descFont);
    descLines.forEach((line, i) => {
      ctx.font = descFont;
      ctx.fillText(line, w / 2, descY + i * (descSize * 1.4));
    });
  }

  // CTA button
  if (cta) {
    const ctaSize = Math.round(headlineSize * 0.48);
    const ctaFont = `bold ${ctaSize}px ${fonts?.body || 'Arial, sans-serif'}`;
    const ctaY = isStory ? h * 0.88 : h * 0.88;
    drawCtaButton(ctx, cta, w / 2, ctaY, ctaFont, brandSecondary || '#e94560', '#ffffff', 50, 18, 12);
  }
}

// ── Template 4: Bold Typography ───────────────────────────────────

function renderBoldType(ctx, w, h, data) {
  const { photo, headline, description, cta, logo, brandPrimary, brandSecondary, fonts } = data;
  const isStory = h > w;

  // Background with brand color
  ctx.fillStyle = brandPrimary || '#1a1a2e';
  ctx.fillRect(0, 0, w, h);

  // Accent shape (large circle with secondary color)
  const { r, g, b } = hexToRgb(brandSecondary || '#e94560');
  ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.15)`;
  ctx.beginPath();
  ctx.arc(w * 0.8, isStory ? h * 0.2 : h * 0.25, w * 0.5, 0, Math.PI * 2);
  ctx.fill();

  const pad = w * 0.08;

  // Logo top-left
  if (logo) {
    const logoSize = Math.round(w * 0.1);
    drawLogo(ctx, logo, pad, isStory ? h * 0.05 : h * 0.06, logoSize, logoSize);
  }

  // Huge headline
  const headlineSize = isStory ? Math.round(w * 0.13) : Math.round(w * 0.12);
  const headlineFont = `bold ${headlineSize}px ${fonts?.headline || 'Arial Black, Arial'}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  const headlineY = isStory ? h * 0.15 : h * 0.18;
  const headlineLines = wrapText(ctx, (headline || 'Your Headline Here').toUpperCase(), w - pad * 2, headlineFont);
  headlineLines.forEach((line, i) => {
    ctx.font = headlineFont;
    ctx.fillText(line, pad, headlineY + i * (headlineSize * 1.1));
  });

  // Accent line
  const lineY = headlineY + headlineLines.length * (headlineSize * 1.1) + headlineSize * 0.4;
  ctx.fillStyle = brandSecondary || '#e94560';
  ctx.fillRect(pad, lineY, w * 0.2, 6);

  // Description
  if (description) {
    const descSize = Math.round(headlineSize * 0.35);
    const descFont = `${descSize}px ${fonts?.body || 'Arial, sans-serif'}`;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.textAlign = 'left';
    const descY = lineY + h * 0.04;
    const descLines = wrapText(ctx, description, w * 0.65, descFont);
    descLines.forEach((line, i) => {
      ctx.font = descFont;
      ctx.fillText(line, pad, descY + i * (descSize * 1.5));
    });
  }

  // Small circular photo
  if (photo) {
    const photoSize = isStory ? w * 0.35 : w * 0.28;
    const photoX = isStory ? w * 0.65 : w * 0.72;
    const photoY = isStory ? h * 0.6 : h * 0.6;

    ctx.save();
    ctx.beginPath();
    ctx.arc(photoX, photoY, photoSize / 2, 0, Math.PI * 2);
    ctx.clip();
    coverImage(ctx, photo, photoX - photoSize / 2, photoY - photoSize / 2, photoSize, photoSize);
    ctx.restore();

    // Circle border
    ctx.strokeStyle = brandSecondary || '#e94560';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(photoX, photoY, photoSize / 2 + 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // CTA button
  if (cta) {
    const ctaSize = Math.round(headlineSize * 0.32);
    const ctaFont = `bold ${ctaSize}px ${fonts?.body || 'Arial, sans-serif'}`;
    const ctaY = isStory ? h * 0.9 : h * 0.88;
    drawCtaButton(ctx, cta, isStory ? w / 2 : w * 0.35, ctaY, ctaFont, brandSecondary || '#e94560', '#ffffff', 50, 18, 10);
  }
}

// ── Template 5: Gradient Duo-Tone ─────────────────────────────────

function renderGradient(ctx, w, h, data) {
  const { photo, headline, description, cta, logo, brandPrimary, brandSecondary, fonts, overlayOpacity } = data;
  const isStory = h > w;

  // Full photo background
  if (photo) {
    coverImage(ctx, photo, 0, 0, w, h);
  }

  // Duo-tone gradient with brand colors
  const { r: r1, g: g1, b: b1 } = hexToRgb(brandPrimary || '#1a1a2e');
  const { r: r2, g: g2, b: b2 } = hexToRgb(brandSecondary || '#e94560');
  const opacity = overlayOpacity != null ? overlayOpacity : 0.7;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, `rgba(${r1}, ${g1}, ${b1}, ${opacity})`);
  grad.addColorStop(1, `rgba(${r2}, ${g2}, ${b2}, ${opacity * 0.8})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const pad = w * 0.08;

  // Logo
  if (logo) {
    const logoSize = Math.round(w * 0.1);
    drawLogo(ctx, logo, pad, isStory ? h * 0.06 : h * 0.07, logoSize, logoSize);
  }

  // Center headline
  const headlineSize = isStory ? Math.round(w * 0.1) : Math.round(w * 0.09);
  const headlineFont = `bold ${headlineSize}px ${fonts?.headline || 'Arial Black, Arial'}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const headlineLines = wrapText(ctx, headline || 'Your Headline Here', w - pad * 2, headlineFont);
  const totalHeadlineH = headlineLines.length * headlineSize * 1.2;
  const headlineStartY = (h * 0.45) - totalHeadlineH / 2;
  headlineLines.forEach((line, i) => {
    ctx.font = headlineFont;
    ctx.fillText(line, w / 2, headlineStartY + i * (headlineSize * 1.2));
  });

  // Description
  if (description) {
    const descSize = Math.round(headlineSize * 0.45);
    const descFont = `${descSize}px ${fonts?.body || 'Arial, sans-serif'}`;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    const descY = headlineStartY + totalHeadlineH + headlineSize * 0.6;
    const descLines = wrapText(ctx, description, w - pad * 3, descFont);
    descLines.forEach((line, i) => {
      ctx.font = descFont;
      ctx.fillText(line, w / 2, descY + i * (descSize * 1.4));
    });
  }

  // CTA
  if (cta) {
    const ctaSize = Math.round(headlineSize * 0.42);
    const ctaFont = `bold ${ctaSize}px ${fonts?.body || 'Arial, sans-serif'}`;
    drawCtaButton(ctx, cta, w / 2, isStory ? h * 0.85 : h * 0.85, ctaFont, '#ffffff', brandPrimary || '#1a1a2e', 50, 18, 10);
  }
}

// ── Template 6: Minimal Strip ─────────────────────────────────────

function renderMinimalStrip(ctx, w, h, data) {
  const { photo, headline, description, cta, logo, brandPrimary, brandSecondary, fonts } = data;
  const isStory = h > w;

  // White/light background
  ctx.fillStyle = '#f8f9fa';
  ctx.fillRect(0, 0, w, h);

  const pad = w * 0.08;

  // Top color bar
  ctx.fillStyle = brandPrimary || '#1a1a2e';
  ctx.fillRect(0, 0, w, h * 0.04);

  // Logo
  if (logo) {
    const logoSize = Math.round(w * 0.1);
    drawLogo(ctx, logo, pad, isStory ? h * 0.07 : h * 0.08, logoSize, logoSize);
  }

  // Headline (dark text on light bg)
  const headlineSize = isStory ? Math.round(w * 0.085) : Math.round(w * 0.075);
  const headlineFont = `bold ${headlineSize}px ${fonts?.headline || 'Arial Black, Arial'}`;
  ctx.fillStyle = brandPrimary || '#1a1a2e';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  const headlineY = isStory ? h * 0.15 : h * 0.2;
  const headlineLines = wrapText(ctx, headline || 'Your Headline Here', w - pad * 2, headlineFont);
  headlineLines.forEach((line, i) => {
    ctx.font = headlineFont;
    ctx.fillText(line, pad, headlineY + i * (headlineSize * 1.2));
  });

  // Photo strip
  if (photo) {
    const stripY = isStory ? h * 0.38 : h * 0.42;
    const stripH = isStory ? h * 0.32 : h * 0.28;
    coverImage(ctx, photo, 0, stripY, w, stripH);
  }

  // Description below strip
  if (description) {
    const descSize = Math.round(headlineSize * 0.5);
    const descFont = `${descSize}px ${fonts?.body || 'Arial, sans-serif'}`;
    ctx.fillStyle = '#444444';
    ctx.textAlign = 'left';
    const descY = isStory ? h * 0.74 : h * 0.76;
    const descLines = wrapText(ctx, description, w - pad * 2, descFont);
    descLines.forEach((line, i) => {
      ctx.font = descFont;
      ctx.fillText(line, pad, descY + i * (descSize * 1.5));
    });
  }

  // CTA
  if (cta) {
    const ctaSize = Math.round(headlineSize * 0.42);
    const ctaFont = `bold ${ctaSize}px ${fonts?.body || 'Arial, sans-serif'}`;
    drawCtaButton(ctx, cta, w / 2, isStory ? h * 0.9 : h * 0.9, ctaFont, brandPrimary || '#1a1a2e', '#ffffff', 50, 18, 8);
  }
}

// ── Template 7: Testimonial / Quote Style ─────────────────────────

function renderTestimonial(ctx, w, h, data) {
  const { photo, headline, description, cta, logo, brandPrimary, brandSecondary, fonts } = data;
  const isStory = h > w;

  // Background
  ctx.fillStyle = brandPrimary || '#1a1a2e';
  ctx.fillRect(0, 0, w, h);

  const pad = w * 0.1;

  // Large quotation mark
  const quoteSize = Math.round(w * 0.35);
  ctx.fillStyle = `rgba(255,255,255,0.06)`;
  ctx.font = `bold ${quoteSize}px Georgia, serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('\u201C', pad * 0.5, isStory ? h * 0.08 : h * 0.03);

  // Logo top-center
  if (logo) {
    const logoSize = Math.round(w * 0.1);
    drawLogo(ctx, logo, (w - logoSize) / 2, isStory ? h * 0.06 : h * 0.06, logoSize, logoSize);
  }

  // Headline as "quote"
  const headlineSize = isStory ? Math.round(w * 0.07) : Math.round(w * 0.065);
  const headlineFont = `italic ${headlineSize}px ${fonts?.headline || 'Georgia, serif'}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  const headlineY = isStory ? h * 0.22 : h * 0.22;
  const headlineText = `\u201C${headline || 'Your Headline Here'}\u201D`;
  const headlineLines = wrapText(ctx, headlineText, w - pad * 2, headlineFont);
  headlineLines.forEach((line, i) => {
    ctx.font = headlineFont;
    ctx.fillText(line, w / 2, headlineY + i * (headlineSize * 1.35));
  });

  // Accent line
  const lineY = headlineY + headlineLines.length * (headlineSize * 1.35) + headlineSize * 0.6;
  ctx.fillStyle = brandSecondary || '#e94560';
  ctx.fillRect(w / 2 - w * 0.08, lineY, w * 0.16, 4);

  // Description
  if (description) {
    const descSize = Math.round(headlineSize * 0.55);
    const descFont = `${descSize}px ${fonts?.body || 'Arial, sans-serif'}`;
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    const descY = lineY + h * 0.04;
    const descLines = wrapText(ctx, description, w - pad * 2.5, descFont);
    descLines.forEach((line, i) => {
      ctx.font = descFont;
      ctx.fillText(line, w / 2, descY + i * (descSize * 1.5));
    });
  }

  // Small circular photo
  if (photo) {
    const photoSize = isStory ? w * 0.25 : w * 0.2;
    const photoY = isStory ? h * 0.72 : h * 0.72;
    ctx.save();
    ctx.beginPath();
    ctx.arc(w / 2, photoY, photoSize / 2, 0, Math.PI * 2);
    ctx.clip();
    coverImage(ctx, photo, w / 2 - photoSize / 2, photoY - photoSize / 2, photoSize, photoSize);
    ctx.restore();

    ctx.strokeStyle = brandSecondary || '#e94560';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w / 2, photoY, photoSize / 2 + 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // CTA
  if (cta) {
    const ctaSize = Math.round(headlineSize * 0.45);
    const ctaFont = `bold ${ctaSize}px ${fonts?.body || 'Arial, sans-serif'}`;
    drawCtaButton(ctx, cta, w / 2, isStory ? h * 0.92 : h * 0.91, ctaFont, brandSecondary || '#e94560', '#ffffff', 45, 16, 10);
  }
}

// ── Template 8: Info Banner ───────────────────────────────────────

function renderInfoBanner(ctx, w, h, data) {
  const { photo, headline, description, cta, logo, brandPrimary, brandSecondary, fonts } = data;
  const isStory = h > w;

  // Photo background
  if (photo) {
    coverImage(ctx, photo, 0, 0, w, h);
    // Heavy dark overlay
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.fillStyle = '#111111';
    ctx.fillRect(0, 0, w, h);
  }

  const pad = w * 0.08;

  // Top banner bar
  ctx.fillStyle = brandPrimary || '#1a1a2e';
  const bannerH = isStory ? h * 0.08 : h * 0.1;
  ctx.fillRect(0, isStory ? h * 0.12 : h * 0.1, w, bannerH);

  // School name in banner
  if (logo) {
    const logoSize = Math.round(bannerH * 0.7);
    drawLogo(ctx, logo, pad, (isStory ? h * 0.12 : h * 0.1) + (bannerH - logoSize) / 2, logoSize, logoSize);
  }

  // Central content box
  const boxPad = w * 0.06;
  const boxW = w - boxPad * 2;
  const boxH = isStory ? h * 0.45 : h * 0.42;
  const boxY = isStory ? h * 0.3 : h * 0.3;

  drawRoundedRect(ctx, boxPad, boxY, boxW, boxH, 16);
  const { r, g, b } = hexToRgb(brandPrimary || '#1a1a2e');
  ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.92)`;
  ctx.fill();

  // Headline inside box
  const headlineSize = isStory ? Math.round(w * 0.08) : Math.round(w * 0.075);
  const headlineFont = `bold ${headlineSize}px ${fonts?.headline || 'Arial Black, Arial'}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  const headlineY = boxY + boxH * 0.12;
  const headlineLines = wrapText(ctx, headline || 'Your Headline Here', boxW - pad * 2, headlineFont);
  headlineLines.forEach((line, i) => {
    ctx.font = headlineFont;
    ctx.fillText(line, w / 2, headlineY + i * (headlineSize * 1.2));
  });

  // Divider
  const divY = headlineY + headlineLines.length * (headlineSize * 1.2) + headlineSize * 0.4;
  ctx.fillStyle = brandSecondary || '#e94560';
  ctx.fillRect(w / 2 - w * 0.1, divY, w * 0.2, 3);

  // Description inside box
  if (description) {
    const descSize = Math.round(headlineSize * 0.48);
    const descFont = `${descSize}px ${fonts?.body || 'Arial, sans-serif'}`;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    const descY = divY + boxH * 0.06;
    const descLines = wrapText(ctx, description, boxW - pad * 2, descFont);
    descLines.forEach((line, i) => {
      ctx.font = descFont;
      ctx.fillText(line, w / 2, descY + i * (descSize * 1.5));
    });
  }

  // CTA below box
  if (cta) {
    const ctaSize = Math.round(headlineSize * 0.45);
    const ctaFont = `bold ${ctaSize}px ${fonts?.body || 'Arial, sans-serif'}`;
    drawCtaButton(ctx, cta, w / 2, isStory ? h * 0.88 : h * 0.86, ctaFont, brandSecondary || '#e94560', '#ffffff', 50, 18, 10);
  }
}

// ── Main render function ──────────────────────────────────────────

const TEMPLATES = {
  overlay: { name: 'Full-Bleed Overlay', render: renderOverlay },
  split: { name: 'Split Layout', render: renderSplit },
  card: { name: 'Card / Floating', render: renderCard },
  boldtype: { name: 'Bold Typography', render: renderBoldType },
  gradient: { name: 'Gradient Duo-Tone', render: renderGradient },
  minimal: { name: 'Minimal Strip', render: renderMinimalStrip },
  testimonial: { name: 'Testimonial Quote', render: renderTestimonial },
  infobanner: { name: 'Info Banner', render: renderInfoBanner },
};

async function renderCreative(templateId, width, height, data) {
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  // Load images from buffers
  const processedData = { ...data };

  if (data.photoBuffer) {
    processedData.photo = await loadImage(data.photoBuffer);
  }
  if (data.logoBuffer) {
    processedData.logo = await loadImage(data.logoBuffer);
  }

  const template = TEMPLATES[templateId];
  if (!template) {
    throw new Error(`Unknown template: ${templateId}`);
  }

  template.render(ctx, width, height, processedData);

  return canvas.toBuffer('image/png');
}

async function renderAllCreatives(configs) {
  const results = [];

  for (const config of configs) {
    const { templateId, width, height, data, label } = config;
    const buffer = await renderCreative(templateId, width, height, data);
    results.push({
      buffer,
      filename: label || `${templateId}_${width}x${height}.png`,
    });
  }

  return results;
}

module.exports = {
  TEMPLATES,
  renderCreative,
  renderAllCreatives,
};

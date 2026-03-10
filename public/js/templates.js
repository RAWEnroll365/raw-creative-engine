/* ══════════════════════════════════════════════════════════════════
   Client-side template rendering (mirrors server templates)
   Used for live preview in the browser
   ══════════════════════════════════════════════════════════════════ */

window.TemplateEngine = (() => {
  // ── Helpers ───────────────────────────────────────────────────

  function hexToRgb(hex) {
    const h = hex.replace('#', '');
    return {
      r: parseInt(h.substring(0, 2), 16),
      g: parseInt(h.substring(2, 4), 16),
      b: parseInt(h.substring(4, 6), 16),
    };
  }

  function wrapText(ctx, text, maxWidth, font) {
    ctx.font = font;
    const words = text.split(' ');
    const lines = [];
    let currentLine = '';
    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(testLine).width > maxWidth && currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) lines.push(currentLine);
    return lines;
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function coverImage(ctx, img, x, y, w, h) {
    const imgRatio = img.width / img.height;
    const boxRatio = w / h;
    let sx, sy, sw, sh;
    if (imgRatio > boxRatio) {
      sh = img.height; sw = img.height * boxRatio; sx = (img.width - sw) / 2; sy = 0;
    } else {
      sw = img.width; sh = img.width / boxRatio; sx = 0; sy = (img.height - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }

  function drawLogo(ctx, img, x, y, maxW, maxH) {
    if (!img) return;
    const ratio = Math.min(maxW / img.width, maxH / img.height);
    ctx.drawImage(img, x, y, img.width * ratio, img.height * ratio);
  }

  function drawCtaButton(ctx, text, cx, cy, font, bgColor, textColor, px = 40, py = 16, radius = 8) {
    ctx.font = font;
    const m = ctx.measureText(text);
    const bw = m.width + px * 2;
    const bh = parseInt(font) * 1.4 + py * 2;
    drawRoundedRect(ctx, cx - bw / 2, cy - bh / 2, bw, bh, radius);
    ctx.fillStyle = bgColor;
    ctx.fill();
    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, cy);
  }

  // ── Templates ─────────────────────────────────────────────────

  const templates = {
    overlay: {
      name: 'Full-Bleed Overlay',
      render(ctx, w, h, d) {
        if (d.photo) coverImage(ctx, d.photo, 0, 0, w, h);
        else { ctx.fillStyle = d.brandPrimary || '#1a1a2e'; ctx.fillRect(0, 0, w, h); }

        const opacity = d.overlayOpacity != null ? d.overlayOpacity : 0.55;
        const { r, g, b } = hexToRgb(d.brandPrimary || '#000000');
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, `rgba(${r},${g},${b},${opacity * 0.3})`);
        grad.addColorStop(0.4, `rgba(${r},${g},${b},${opacity * 0.5})`);
        grad.addColorStop(1, `rgba(${r},${g},${b},${opacity})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        if (d.logo) drawLogo(ctx, d.logo, w * 0.06, w * 0.06, w * 0.12, w * 0.12);

        const isStory = h > w;
        const pad = w * 0.08;
        const headlineSize = isStory ? Math.round(w * 0.09) : Math.round(w * 0.085);
        const hFont = `bold ${headlineSize}px ${d.fonts?.headline || 'Arial Black, Arial'}`;
        ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        const lines = wrapText(ctx, d.headline || 'Your Headline', w - pad * 2, hFont);
        const hy = isStory ? h * 0.55 : h * 0.48;
        lines.forEach((l, i) => { ctx.font = hFont; ctx.fillText(l, pad, hy + i * headlineSize * 1.2); });

        if (d.description) {
          const ds = Math.round(headlineSize * 0.5);
          const dFont = `${ds}px ${d.fonts?.body || 'Arial'}`;
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          const dy = hy + lines.length * headlineSize * 1.2 + headlineSize * 0.5;
          wrapText(ctx, d.description, w - pad * 2, dFont).forEach((l, i) => { ctx.font = dFont; ctx.fillText(l, pad, dy + i * ds * 1.4); });
        }

        if (d.cta) {
          const cs = Math.round(headlineSize * 0.45);
          drawCtaButton(ctx, d.cta, w / 2, isStory ? h * 0.88 : h * 0.88, `bold ${cs}px ${d.fonts?.body || 'Arial'}`, d.brandSecondary || '#e94560', '#fff', 50, 18, 10);
        }
      },
    },

    split: {
      name: 'Split Layout',
      render(ctx, w, h, d) {
        const isStory = h > w;
        if (isStory) {
          const pH = h * 0.5;
          if (d.photo) coverImage(ctx, d.photo, 0, 0, w, pH); else { ctx.fillStyle = '#e0e0e0'; ctx.fillRect(0, 0, w, pH); }
          ctx.fillStyle = d.brandPrimary || '#1a1a2e'; ctx.fillRect(0, pH, w, h - pH);
          const pad = w * 0.08; const tw = w - pad * 2;
          if (d.logo) drawLogo(ctx, d.logo, pad, pH + h * 0.05, w * 0.1, w * 0.1);
          const hs = Math.round(w * 0.08); const hf = `bold ${hs}px ${d.fonts?.headline || 'Arial Black'}`;
          ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
          const hy = pH + h * 0.05 + (d.logo ? w * 0.12 : 0);
          wrapText(ctx, d.headline || 'Your Headline', tw, hf).forEach((l, i) => { ctx.font = hf; ctx.fillText(l, pad, hy + i * hs * 1.2); });
          if (d.cta) { const cs = Math.round(hs * 0.45); drawCtaButton(ctx, d.cta, w / 2, h * 0.9, `bold ${cs}px ${d.fonts?.body || 'Arial'}`, d.brandSecondary || '#e94560', '#fff', 50, 18, 10); }
        } else {
          const pW = w * 0.48;
          if (d.photo) coverImage(ctx, d.photo, 0, 0, pW, h); else { ctx.fillStyle = '#e0e0e0'; ctx.fillRect(0, 0, pW, h); }
          ctx.fillStyle = d.brandPrimary || '#1a1a2e'; ctx.fillRect(pW, 0, w - pW, h);
          const pad = w * 0.05; const tx = pW + pad; const tw = w - pW - pad * 2;
          if (d.logo) drawLogo(ctx, d.logo, tx, h * 0.08, w * 0.08, w * 0.08);
          const hs = Math.round(w * 0.06); const hf = `bold ${hs}px ${d.fonts?.headline || 'Arial Black'}`;
          ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
          const hy = d.logo ? h * 0.22 : h * 0.15;
          wrapText(ctx, d.headline || 'Your Headline', tw, hf).forEach((l, i) => { ctx.font = hf; ctx.fillText(l, tx, hy + i * hs * 1.25); });
          if (d.cta) { const cs = Math.round(hs * 0.48); drawCtaButton(ctx, d.cta, pW + (w - pW) / 2, h * 0.85, `bold ${cs}px ${d.fonts?.body || 'Arial'}`, d.brandSecondary || '#e94560', '#fff', 40, 14, 8); }
        }
      },
    },

    card: {
      name: 'Card / Floating',
      render(ctx, w, h, d) {
        const isStory = h > w;
        ctx.fillStyle = d.brandPrimary || '#1a1a2e'; ctx.fillRect(0, 0, w, h);
        // pattern
        ctx.strokeStyle = 'rgba(255,255,255,0.04)'; ctx.lineWidth = 1;
        for (let i = -h; i < w + h; i += 30) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + h, h); ctx.stroke(); }

        const pad = w * 0.08;
        if (d.logo) drawLogo(ctx, d.logo, (w - w * 0.1) / 2, isStory ? h * 0.06 : h * 0.06, w * 0.1, w * 0.1);

        const hs = isStory ? Math.round(w * 0.075) : Math.round(w * 0.07);
        const hf = `bold ${hs}px ${d.fonts?.headline || 'Arial Black'}`;
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        const hy = isStory ? h * 0.15 : h * 0.18;
        wrapText(ctx, d.headline || 'Your Headline', w - pad * 2, hf).forEach((l, i) => { ctx.font = hf; ctx.fillText(l, w / 2, hy + i * hs * 1.2); });

        // Card
        const cp = w * 0.06; const cw = w - cp * 2; const cy = isStory ? h * 0.3 : h * 0.35; const ch = isStory ? h * 0.42 : h * 0.38;
        ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
        drawRoundedRect(ctx, cp, cy, cw, ch, 20); ctx.fillStyle = '#fff'; ctx.fill();
        ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;

        ctx.save(); drawRoundedRect(ctx, cp, cy, cw, ch, 20); ctx.clip();
        if (d.photo) coverImage(ctx, d.photo, cp, cy, cw, ch); else { ctx.fillStyle = '#e0e0e0'; ctx.fillRect(cp, cy, cw, ch); }
        ctx.restore();

        if (d.cta) { const cs = Math.round(hs * 0.48); drawCtaButton(ctx, d.cta, w / 2, isStory ? h * 0.88 : h * 0.88, `bold ${cs}px ${d.fonts?.body || 'Arial'}`, d.brandSecondary || '#e94560', '#fff', 50, 18, 12); }
      },
    },

    boldtype: {
      name: 'Bold Typography',
      render(ctx, w, h, d) {
        const isStory = h > w;
        ctx.fillStyle = d.brandPrimary || '#1a1a2e'; ctx.fillRect(0, 0, w, h);

        const { r, g, b } = hexToRgb(d.brandSecondary || '#e94560');
        ctx.fillStyle = `rgba(${r},${g},${b},0.15)`;
        ctx.beginPath(); ctx.arc(w * 0.8, isStory ? h * 0.2 : h * 0.25, w * 0.5, 0, Math.PI * 2); ctx.fill();

        const pad = w * 0.08;
        if (d.logo) drawLogo(ctx, d.logo, pad, isStory ? h * 0.05 : h * 0.06, w * 0.1, w * 0.1);

        const hs = isStory ? Math.round(w * 0.13) : Math.round(w * 0.12);
        const hf = `bold ${hs}px ${d.fonts?.headline || 'Arial Black'}`;
        ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        const hy = isStory ? h * 0.15 : h * 0.18;
        const lines = wrapText(ctx, (d.headline || 'Your Headline').toUpperCase(), w - pad * 2, hf);
        lines.forEach((l, i) => { ctx.font = hf; ctx.fillText(l, pad, hy + i * hs * 1.1); });

        // accent line
        const ly = hy + lines.length * hs * 1.1 + hs * 0.4;
        ctx.fillStyle = d.brandSecondary || '#e94560';
        ctx.fillRect(pad, ly, w * 0.2, 6);

        if (d.description) {
          const ds = Math.round(hs * 0.35); const df = `${ds}px ${d.fonts?.body || 'Arial'}`;
          ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.textAlign = 'left';
          wrapText(ctx, d.description, w * 0.65, df).forEach((l, i) => { ctx.font = df; ctx.fillText(l, pad, ly + h * 0.04 + i * ds * 1.5); });
        }

        if (d.photo) {
          const ps = isStory ? w * 0.35 : w * 0.28;
          const px2 = isStory ? w * 0.65 : w * 0.72;
          const py = isStory ? h * 0.6 : h * 0.6;
          ctx.save(); ctx.beginPath(); ctx.arc(px2, py, ps / 2, 0, Math.PI * 2); ctx.clip();
          coverImage(ctx, d.photo, px2 - ps / 2, py - ps / 2, ps, ps); ctx.restore();
          ctx.strokeStyle = d.brandSecondary || '#e94560'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(px2, py, ps / 2 + 2, 0, Math.PI * 2); ctx.stroke();
        }

        if (d.cta) { const cs = Math.round(hs * 0.32); drawCtaButton(ctx, d.cta, isStory ? w / 2 : w * 0.35, isStory ? h * 0.9 : h * 0.88, `bold ${cs}px ${d.fonts?.body || 'Arial'}`, d.brandSecondary || '#e94560', '#fff', 50, 18, 10); }
      },
    },

    gradient: {
      name: 'Gradient Duo-Tone',
      render(ctx, w, h, d) {
        if (d.photo) coverImage(ctx, d.photo, 0, 0, w, h);
        const { r: r1, g: g1, b: b1 } = hexToRgb(d.brandPrimary || '#1a1a2e');
        const { r: r2, g: g2, b: b2 } = hexToRgb(d.brandSecondary || '#e94560');
        const opacity = d.overlayOpacity != null ? d.overlayOpacity : 0.7;
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, `rgba(${r1},${g1},${b1},${opacity})`);
        grad.addColorStop(1, `rgba(${r2},${g2},${b2},${opacity * 0.8})`);
        ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);

        const isStory = h > w; const pad = w * 0.08;
        if (d.logo) drawLogo(ctx, d.logo, pad, isStory ? h * 0.06 : h * 0.07, w * 0.1, w * 0.1);

        const hs = isStory ? Math.round(w * 0.1) : Math.round(w * 0.09);
        const hf = `bold ${hs}px ${d.fonts?.headline || 'Arial Black'}`;
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const lines = wrapText(ctx, d.headline || 'Your Headline', w - pad * 2, hf);
        const totalH = lines.length * hs * 1.2;
        const startY = h * 0.45 - totalH / 2;
        lines.forEach((l, i) => { ctx.font = hf; ctx.fillText(l, w / 2, startY + i * hs * 1.2); });

        if (d.cta) { const cs = Math.round(hs * 0.42); drawCtaButton(ctx, d.cta, w / 2, isStory ? h * 0.85 : h * 0.85, `bold ${cs}px ${d.fonts?.body || 'Arial'}`, '#fff', d.brandPrimary || '#1a1a2e', 50, 18, 10); }
      },
    },

    minimal: {
      name: 'Minimal Strip',
      render(ctx, w, h, d) {
        const isStory = h > w; const pad = w * 0.08;
        ctx.fillStyle = '#f8f9fa'; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = d.brandPrimary || '#1a1a2e'; ctx.fillRect(0, 0, w, h * 0.04);

        if (d.logo) drawLogo(ctx, d.logo, pad, isStory ? h * 0.07 : h * 0.08, w * 0.1, w * 0.1);

        const hs = isStory ? Math.round(w * 0.085) : Math.round(w * 0.075);
        const hf = `bold ${hs}px ${d.fonts?.headline || 'Arial Black'}`;
        ctx.fillStyle = d.brandPrimary || '#1a1a2e'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        wrapText(ctx, d.headline || 'Your Headline', w - pad * 2, hf).forEach((l, i) => { ctx.font = hf; ctx.fillText(l, pad, (isStory ? h * 0.15 : h * 0.2) + i * hs * 1.2); });

        if (d.photo) {
          const sy = isStory ? h * 0.38 : h * 0.42; const sh = isStory ? h * 0.32 : h * 0.28;
          coverImage(ctx, d.photo, 0, sy, w, sh);
        }

        if (d.description) {
          const ds = Math.round(hs * 0.5); const df = `${ds}px ${d.fonts?.body || 'Arial'}`;
          ctx.fillStyle = '#444'; ctx.textAlign = 'left';
          wrapText(ctx, d.description, w - pad * 2, df).forEach((l, i) => { ctx.font = df; ctx.fillText(l, pad, (isStory ? h * 0.74 : h * 0.76) + i * ds * 1.5); });
        }

        if (d.cta) { const cs = Math.round(hs * 0.42); drawCtaButton(ctx, d.cta, w / 2, isStory ? h * 0.9 : h * 0.9, `bold ${cs}px ${d.fonts?.body || 'Arial'}`, d.brandPrimary || '#1a1a2e', '#fff', 50, 18, 8); }
      },
    },

    testimonial: {
      name: 'Testimonial Quote',
      render(ctx, w, h, d) {
        const isStory = h > w; const pad = w * 0.1;
        ctx.fillStyle = d.brandPrimary || '#1a1a2e'; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.font = `bold ${Math.round(w * 0.35)}px Georgia`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillText('\u201C', pad * 0.5, isStory ? h * 0.08 : h * 0.03);

        if (d.logo) drawLogo(ctx, d.logo, (w - w * 0.1) / 2, isStory ? h * 0.06 : h * 0.06, w * 0.1, w * 0.1);

        const hs = isStory ? Math.round(w * 0.07) : Math.round(w * 0.065);
        const hf = `italic ${hs}px ${d.fonts?.headline || 'Georgia, serif'}`;
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        const text = `\u201C${d.headline || 'Your Headline'}\u201D`;
        const hy = isStory ? h * 0.22 : h * 0.22;
        const lines = wrapText(ctx, text, w - pad * 2, hf);
        lines.forEach((l, i) => { ctx.font = hf; ctx.fillText(l, w / 2, hy + i * hs * 1.35); });

        const ly = hy + lines.length * hs * 1.35 + hs * 0.6;
        ctx.fillStyle = d.brandSecondary || '#e94560';
        ctx.fillRect(w / 2 - w * 0.08, ly, w * 0.16, 4);

        if (d.photo) {
          const ps = isStory ? w * 0.25 : w * 0.2;
          const py = isStory ? h * 0.72 : h * 0.72;
          ctx.save(); ctx.beginPath(); ctx.arc(w / 2, py, ps / 2, 0, Math.PI * 2); ctx.clip();
          coverImage(ctx, d.photo, w / 2 - ps / 2, py - ps / 2, ps, ps); ctx.restore();
          ctx.strokeStyle = d.brandSecondary || '#e94560'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(w / 2, py, ps / 2 + 2, 0, Math.PI * 2); ctx.stroke();
        }

        if (d.cta) { const cs = Math.round(hs * 0.45); drawCtaButton(ctx, d.cta, w / 2, isStory ? h * 0.92 : h * 0.91, `bold ${cs}px ${d.fonts?.body || 'Arial'}`, d.brandSecondary || '#e94560', '#fff', 45, 16, 10); }
      },
    },

    infobanner: {
      name: 'Info Banner',
      render(ctx, w, h, d) {
        const isStory = h > w; const pad = w * 0.08;
        if (d.photo) { coverImage(ctx, d.photo, 0, 0, w, h); ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, w, h); }
        else { ctx.fillStyle = '#111'; ctx.fillRect(0, 0, w, h); }

        const bannerH = isStory ? h * 0.08 : h * 0.1;
        ctx.fillStyle = d.brandPrimary || '#1a1a2e'; ctx.fillRect(0, isStory ? h * 0.12 : h * 0.1, w, bannerH);
        if (d.logo) drawLogo(ctx, d.logo, pad, (isStory ? h * 0.12 : h * 0.1) + (bannerH - bannerH * 0.7) / 2, bannerH * 0.7, bannerH * 0.7);

        const bp = w * 0.06; const bw = w - bp * 2; const bh = isStory ? h * 0.45 : h * 0.42; const by = isStory ? h * 0.3 : h * 0.3;
        const { r, g, b: bl } = hexToRgb(d.brandPrimary || '#1a1a2e');
        drawRoundedRect(ctx, bp, by, bw, bh, 16); ctx.fillStyle = `rgba(${r},${g},${bl},0.92)`; ctx.fill();

        const hs = isStory ? Math.round(w * 0.08) : Math.round(w * 0.075);
        const hf = `bold ${hs}px ${d.fonts?.headline || 'Arial Black'}`;
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        const hy = by + bh * 0.12;
        const lines = wrapText(ctx, d.headline || 'Your Headline', bw - pad * 2, hf);
        lines.forEach((l, i) => { ctx.font = hf; ctx.fillText(l, w / 2, hy + i * hs * 1.2); });

        const divY = hy + lines.length * hs * 1.2 + hs * 0.4;
        ctx.fillStyle = d.brandSecondary || '#e94560'; ctx.fillRect(w / 2 - w * 0.1, divY, w * 0.2, 3);

        if (d.description) {
          const ds = Math.round(hs * 0.48); const df = `${ds}px ${d.fonts?.body || 'Arial'}`;
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          wrapText(ctx, d.description, bw - pad * 2, df).forEach((l, i) => { ctx.font = df; ctx.fillText(l, w / 2, divY + bh * 0.06 + i * ds * 1.5); });
        }

        if (d.cta) { const cs = Math.round(hs * 0.45); drawCtaButton(ctx, d.cta, w / 2, isStory ? h * 0.88 : h * 0.86, `bold ${cs}px ${d.fonts?.body || 'Arial'}`, d.brandSecondary || '#e94560', '#fff', 50, 18, 10); }
      },
    },
  };

  return {
    templates,
    getTemplateList() {
      return Object.entries(templates).map(([id, t]) => ({ id, name: t.name }));
    },
    render(templateId, ctx, w, h, data) {
      const t = templates[templateId];
      if (t) t.render(ctx, w, h, data);
    },
  };
})();

/* ══════════════════════════════════════════════════════════════════
   Preview renderer — renders live preview on client-side canvas
   ══════════════════════════════════════════════════════════════════ */

window.PreviewEngine = (() => {
  let photoImages = [];   // loaded HTMLImageElement[]
  let logoImage = null;
  let currentTimeout = null;

  function loadImageFromFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async function setPhotos(files) {
    photoImages = [];
    for (const file of files) {
      try {
        const img = await loadImageFromFile(file);
        photoImages.push(img);
      } catch (e) {
        console.warn('Failed to load photo:', e);
      }
    }
  }

  async function setLogo(file) {
    if (!file) { logoImage = null; return; }
    try {
      logoImage = await loadImageFromFile(file);
    } catch (e) {
      console.warn('Failed to load logo:', e);
      logoImage = null;
    }
  }

  function renderPreview(canvas, templateId, width, height, data, photoIndex = 0) {
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    // Clear
    ctx.clearRect(0, 0, width, height);

    // Merge in loaded images
    const renderData = {
      ...data,
      photo: photoImages[photoIndex] || photoImages[0] || null,
      logo: logoImage,
    };

    window.TemplateEngine.render(templateId, ctx, width, height, renderData);
  }

  // Debounced preview update
  function schedulePreview(canvas, templateId, width, height, data, photoIndex, delay = 150) {
    if (currentTimeout) clearTimeout(currentTimeout);
    currentTimeout = setTimeout(() => {
      renderPreview(canvas, templateId, width, height, data, photoIndex);
    }, delay);
  }

  // Generate thumbnail for template selection
  function renderThumbnail(canvas, templateId, data) {
    const thumbW = 200;
    const thumbH = 200;
    canvas.width = thumbW;
    canvas.height = thumbH;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, thumbW, thumbH);

    const renderData = {
      ...data,
      photo: photoImages[0] || null,
      logo: logoImage,
    };

    window.TemplateEngine.render(templateId, ctx, thumbW, thumbH, renderData);
  }

  return {
    setPhotos,
    setLogo,
    renderPreview,
    schedulePreview,
    renderThumbnail,
    getPhotoCount: () => photoImages.length,
    hasLogo: () => logoImage !== null,
  };
})();

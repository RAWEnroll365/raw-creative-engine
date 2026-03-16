/* ══════════════════════════════════════════════════════════════════
   RAW Creative Engine v2 — Main Application
   Supports Templated.io (primary) and Canvas fallback
   ══════════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  // ── State ───────────────────────────────────────────────────────

  const state = {
    currentStep: 1,
    totalSteps: 5,
    photoFiles: [],
    refFiles: [],
    logoFile: null,
    styleAnalysis: null,
    renderMode: 'canvas', // 'falai', 'templated', or 'canvas'
    allTemplates: [],      // fetched from API
    selectedTemplates: [],  // IDs of selected templates
    copyVariations: [{ primaryText: '', headline: '', description: '', cta: '' }],
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  // ── Wizard Navigation ───────────────────────────────────────────

  function goToStep(step) {
    if (step < 1 || step > state.totalSteps) return;
    $(`.wizard-step.active`)?.classList.remove('active');
    $(`#step${step}`).classList.add('active');

    $$('.progress-step').forEach((el) => {
      const s = parseInt(el.dataset.step);
      el.classList.remove('active', 'completed');
      if (s === step) el.classList.add('active');
      else if (s < step) el.classList.add('completed');
    });

    state.currentStep = step;
    $('#btnPrev').style.visibility = step === 1 ? 'hidden' : 'visible';
    $('#btnNext').style.display = step === state.totalSteps ? 'none' : '';

    // Update progress fill bar
    const fill = $('#progressFill');
    if (fill) fill.style.width = ((step / state.totalSteps) * 100) + '%';

    if (step === 4) initTemplateStep();
    if (step === 5) initGenerateStep();
    autoSave();
  }

  $$('.progress-step').forEach((el) => {
    el.addEventListener('click', () => {
      const target = parseInt(el.dataset.step);
      if (target <= state.currentStep + 1) goToStep(target);
    });
  });

  $('#btnNext').addEventListener('click', () => goToStep(state.currentStep + 1));
  $('#btnPrev').addEventListener('click', () => goToStep(state.currentStep - 1));

  // ── Step 1: School Info ─────────────────────────────────────────

  function syncColor(colorId, hexId) {
    const colorInput = $(`#${colorId}`);
    const hexInput = $(`#${hexId}`);
    colorInput.addEventListener('input', () => { hexInput.value = colorInput.value; });
    hexInput.addEventListener('input', () => {
      if (/^#[0-9a-fA-F]{6}$/.test(hexInput.value)) colorInput.value = hexInput.value;
    });
  }
  syncColor('brandPrimary', 'brandPrimaryHex');
  syncColor('brandSecondary', 'brandSecondaryHex');

  // Logo upload
  const logoUpload = $('#logoUpload');
  const logoFile = $('#logoFile');
  logoUpload.addEventListener('click', () => logoFile.click());
  logoFile.addEventListener('change', () => {
    if (logoFile.files[0]) {
      state.logoFile = logoFile.files[0];
      const url = URL.createObjectURL(state.logoFile);
      $('#logoPreview').src = url;
      $('#logoPreview').style.display = 'block';
      $('#logoPlaceholder').style.display = 'none';
      if (typeof PreviewEngine !== 'undefined') PreviewEngine.setLogo(state.logoFile);
    }
  });

  // ── Step 2: Assets ──────────────────────────────────────────────

  function setupMultiUpload(zoneId, fileId, previewsId, placeholderId, stateKey, maxFiles) {
    const zone = $(`#${zoneId}`);
    const fileInput = $(`#${fileId}`);
    const previews = $(`#${previewsId}`);
    const placeholder = $(`#${placeholderId}`);

    zone.addEventListener('click', (e) => {
      if (e.target.closest('.upload-thumb-remove')) return;
      fileInput.click();
    });

    zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.style.borderColor = '#2563eb'; });
    zone.addEventListener('dragleave', () => { zone.style.borderColor = ''; });
    zone.addEventListener('drop', (e) => { e.preventDefault(); zone.style.borderColor = ''; handleFiles(e.dataTransfer.files); });
    fileInput.addEventListener('change', () => handleFiles(fileInput.files));

    function handleFiles(files) {
      for (const file of files) {
        if (state[stateKey].length >= maxFiles) break;
        if (!file.type.startsWith('image/')) continue;
        state[stateKey].push(file);
      }
      renderPreviews();
      if (stateKey === 'photoFiles' && typeof PreviewEngine !== 'undefined') PreviewEngine.setPhotos(state.photoFiles);
      if (stateKey === 'refFiles') $('#btnAnalyzeStyle').disabled = state.refFiles.length === 0;
    }

    function renderPreviews() {
      previews.innerHTML = '';
      if (state[stateKey].length > 0) {
        zone.classList.add('has-files');
        placeholder.style.display = 'none';
      } else {
        zone.classList.remove('has-files');
        placeholder.style.display = '';
      }
      state[stateKey].forEach((file, i) => {
        const thumb = document.createElement('div');
        thumb.className = 'upload-thumb';
        const img = document.createElement('img');
        img.src = URL.createObjectURL(file);
        const btn = document.createElement('button');
        btn.className = 'upload-thumb-remove';
        btn.textContent = '\u00d7';
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          state[stateKey].splice(i, 1);
          renderPreviews();
          if (stateKey === 'photoFiles' && typeof PreviewEngine !== 'undefined') PreviewEngine.setPhotos(state.photoFiles);
          if (stateKey === 'refFiles') $('#btnAnalyzeStyle').disabled = state.refFiles.length === 0;
        });
        thumb.appendChild(img);
        thumb.appendChild(btn);
        previews.appendChild(thumb);
      });
    }
  }

  setupMultiUpload('photosUpload', 'photosFile', 'photosPreviews', 'photosPlaceholder', 'photoFiles', 3);
  setupMultiUpload('refsUpload', 'refsFile', 'refsPreviews', 'refsPlaceholder', 'refFiles', 3);

  // Analyze style
  $('#btnAnalyzeStyle').addEventListener('click', async () => {
    const btn = $('#btnAnalyzeStyle');
    btn.disabled = true;
    btn.innerHTML = '<div class="spinner" style="width:16px;height:16px;border-width:2px;display:inline-block;vertical-align:middle;margin-right:6px"></div> Analyzing...';
    try {
      const formData = new FormData();
      state.refFiles.forEach((f) => formData.append('references', f));
      const res = await fetch('/api/analyze-style', { method: 'POST', body: formData });
      if (!res.ok) throw new Error((await res.json()).error || 'Analysis failed');
      state.styleAnalysis = await res.json();
      showStyleAnalysis(state.styleAnalysis);
    } catch (err) {
      alert('Style analysis failed: ' + err.message);
    } finally {
      btn.disabled = state.refFiles.length === 0;
      btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg> Analyze Reference Style with AI';
    }
  });

  function showStyleAnalysis(a) {
    $('#styleAnalysisResult').style.display = 'block';
    let html = '';
    if (a.colorPalette?.length) {
      html += '<div class="analysis-colors">';
      a.colorPalette.forEach((c) => { html += `<div class="analysis-swatch" style="background:${c}" title="${c}"></div>`; });
      html += '</div>';
    }
    [['Layout', a.layoutStyle], ['Typography', a.typographyFeel], ['Mood', a.mood], ['Photo Treatment', a.photoTreatment], ['Suggestions', a.suggestions]].forEach(([l, v]) => {
      if (v) html += `<div class="analysis-field"><strong>${l}:</strong> ${v}</div>`;
    });
    $('#styleAnalysisContent').innerHTML = html;
  }

  // ── Step 3: Ad Copy ─────────────────────────────────────────────

  $('#toggleProvide').addEventListener('click', () => {
    $('#toggleProvide').classList.add('active');
    $('#toggleGenerate').classList.remove('active');
    $('#copyProvideMode').style.display = '';
    $('#copyGenerateMode').style.display = 'none';
  });
  $('#toggleGenerate').addEventListener('click', () => {
    $('#toggleGenerate').classList.add('active');
    $('#toggleProvide').classList.remove('active');
    $('#copyGenerateMode').style.display = '';
    $('#copyProvideMode').style.display = 'none';
  });

  $('#btnAddCopy').addEventListener('click', () => {
    state.copyVariations.push({ primaryText: '', headline: '', description: '', cta: '' });
    addCopyVariationUI(state.copyVariations.length - 1);
  });

  function addCopyVariationUI(idx) {
    const container = $('#copyVariations');
    const div = document.createElement('div');
    div.className = 'copy-variation';
    div.dataset.index = idx;
    div.innerHTML = `
      <div class="copy-var-header">
        <span class="copy-var-label">Variation ${idx + 1}</span>
        <button class="btn-icon btn-remove-copy" title="Remove">\u00d7</button>
      </div>
      <div class="form-grid">
        <div class="form-group full-width"><label>Primary Text <small>(above the ad)</small></label><textarea class="copy-primaryText" rows="2" placeholder="Compelling hook text..."></textarea></div>
        <div class="form-group full-width"><label>Headline <small>(on the image)</small></label><input type="text" class="copy-headline" placeholder="Short punchy headline"></div>
        <div class="form-group"><label>Description</label><input type="text" class="copy-description" placeholder="Brief supporting text"></div>
        <div class="form-group"><label>CTA Button Text</label><input type="text" class="copy-cta" placeholder="e.g., Enroll Now"></div>
      </div>`;
    div.querySelector('.btn-remove-copy').addEventListener('click', () => {
      state.copyVariations.splice(idx, 1);
      rebuildCopyUI();
    });
    container.appendChild(div);
  }

  function rebuildCopyUI() {
    const container = $('#copyVariations');
    container.innerHTML = '';
    state.copyVariations.forEach((copy, i) => {
      addCopyVariationUI(i);
      const el = container.children[i];
      el.querySelector('.copy-primaryText').value = copy.primaryText || '';
      el.querySelector('.copy-headline').value = copy.headline || '';
      el.querySelector('.copy-description').value = copy.description || '';
      el.querySelector('.copy-cta').value = copy.cta || '';
      if (i === 0 && state.copyVariations.length === 1) el.querySelector('.btn-remove-copy').style.display = 'none';
    });
  }

  // Generate copy with Claude
  $('#btnGenerateCopy').addEventListener('click', async () => {
    const btn = $('#btnGenerateCopy');
    btn.disabled = true;
    btn.innerHTML = '<div class="spinner" style="width:16px;height:16px;border-width:2px;display:inline-block;vertical-align:middle;margin-right:6px"></div> Generating...';
    try {
      const schoolData = {
        name: $('#schoolName').value, location: $('#schoolLocation').value,
        grades: $('#schoolGrades').value, deadline: $('#schoolDeadline').value,
        programs: $('#schoolPrograms').value, usps: $('#schoolUSPs').value, contact: $('#schoolContact').value,
      };
      const res = await fetch('/api/generate-copy', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ schoolData, instructions: $('#copyInstructions').value, count: parseInt($('#copyCount').value) }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Generation failed');
      state.copyVariations = await res.json();
      $('#toggleProvide').click();
      rebuildCopyUI();
      $('#generatedCopyResult').style.display = 'block';
      $('#generatedCopyResult').innerHTML = `<p style="color:var(--success);font-size:0.85rem;margin-top:0.5rem">Generated ${state.copyVariations.length} variations. Review and edit above.</p>`;
    } catch (err) {
      alert('Copy generation failed: ' + err.message);
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg> Generate Copy with Claude';
    }
  });

  // ── Step 4: Template Selection ──────────────────────────────────

  let templatesLoaded = false;

  async function initTemplateStep() {
    if (templatesLoaded) { updateTemplateCount(); return; }

    const grid = $('#templateGrid');
    grid.innerHTML = '<div class="template-loading"><div class="spinner"></div><span>Loading templates...</span></div>';

    try {
      const res = await fetch('/api/templates');
      const data = await res.json();

      state.renderMode = data.mode;
      state.allTemplates = data.templates;

      // Show mode badge
      const badge = $('#modeBadge');
      if (data.mode === 'falai') {
        badge.className = 'mode-badge mode-falai';
        badge.textContent = '\u2728 FAL.ai (FLUX) \u2014 ' + data.templates.length + ' style references';
        badge.style.display = 'inline-flex';
      } else if (data.mode === 'templated') {
        badge.className = 'mode-badge mode-templated';
        badge.textContent = '\u2713 Templated.io connected \u2014 ' + data.templates.length + ' templates';
        badge.style.display = 'inline-flex';
      } else {
        badge.className = 'mode-badge mode-canvas';
        badge.textContent = '\u26a0 Canvas fallback \u2014 add FAL_KEY or TEMPLATED_API_KEY';
        badge.style.display = 'inline-flex';
      }

      // Default: select first 2
      if (state.selectedTemplates.length === 0 && data.templates.length > 0) {
        state.selectedTemplates = data.templates.slice(0, 2).map((t) => t.id);
      }

      renderTemplateGrid(data.templates);
      templatesLoaded = true;

    } catch (err) {
      grid.innerHTML = `<div class="template-loading"><span style="color:var(--error)">Failed to load templates: ${err.message}</span></div>`;
    }

    // Custom size toggle
    const customCb = $('input[name="adSize"][value="custom"]');
    if (customCb) {
      customCb.addEventListener('change', function () {
        $('#customSizeInputs').style.display = this.checked ? 'flex' : 'none';
      });
    }

    // Overlay opacity
    const opSlider = $('#overlayOpacity');
    if (opSlider) opSlider.addEventListener('input', function () { $('#overlayOpacityVal').textContent = this.value + '%'; });

    // Search
    $('#templateSearch').addEventListener('input', function () {
      const q = this.value.toLowerCase();
      const filtered = state.allTemplates.filter((t) => (t.name || '').toLowerCase().includes(q));
      renderTemplateGrid(filtered);
    });

    // Select/deselect all
    $('#btnSelectAll').addEventListener('click', () => {
      state.selectedTemplates = state.allTemplates.map((t) => t.id);
      renderTemplateGrid(state.allTemplates);
    });
    $('#btnDeselectAll').addEventListener('click', () => {
      state.selectedTemplates = [];
      renderTemplateGrid(state.allTemplates);
    });
  }

  function renderTemplateGrid(templates) {
    const grid = $('#templateGrid');
    grid.innerHTML = '';

    if (templates.length === 0) {
      grid.innerHTML = '<div class="template-loading"><span>No templates found</span></div>';
      return;
    }

    templates.forEach((t) => {
      const card = document.createElement('div');
      card.className = 'template-card' + (state.selectedTemplates.includes(t.id) ? ' selected' : '');
      card.dataset.id = t.id;

      const thumbDiv = document.createElement('div');
      thumbDiv.className = 'template-thumb';

      if (t.thumbnail) {
        // Templated.io mode — real thumbnail image
        const img = document.createElement('img');
        img.src = t.thumbnail;
        img.alt = t.name;
        img.loading = 'lazy';
        thumbDiv.appendChild(img);
      } else if (state.renderMode === 'canvas' && typeof TemplateEngine !== 'undefined') {
        // Canvas fallback — render thumbnail
        const canvas = document.createElement('canvas');
        thumbDiv.appendChild(canvas);
        const thumbData = {
          headline: $('#schoolName').value || 'School Name',
          description: 'Now Enrolling',
          cta: 'Learn More',
          brandPrimary: $('#brandPrimary').value,
          brandSecondary: $('#brandSecondary').value,
          fonts: { headline: $('#headlineFont')?.value || 'Arial Black', body: $('#bodyFont')?.value || 'Arial' },
          overlayOpacity: parseInt($('#overlayOpacity')?.value || 55) / 100,
        };
        if (typeof PreviewEngine !== 'undefined') PreviewEngine.renderThumbnail(canvas, t.id, thumbData);
      } else {
        thumbDiv.innerHTML = '<div class="thumb-placeholder">' + t.name + '</div>';
      }

      const name = document.createElement('div');
      name.className = 'template-name';
      name.textContent = t.name;
      name.title = t.name;

      card.appendChild(thumbDiv);
      card.appendChild(name);

      card.addEventListener('click', () => {
        card.classList.toggle('selected');
        if (card.classList.contains('selected')) {
          if (!state.selectedTemplates.includes(t.id)) state.selectedTemplates.push(t.id);
        } else {
          state.selectedTemplates = state.selectedTemplates.filter((x) => x !== t.id);
        }
        updateTemplateCount();
      });

      grid.appendChild(card);
    });

    updateTemplateCount();
  }

  function updateTemplateCount() {
    const el = $('#templateCount');
    if (el) el.textContent = state.selectedTemplates.length + ' selected';
  }

  // ── Step 5: Preview & Generate ──────────────────────────────────

  function collectCopyFromUI() {
    const variations = [];
    $$('.copy-variation').forEach((el) => {
      variations.push({
        primaryText: el.querySelector('.copy-primaryText')?.value || '',
        headline: el.querySelector('.copy-headline')?.value || '',
        description: el.querySelector('.copy-description')?.value || '',
        cta: el.querySelector('.copy-cta')?.value || '',
      });
    });
    if (variations.length > 0) state.copyVariations = variations;
    return state.copyVariations;
  }

  function getSelectedSizes() {
    const sizes = [];
    $$('input[name="adSize"]:checked').forEach((cb) => {
      if (cb.value === 'custom') {
        sizes.push({ w: parseInt($('#customW').value) || 1080, h: parseInt($('#customH').value) || 1080, label: 'custom' });
      } else {
        const [w, h] = cb.value.split('x').map(Number);
        const labels = { '1080x1080': 'feed', '1080x1920': 'story', '1200x628': 'link_ad' };
        sizes.push({ w, h, label: labels[cb.value] || `${w}x${h}` });
      }
    });
    return sizes.length ? sizes : [{ w: 1080, h: 1080, label: 'feed' }];
  }

  function initGenerateStep() {
    collectCopyFromUI();

    // Preview controls
    const templateSel = $('#previewTemplate');
    templateSel.innerHTML = '';
    state.selectedTemplates.forEach((id) => {
      const t = state.allTemplates.find((x) => x.id === id);
      if (t) {
        const opt = document.createElement('option');
        opt.value = id;
        opt.textContent = t.name;
        templateSel.appendChild(opt);
      }
    });

    const sizeSel = $('#previewSize');
    sizeSel.innerHTML = '';
    getSelectedSizes().forEach((s) => {
      const opt = document.createElement('option');
      opt.value = `${s.w}x${s.h}`;
      opt.textContent = `${s.w}\u00d7${s.h} ${s.label}`;
      sizeSel.appendChild(opt);
    });

    const copySel = $('#previewCopy');
    copySel.innerHTML = '';
    state.copyVariations.forEach((c, i) => {
      const opt = document.createElement('option');
      opt.value = i;
      opt.textContent = `V${i + 1}: ${(c.headline || 'No headline').substring(0, 30)}`;
      copySel.appendChild(opt);
    });

    // Summary
    const copies = state.copyVariations.filter((c) => c.headline);
    const sizes = getSelectedSizes();
    const total = state.selectedTemplates.length * sizes.length * Math.max(copies.length, 1);

    $('#genSummaryContent').innerHTML = `
      <div class="gen-stat"><strong>${state.selectedTemplates.length}</strong> template(s) selected</div>
      <div class="gen-stat"><strong>${sizes.length}</strong> size(s): ${sizes.map((s) => `${s.w}\u00d7${s.h}`).join(', ')}</div>
      <div class="gen-stat"><strong>${copies.length || 1}</strong> copy variation(s)</div>
      <div class="gen-stat"><strong>Rendering via:</strong> ${state.renderMode === 'falai' ? 'FAL.ai FLUX (AI generation)' : state.renderMode === 'templated' ? 'Templated.io API' : 'Canvas (built-in)'}</div>
      <div class="gen-stat" style="margin-top:0.5rem;font-size:1rem"><strong>${total} total creatives</strong> will be generated</div>
    `;

    // Preview
    updatePreview();
  }

  function updatePreview() {
    const templateId = $('#previewTemplate')?.value || state.selectedTemplates[0];
    const copyIdx = parseInt($('#previewCopy')?.value) || 0;
    const copy = state.copyVariations[copyIdx] || {};

    if (state.renderMode === 'falai' || state.renderMode === 'templated') {
      // Show template thumbnail as preview
      const t = state.allTemplates.find((x) => x.id === templateId);
      const wrap = $('#previewWrap');
      if (t?.thumbnail) {
        const canvas = $('#previewCanvas');
        canvas.style.display = 'none';
        let img = wrap.querySelector('.preview-img');
        if (!img) {
          img = document.createElement('img');
          img.className = 'preview-img';
          img.style.cssText = 'max-width:100%;max-height:600px;border-radius:6px;box-shadow:0 2px 8px rgba(0,0,0,0.08)';
          wrap.appendChild(img);
        }
        img.src = t.thumbnail;
        img.style.display = '';
      }
    } else if (typeof PreviewEngine !== 'undefined' && typeof TemplateEngine !== 'undefined') {
      // Canvas fallback preview
      const canvas = $('#previewCanvas');
      canvas.style.display = '';
      const wrap = $('#previewWrap');
      const existingImg = wrap.querySelector('.preview-img');
      if (existingImg) existingImg.style.display = 'none';

      const sizeVal = $('#previewSize')?.value || '1080x1080';
      const [w, h] = sizeVal.split('x').map(Number);
      const data = {
        headline: copy.headline || 'Your Headline Here',
        description: copy.description || '',
        cta: copy.cta || '',
        brandPrimary: $('#brandPrimary').value,
        brandSecondary: $('#brandSecondary').value,
        fonts: { headline: $('#headlineFont')?.value || 'Arial Black', body: $('#bodyFont')?.value || 'Arial' },
        overlayOpacity: parseInt($('#overlayOpacity')?.value || 55) / 100,
      };
      PreviewEngine.renderPreview(canvas, templateId, w, h, data);
    }
  }

  ['previewTemplate', 'previewSize', 'previewCopy'].forEach((id) => {
    $(`#${id}`)?.addEventListener('change', updatePreview);
  });
  $('#btnRefreshPreview')?.addEventListener('click', updatePreview);

  // ── Generate & Download ─────────────────────────────────────────

  $('#btnGenerate').addEventListener('click', async () => {
    const btn = $('#btnGenerate');
    const progress = $('#genProgress');
    const bar = $('#genProgressBar');
    const text = $('#genProgressText');

    btn.disabled = true;
    progress.style.display = 'block';
    bar.style.width = '10%';
    bar.style.background = '';
    text.textContent = 'Preparing...';

    try {
      collectCopyFromUI();
      const copies = state.copyVariations.filter((c) => c.headline);
      if (copies.length === 0) throw new Error('Add at least one headline in step 3.');

      bar.style.width = '20%';
      text.textContent = 'Uploading assets...';

      const formData = new FormData();
      state.photoFiles.forEach((f) => formData.append('photos', f));
      if (state.logoFile) formData.append('logo', state.logoFile);

      const config = {
        templates: state.selectedTemplates,
        sizes: getSelectedSizes(),
        copyVariations: copies,
        brandPrimary: $('#brandPrimary').value,
        brandSecondary: $('#brandSecondary').value,
        headlineFont: $('#headlineFont')?.value || 'Arial Black, Arial',
        bodyFont: $('#bodyFont')?.value || 'Arial, sans-serif',
        overlayOpacity: parseInt($('#overlayOpacity')?.value || 55) / 100,
        schoolName: $('#schoolName').value || 'School',
        styleAnalysis: state.styleAnalysis || null,
        designInstructions: $('#designInstructions')?.value || '',
      };
      formData.append('config', JSON.stringify(config));

      bar.style.width = '40%';
      text.textContent = state.renderMode === 'falai'
        ? 'Generating AI creatives with FLUX...'
        : state.renderMode === 'templated'
          ? 'Rendering via Templated.io...'
          : 'Rendering creatives...';

      const res = await fetch('/api/render', { method: 'POST', body: formData });
      if (!res.ok) {
        let msg = 'Render failed';
        try { msg = (await res.json()).error || msg; } catch {}
        throw new Error(msg);
      }

      bar.style.width = '80%';
      text.textContent = 'Preparing ZIP...';

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${($('#schoolName').value || 'creatives').replace(/[^a-zA-Z0-9]/g, '_')}_creatives.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      bar.style.width = '100%';
      bar.style.background = 'var(--success)';
      text.textContent = 'Download complete!';

    } catch (err) {
      bar.style.width = '100%';
      bar.style.background = 'var(--error)';
      text.textContent = 'Error: ' + err.message;
    } finally {
      btn.disabled = false;
      setTimeout(() => { bar.style.background = ''; }, 3000);
    }
  });

  // ── Saved Projects ──────────────────────────────────────────────

  $('#btnLoadSaved').addEventListener('click', () => { renderSavedList(); $('#savedModal').style.display = 'flex'; });
  $('#btnCloseSaved').addEventListener('click', () => { $('#savedModal').style.display = 'none'; });
  $('#savedModal').addEventListener('click', (e) => { if (e.target === $('#savedModal')) $('#savedModal').style.display = 'none'; });

  function renderSavedList() {
    const list = $('#savedList');
    const projects = AppStorage.getProjects();
    if (projects.length === 0) { list.innerHTML = '<p class="empty-state">No saved projects yet.</p>'; return; }
    list.innerHTML = '';
    projects.forEach((p) => {
      const item = document.createElement('div');
      item.className = 'saved-item';
      item.innerHTML = `<div><div class="saved-item-name">${p.name}</div><div class="saved-item-date">${new Date(p.date).toLocaleDateString()}</div></div><button class="btn-ghost" style="font-size:0.8rem">Load</button>`;
      item.querySelector('button').addEventListener('click', () => { loadProject(p.data); $('#savedModal').style.display = 'none'; });
      list.appendChild(item);
    });
  }

  function autoSave() {
    const settings = {
      schoolName: $('#schoolName').value, schoolLocation: $('#schoolLocation').value,
      schoolGrades: $('#schoolGrades').value, schoolDeadline: $('#schoolDeadline').value,
      schoolPrograms: $('#schoolPrograms').value, schoolUSPs: $('#schoolUSPs').value,
      schoolContact: $('#schoolContact').value,
      brandPrimary: $('#brandPrimary').value, brandSecondary: $('#brandSecondary').value,
      headlineFont: $('#headlineFont')?.value, bodyFont: $('#bodyFont')?.value,
      overlayOpacity: $('#overlayOpacity')?.value, selectedTemplates: state.selectedTemplates,
    };
    AppStorage.saveSettings(settings);
    if (settings.schoolName) AppStorage.saveProject(settings.schoolName, settings);
  }

  function loadProject(data) {
    if (data.schoolName) $('#schoolName').value = data.schoolName;
    if (data.schoolLocation) $('#schoolLocation').value = data.schoolLocation;
    if (data.schoolGrades) $('#schoolGrades').value = data.schoolGrades;
    if (data.schoolDeadline) $('#schoolDeadline').value = data.schoolDeadline;
    if (data.schoolPrograms) $('#schoolPrograms').value = data.schoolPrograms;
    if (data.schoolUSPs) $('#schoolUSPs').value = data.schoolUSPs;
    if (data.schoolContact) $('#schoolContact').value = data.schoolContact;
    if (data.brandPrimary) { $('#brandPrimary').value = data.brandPrimary; $('#brandPrimaryHex').value = data.brandPrimary; }
    if (data.brandSecondary) { $('#brandSecondary').value = data.brandSecondary; $('#brandSecondaryHex').value = data.brandSecondary; }
    if (data.headlineFont && $('#headlineFont')) $('#headlineFont').value = data.headlineFont;
    if (data.bodyFont && $('#bodyFont')) $('#bodyFont').value = data.bodyFont;
    if (data.overlayOpacity && $('#overlayOpacity')) { $('#overlayOpacity').value = data.overlayOpacity; $('#overlayOpacityVal').textContent = data.overlayOpacity + '%'; }
    if (data.selectedTemplates) state.selectedTemplates = data.selectedTemplates;
    goToStep(1);
  }

  // Init
  const saved = AppStorage.getSettings();
  if (saved.schoolName) loadProject(saved);
})();

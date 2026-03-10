/* ══════════════════════════════════════════════════════════════════
   RAW Creative Engine — Main Application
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
    selectedTemplates: ['overlay', 'split'],
    copyVariations: [{ primaryText: '', headline: '', description: '', cta: '' }],
  };

  // ── DOM refs ────────────────────────────────────────────────────

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  // ── Wizard Navigation ───────────────────────────────────────────

  function goToStep(step) {
    if (step < 1 || step > state.totalSteps) return;

    // Hide current
    $(`.wizard-step.active`)?.classList.remove('active');
    // Show target
    $(`#step${step}`).classList.add('active');

    // Update progress
    $$('.progress-step').forEach((el) => {
      const s = parseInt(el.dataset.step);
      el.classList.remove('active', 'completed');
      if (s === step) el.classList.add('active');
      else if (s < step) el.classList.add('completed');
    });

    state.currentStep = step;

    // Navigation buttons
    $('#btnPrev').style.visibility = step === 1 ? 'hidden' : 'visible';
    if (step === state.totalSteps) {
      $('#btnNext').style.display = 'none';
    } else {
      $('#btnNext').style.display = '';
    }

    // Step-specific init
    if (step === 4) initDesignStep();
    if (step === 5) initGenerateStep();

    // Auto-save
    autoSave();
  }

  // Progress step clicks
  $$('.progress-step').forEach((el) => {
    el.addEventListener('click', () => {
      const target = parseInt(el.dataset.step);
      if (target <= state.currentStep + 1) goToStep(target);
    });
  });

  $('#btnNext').addEventListener('click', () => goToStep(state.currentStep + 1));
  $('#btnPrev').addEventListener('click', () => goToStep(state.currentStep - 1));

  // ── Step 1: School Info ─────────────────────────────────────────

  // Color sync
  function syncColor(colorId, hexId) {
    const colorInput = $(`#${colorId}`);
    const hexInput = $(`#${hexId}`);
    colorInput.addEventListener('input', () => { hexInput.value = colorInput.value; });
    hexInput.addEventListener('input', () => {
      const v = hexInput.value;
      if (/^#[0-9a-fA-F]{6}$/.test(v)) colorInput.value = v;
    });
  }
  syncColor('brandPrimary', 'brandPrimaryHex');
  syncColor('brandSecondary', 'brandSecondaryHex');

  // Logo upload
  const logoUpload = $('#logoUpload');
  const logoFile = $('#logoFile');
  const logoPreview = $('#logoPreview');
  const logoPlaceholder = $('#logoPlaceholder');

  logoUpload.addEventListener('click', () => logoFile.click());
  logoFile.addEventListener('change', async () => {
    if (logoFile.files[0]) {
      state.logoFile = logoFile.files[0];
      const url = URL.createObjectURL(state.logoFile);
      logoPreview.src = url;
      logoPreview.style.display = 'block';
      logoPlaceholder.style.display = 'none';
      await PreviewEngine.setLogo(state.logoFile);
    }
  });

  // ── Step 2: Assets ──────────────────────────────────────────────

  function setupMultiUpload(zoneId, fileId, previewsId, placeholderId, stateKey, maxFiles = 5) {
    const zone = $(`#${zoneId}`);
    const fileInput = $(`#${fileId}`);
    const previews = $(`#${previewsId}`);
    const placeholder = $(`#${placeholderId}`);

    zone.addEventListener('click', (e) => {
      if (e.target.closest('.upload-thumb-remove')) return;
      fileInput.click();
    });

    // Drag & drop
    zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.style.borderColor = '#2563eb'; });
    zone.addEventListener('dragleave', () => { zone.style.borderColor = ''; });
    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.style.borderColor = '';
      handleFiles(e.dataTransfer.files);
    });

    fileInput.addEventListener('change', () => handleFiles(fileInput.files));

    function handleFiles(files) {
      for (const file of files) {
        if (state[stateKey].length >= maxFiles) break;
        if (!file.type.startsWith('image/')) continue;
        state[stateKey].push(file);
      }
      renderPreviews();
      if (stateKey === 'photoFiles') PreviewEngine.setPhotos(state.photoFiles);
      if (stateKey === 'refFiles') {
        $('#btnAnalyzeStyle').disabled = state.refFiles.length === 0;
      }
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
        btn.textContent = '×';
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          state[stateKey].splice(i, 1);
          renderPreviews();
          if (stateKey === 'photoFiles') PreviewEngine.setPhotos(state.photoFiles);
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

  // Analyze style button
  $('#btnAnalyzeStyle').addEventListener('click', async () => {
    const btn = $('#btnAnalyzeStyle');
    btn.disabled = true;
    btn.innerHTML = '<div class="spinner" style="width:16px;height:16px;border-width:2px;display:inline-block;vertical-align:middle;margin-right:6px"></div> Analyzing...';

    try {
      const formData = new FormData();
      state.refFiles.forEach((f) => formData.append('references', f));

      const res = await fetch('/api/analyze-style', { method: 'POST', body: formData });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Analysis failed');
      }

      state.styleAnalysis = await res.json();
      showStyleAnalysis(state.styleAnalysis);
    } catch (err) {
      alert('Style analysis failed: ' + err.message);
    } finally {
      btn.disabled = state.refFiles.length === 0;
      btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg> Analyze Reference Style with AI`;
    }
  });

  function showStyleAnalysis(analysis) {
    const container = $('#styleAnalysisResult');
    const content = $('#styleAnalysisContent');
    container.style.display = 'block';

    let html = '';
    if (analysis.colorPalette?.length) {
      html += '<div class="analysis-colors">';
      analysis.colorPalette.forEach((c) => {
        html += `<div class="analysis-swatch" style="background:${c}" title="${c}"></div>`;
      });
      html += '</div>';
    }

    const fields = [
      ['Layout', analysis.layoutStyle],
      ['Typography', analysis.typographyFeel],
      ['Mood', analysis.mood],
      ['Photo Treatment', analysis.photoTreatment],
      ['Text Placement', analysis.textPlacement],
      ['Suggestions', analysis.suggestions],
    ];
    fields.forEach(([label, val]) => {
      if (val) html += `<div class="analysis-field"><strong>${label}:</strong> ${val}</div>`;
    });

    content.innerHTML = html;
  }

  // ── Step 3: Ad Copy ─────────────────────────────────────────────

  // Toggle modes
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

  // Add copy variation
  $('#btnAddCopy').addEventListener('click', () => {
    const idx = state.copyVariations.length;
    state.copyVariations.push({ primaryText: '', headline: '', description: '', cta: '' });
    addCopyVariationUI(idx);
  });

  function addCopyVariationUI(idx) {
    const container = $('#copyVariations');
    const div = document.createElement('div');
    div.className = 'copy-variation';
    div.dataset.index = idx;
    div.innerHTML = `
      <div class="copy-var-header">
        <span class="copy-var-label">Variation ${idx + 1}</span>
        <button class="btn-icon btn-remove-copy" title="Remove">×</button>
      </div>
      <div class="form-grid">
        <div class="form-group full-width">
          <label>Primary Text <small>(above the ad in Meta)</small></label>
          <textarea class="copy-primaryText" rows="2" placeholder="Compelling hook text..."></textarea>
        </div>
        <div class="form-group full-width">
          <label>Headline <small>(on the ad image)</small></label>
          <input type="text" class="copy-headline" placeholder="Short punchy headline">
        </div>
        <div class="form-group">
          <label>Description</label>
          <input type="text" class="copy-description" placeholder="Brief supporting text">
        </div>
        <div class="form-group">
          <label>CTA Button Text</label>
          <input type="text" class="copy-cta" placeholder="e.g., Enroll Now">
        </div>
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
      const varEl = container.children[i];
      varEl.querySelector('.copy-primaryText').value = copy.primaryText || '';
      varEl.querySelector('.copy-headline').value = copy.headline || '';
      varEl.querySelector('.copy-description').value = copy.description || '';
      varEl.querySelector('.copy-cta').value = copy.cta || '';
      // Hide remove button on first
      if (i === 0 && state.copyVariations.length === 1) {
        varEl.querySelector('.btn-remove-copy').style.display = 'none';
      }
    });
  }

  // Generate copy with Claude
  $('#btnGenerateCopy').addEventListener('click', async () => {
    const btn = $('#btnGenerateCopy');
    btn.disabled = true;
    btn.innerHTML = '<div class="spinner" style="width:16px;height:16px;border-width:2px;display:inline-block;vertical-align:middle;margin-right:6px"></div> Generating...';

    try {
      const schoolData = {
        name: $('#schoolName').value,
        location: $('#schoolLocation').value,
        grades: $('#schoolGrades').value,
        deadline: $('#schoolDeadline').value,
        programs: $('#schoolPrograms').value,
        usps: $('#schoolUSPs').value,
        contact: $('#schoolContact').value,
      };

      const res = await fetch('/api/generate-copy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schoolData,
          instructions: $('#copyInstructions').value,
          count: parseInt($('#copyCount').value),
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Generation failed');
      }

      const copies = await res.json();
      state.copyVariations = copies;

      // Switch to provide mode and populate
      $('#toggleProvide').click();
      rebuildCopyUI();

      const result = $('#generatedCopyResult');
      result.style.display = 'block';
      result.innerHTML = `<p style="color:var(--success);font-size:0.85rem;margin-top:0.5rem">Generated ${copies.length} copy variations. Switched to "I'll provide copy" mode so you can review and edit.</p>`;
    } catch (err) {
      alert('Copy generation failed: ' + err.message);
    } finally {
      btn.disabled = false;
      btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg> Generate Copy with Claude`;
    }
  });

  // ── Step 4: Design Direction ────────────────────────────────────

  function initDesignStep() {
    const grid = $('#templateGrid');
    if (grid.children.length > 0) return; // already initialized

    const templates = TemplateEngine.getTemplateList();
    templates.forEach((t) => {
      const card = document.createElement('div');
      card.className = 'template-card' + (state.selectedTemplates.includes(t.id) ? ' selected' : '');
      card.dataset.id = t.id;

      const thumbDiv = document.createElement('div');
      thumbDiv.className = 'template-thumb';
      const canvas = document.createElement('canvas');
      thumbDiv.appendChild(canvas);

      const name = document.createElement('div');
      name.className = 'template-name';
      name.textContent = t.name;

      card.appendChild(thumbDiv);
      card.appendChild(name);

      card.addEventListener('click', () => {
        card.classList.toggle('selected');
        if (card.classList.contains('selected')) {
          if (!state.selectedTemplates.includes(t.id)) state.selectedTemplates.push(t.id);
        } else {
          state.selectedTemplates = state.selectedTemplates.filter((x) => x !== t.id);
        }
      });

      grid.appendChild(card);

      // Render thumbnail
      const thumbData = {
        headline: $('#schoolName').value || 'School Name',
        description: 'Now Enrolling',
        cta: 'Learn More',
        brandPrimary: $('#brandPrimary').value,
        brandSecondary: $('#brandSecondary').value,
        fonts: { headline: $('#headlineFont').value, body: $('#bodyFont').value },
        overlayOpacity: parseInt($('#overlayOpacity').value) / 100,
      };
      PreviewEngine.renderThumbnail(canvas, t.id, thumbData);
    });

    // Custom size toggle
    $('input[name="adSize"][value="custom"]').addEventListener('change', function () {
      $('#customSizeInputs').style.display = this.checked ? 'flex' : 'none';
    });

    // Overlay opacity
    $('#overlayOpacity').addEventListener('input', function () {
      $('#overlayOpacityVal').textContent = this.value + '%';
    });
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
        const w = parseInt($('#customW').value) || 1080;
        const h = parseInt($('#customH').value) || 1080;
        sizes.push({ w, h, label: `custom_${w}x${h}` });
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

    // Populate preview selects
    const templateSel = $('#previewTemplate');
    templateSel.innerHTML = '';
    state.selectedTemplates.forEach((id) => {
      const t = TemplateEngine.templates[id];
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
      opt.textContent = `${s.w}×${s.h} ${s.label}`;
      sizeSel.appendChild(opt);
    });

    const copySel = $('#previewCopy');
    copySel.innerHTML = '';
    state.copyVariations.forEach((c, i) => {
      const opt = document.createElement('option');
      opt.value = i;
      opt.textContent = `Variation ${i + 1}: ${(c.headline || 'No headline').substring(0, 30)}`;
      copySel.appendChild(opt);
    });

    // Summary
    const copies = state.copyVariations.filter((c) => c.headline);
    const sizes = getSelectedSizes();
    const total = state.selectedTemplates.length * sizes.length * Math.max(copies.length, 1);

    $('#genSummaryContent').innerHTML = `
      <div class="gen-stat"><strong>${state.selectedTemplates.length}</strong> template(s) selected</div>
      <div class="gen-stat"><strong>${sizes.length}</strong> size(s): ${sizes.map((s) => `${s.w}×${s.h}`).join(', ')}</div>
      <div class="gen-stat"><strong>${copies.length || 1}</strong> copy variation(s)</div>
      <div class="gen-stat" style="margin-top:0.5rem;font-size:1rem"><strong>${total} total creatives</strong> will be generated</div>
    `;

    // Initial preview render
    updatePreview();
  }

  function updatePreview() {
    const canvas = $('#previewCanvas');
    const templateId = $('#previewTemplate')?.value || state.selectedTemplates[0] || 'overlay';
    const sizeVal = $('#previewSize')?.value || '1080x1080';
    const [w, h] = sizeVal.split('x').map(Number);
    const copyIdx = parseInt($('#previewCopy')?.value) || 0;
    const copy = state.copyVariations[copyIdx] || state.copyVariations[0] || {};

    const data = {
      headline: copy.headline || 'Your Headline Here',
      description: copy.description || '',
      cta: copy.cta || '',
      brandPrimary: $('#brandPrimary').value,
      brandSecondary: $('#brandSecondary').value,
      fonts: {
        headline: $('#headlineFont')?.value || 'Arial Black, Arial',
        body: $('#bodyFont')?.value || 'Arial, sans-serif',
      },
      overlayOpacity: parseInt($('#overlayOpacity')?.value || 55) / 100,
    };

    PreviewEngine.renderPreview(canvas, templateId, w, h, data);
  }

  // Preview control listeners
  ['previewTemplate', 'previewSize', 'previewCopy'].forEach((id) => {
    $(`#${id}`)?.addEventListener('change', updatePreview);
  });
  $('#btnRefreshPreview')?.addEventListener('click', updatePreview);

  // ── Generate & Download ─────────────────────────────────────────

  $('#btnGenerate').addEventListener('click', async () => {
    const btn = $('#btnGenerate');
    const progress = $('#genProgress');
    const progressBar = $('#genProgressBar');
    const progressText = $('#genProgressText');

    btn.disabled = true;
    progress.style.display = 'block';
    progressBar.style.width = '10%';
    progressText.textContent = 'Preparing creative generation...';

    try {
      collectCopyFromUI();
      const copies = state.copyVariations.filter((c) => c.headline);
      if (copies.length === 0) {
        throw new Error('No copy variations with headlines. Please add at least one headline in step 3.');
      }

      progressBar.style.width = '20%';
      progressText.textContent = 'Uploading assets and generating...';

      const formData = new FormData();

      // Photos
      state.photoFiles.forEach((f) => formData.append('photos', f));

      // Logo
      if (state.logoFile) formData.append('logo', state.logoFile);

      // Config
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
      };

      formData.append('config', JSON.stringify(config));

      progressBar.style.width = '40%';
      progressText.textContent = 'Rendering creatives on server...';

      const res = await fetch('/api/render', { method: 'POST', body: formData });

      if (!res.ok) {
        let errMsg = 'Render failed';
        try { const err = await res.json(); errMsg = err.error || errMsg; } catch {}
        throw new Error(errMsg);
      }

      progressBar.style.width = '80%';
      progressText.textContent = 'Preparing ZIP download...';

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${($('#schoolName').value || 'creatives').replace(/[^a-zA-Z0-9]/g, '_')}_creatives.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      progressBar.style.width = '100%';
      progressText.textContent = 'Download complete! Check your downloads folder.';
      progressBar.style.background = 'var(--success)';

    } catch (err) {
      progressBar.style.width = '100%';
      progressBar.style.background = 'var(--error)';
      progressText.textContent = 'Error: ' + err.message;
    } finally {
      btn.disabled = false;
      setTimeout(() => {
        progressBar.style.background = '';
      }, 3000);
    }
  });

  // ── Saved Projects Modal ────────────────────────────────────────

  $('#btnLoadSaved').addEventListener('click', () => {
    renderSavedList();
    $('#savedModal').style.display = 'flex';
  });
  $('#btnCloseSaved').addEventListener('click', () => {
    $('#savedModal').style.display = 'none';
  });
  $('#savedModal').addEventListener('click', (e) => {
    if (e.target === $('#savedModal')) $('#savedModal').style.display = 'none';
  });

  function renderSavedList() {
    const list = $('#savedList');
    const projects = AppStorage.getProjects();

    if (projects.length === 0) {
      list.innerHTML = '<p class="empty-state">No saved projects yet. Your settings will be saved automatically.</p>';
      return;
    }

    list.innerHTML = '';
    projects.forEach((p) => {
      const item = document.createElement('div');
      item.className = 'saved-item';
      item.innerHTML = `
        <div>
          <div class="saved-item-name">${p.name}</div>
          <div class="saved-item-date">${new Date(p.date).toLocaleDateString()}</div>
        </div>
        <button class="btn-ghost" style="font-size:0.8rem">Load</button>
      `;
      item.querySelector('button').addEventListener('click', () => {
        loadProject(p.data);
        $('#savedModal').style.display = 'none';
      });
      list.appendChild(item);
    });
  }

  function autoSave() {
    const settings = {
      schoolName: $('#schoolName').value,
      schoolLocation: $('#schoolLocation').value,
      schoolGrades: $('#schoolGrades').value,
      schoolDeadline: $('#schoolDeadline').value,
      schoolPrograms: $('#schoolPrograms').value,
      schoolUSPs: $('#schoolUSPs').value,
      schoolContact: $('#schoolContact').value,
      brandPrimary: $('#brandPrimary').value,
      brandSecondary: $('#brandSecondary').value,
      headlineFont: $('#headlineFont')?.value,
      bodyFont: $('#bodyFont')?.value,
      overlayOpacity: $('#overlayOpacity')?.value,
      selectedTemplates: state.selectedTemplates,
    };
    AppStorage.saveSettings(settings);

    // Save as project if school name exists
    if (settings.schoolName) {
      AppStorage.saveProject(settings.schoolName, settings);
    }
  }

  function loadProject(data) {
    if (data.schoolName) $('#schoolName').value = data.schoolName;
    if (data.schoolLocation) $('#schoolLocation').value = data.schoolLocation;
    if (data.schoolGrades) $('#schoolGrades').value = data.schoolGrades;
    if (data.schoolDeadline) $('#schoolDeadline').value = data.schoolDeadline;
    if (data.schoolPrograms) $('#schoolPrograms').value = data.schoolPrograms;
    if (data.schoolUSPs) $('#schoolUSPs').value = data.schoolUSPs;
    if (data.schoolContact) $('#schoolContact').value = data.schoolContact;
    if (data.brandPrimary) {
      $('#brandPrimary').value = data.brandPrimary;
      $('#brandPrimaryHex').value = data.brandPrimary;
    }
    if (data.brandSecondary) {
      $('#brandSecondary').value = data.brandSecondary;
      $('#brandSecondaryHex').value = data.brandSecondary;
    }
    if (data.headlineFont) $('#headlineFont').value = data.headlineFont;
    if (data.bodyFont) $('#bodyFont').value = data.bodyFont;
    if (data.overlayOpacity) {
      $('#overlayOpacity').value = data.overlayOpacity;
      $('#overlayOpacityVal').textContent = data.overlayOpacity + '%';
    }
    if (data.selectedTemplates) state.selectedTemplates = data.selectedTemplates;
    goToStep(1);
  }

  // ── Init: Load saved settings ───────────────────────────────────

  const saved = AppStorage.getSettings();
  if (saved.schoolName) loadProject(saved);

})();

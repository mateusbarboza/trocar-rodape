// ===== DEFAULT ADJUSTMENTS PER IMAGE =====
function defaultAdjustments() {
    return {
        footerPercent: 15,
        footerWidthPercent: 100,
        footerZoom: 100,
        footerOffsetY: 0,
        imageZoom: 100,
        imageOffsetY: 0,
    };
}

// ===== STATE =====
const state = {
    footerFile: null,
    footerDataURL: null,
    footerImg: null,
    savedModels: [],        // { id, name, dataURL }[]
    selectedSize: null,
    imageFiles: [],
    loadedImages: [],
    imageAdjustments: [],   // per-image adjustments
    results: [],
    _previewIdx: 0,
};

// ===== DOM REFS =====
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const sections = { 1: $('#step-1'), 2: $('#step-2'), 3: $('#step-3'), 4: $('#step-4') };
const indicators = {
    1: $('#step-indicator-1'), 2: $('#step-indicator-2'),
    3: $('#step-indicator-3'), 4: $('#step-indicator-4')
};

// ===== NAVIGATION =====
let currentStep = 1;

function goToStep(n) {
    sections[currentStep].classList.remove('active');
    sections[n].classList.add('active');
    for (let i = 1; i <= 4; i++) {
        indicators[i].classList.remove('active', 'done');
        if (i < n) indicators[i].classList.add('done');
        if (i === n) indicators[i].classList.add('active');
    }
    currentStep = n;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (n === 3) { loadSlidersFromCurrentImage(); updateLivePreview(); }
}

// ===== STEP 1: Footer Upload =====
const footerUploadArea = $('#footer-upload-area');
const footerInput = $('#footer-input');
const footerPreviewContainer = $('#footer-preview-container');
const footerPreview = $('#footer-preview');
const footerInfo = $('#footer-info');
const btnToStep2 = $('#btn-to-step2');
const removeFooterBtn = $('#remove-footer');
const saveFooterBtn = $('#save-footer-model');
const savedModelNotice = $('#saved-model-notice');
const savedModelsSection = $('#saved-models-section');
const savedModelsGrid = $('#saved-models-grid');

function setupDragDrop(area, inputEl, onFilesCallback) {
    area.addEventListener('click', () => inputEl.click());
    area.addEventListener('dragover', (e) => { e.preventDefault(); area.classList.add('dragover'); });
    area.addEventListener('dragleave', () => area.classList.remove('dragover'));
    area.addEventListener('drop', (e) => {
        e.preventDefault();
        area.classList.remove('dragover');
        onFilesCallback(e.dataTransfer.files);
    });
    inputEl.addEventListener('change', () => {
        if (inputEl.files.length) onFilesCallback(inputEl.files);
    });
}

function applyFooterDataURL(dataURL, fileName, fileSize, isFromGallery = false) {
    state.footerDataURL = dataURL;
    footerPreview.src = dataURL;
    footerPreviewContainer.classList.remove('hidden');
    footerUploadArea.style.display = 'none';

    const img = new Image();
    img.onload = () => {
        state.footerImg = img;
        const sizeText = fileSize ? ` — ${(fileSize / 1024).toFixed(1)} KB` : '';
        footerInfo.textContent = `${fileName || 'Modelo selecionado'} — ${img.naturalWidth} × ${img.naturalHeight} px${sizeText}`;
    };
    img.src = dataURL;
    btnToStep2.disabled = false;

    // Check if it's an exact match with any saved model
    const isSaved = state.savedModels.some(m => m.dataURL === dataURL);
    if (isSaved) {
        savedModelNotice.classList.remove('hidden');
    } else {
        savedModelNotice.classList.add('hidden');
    }

    renderSavedModels(); // To update active state
}

function handleFooterFiles(files) {
    const file = files[0];
    if (!file || !file.type.startsWith('image/')) return;
    state.footerFile = file;
    const reader = new FileReader();
    reader.onload = (e) => applyFooterDataURL(e.target.result, file.name, file.size);
    reader.readAsDataURL(file);
}

setupDragDrop(footerUploadArea, footerInput, handleFooterFiles);

removeFooterBtn.addEventListener('click', () => {
    state.footerFile = null;
    state.footerDataURL = null;
    state.footerImg = null;
    footerPreviewContainer.classList.add('hidden');
    footerUploadArea.style.display = '';
    footerInput.value = '';
    btnToStep2.disabled = true;
    savedModelNotice.classList.add('hidden');
    renderSavedModels(); // Clear active state
});

// Manage Gallery
function renderSavedModels() {
    if (state.savedModels.length === 0) {
        savedModelsSection.classList.add('hidden');
        return;
    }
    savedModelsSection.classList.remove('hidden');
    savedModelsGrid.innerHTML = '';
    
    state.savedModels.forEach(model => {
        const card = document.createElement('div');
        card.className = 'saved-model-card';
        if (state.footerDataURL === model.dataURL) card.classList.add('active');
        
        const img = document.createElement('img');
        img.src = model.dataURL;
        
        const nameEl = document.createElement('div');
        nameEl.className = 'saved-model-name';
        nameEl.textContent = model.name;
        
        const delBtn = document.createElement('button');
        delBtn.className = 'delete-model-btn';
        delBtn.textContent = '✕';
        delBtn.title = 'Apagar modelo';
        delBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            state.savedModels = state.savedModels.filter(m => m.id !== model.id);
            localStorage.setItem('footerModels', JSON.stringify(state.savedModels));
            if (state.footerDataURL === model.dataURL) {
                removeFooterBtn.click(); // Clear if it was active
            } else {
                renderSavedModels();
            }
        });
        
        card.addEventListener('click', () => {
            applyFooterDataURL(model.dataURL, model.name, null, true);
        });
        
        card.appendChild(img);
        card.appendChild(delBtn);
        card.appendChild(nameEl);
        savedModelsGrid.appendChild(card);
    });
}

// Save footer model to localStorage array
saveFooterBtn.addEventListener('click', () => {
    if (!state.footerDataURL) return;
    
    // Check if already saved
    if (state.savedModels.some(m => m.dataURL === state.footerDataURL)) return;

    try {
        const defaultName = state.footerFile ? state.footerFile.name.replace(/\.[^.]+$/, '') : `Modelo ${state.savedModels.length + 1}`;
        const name = prompt('Digite um nome para este modelo de rodapé:', defaultName);
        if (!name) return; // User cancelled
        
        const newModel = {
            id: Date.now().toString(),
            name: name,
            dataURL: state.footerDataURL
        };
        
        state.savedModels.push(newModel);
        localStorage.setItem('footerModels', JSON.stringify(state.savedModels));
        
        savedModelNotice.classList.remove('hidden');
        saveFooterBtn.textContent = '✓ Salvo!';
        renderSavedModels();
        
        setTimeout(() => {
            saveFooterBtn.innerHTML = `
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px;">
                    <path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z"/>
                    <polyline points="17,21 17,13 7,13 7,21"/>
                    <polyline points="7,3 7,8 15,8"/>
                </svg>
                Salvar Modelo`;
        }, 2000);
    } catch (e) {
        alert('Erro ao salvar: o armazenamento local do navegador pode estar cheio (limite de ~5MB). Tente apagar outros modelos ou usar imagens menores.');
    }
});

// Load saved footers on page load
(function loadSavedFooters() {
    try {
        // Migrate legacy single model if exists
        const legacy = localStorage.getItem('footerModelDataURL');
        if (legacy) {
            state.savedModels.push({ id: 'legacy', name: 'Modelo Padrão', dataURL: legacy });
            localStorage.removeItem('footerModelDataURL');
            localStorage.setItem('footerModels', JSON.stringify(state.savedModels));
        } else {
            const saved = localStorage.getItem('footerModels');
            if (saved) {
                state.savedModels = JSON.parse(saved);
            }
        }
        
        if (state.savedModels.length > 0) {
            renderSavedModels();
            // Automatically select the last used or first model
            const m = state.savedModels[state.savedModels.length - 1];
            applyFooterDataURL(m.dataURL, m.name, null, true);
        }
    } catch (e) {
        console.error("Failed to load saved models", e);
    }
})();

btnToStep2.addEventListener('click', () => goToStep(2));

// ===== STEP 2: Size Selection =====
const sizeCards = $$('.size-card');
const customInputs = $('#custom-size-inputs');
const customWidthInput = $('#custom-width');
const customHeightInput = $('#custom-height');
const footerHeightSlider = $('#footer-height-slider');
const footerHeightValue = $('#footer-height-value');
const btnToStep3 = $('#btn-to-step3');
const btnBackToStep1 = $('#btn-back-to-step1');

sizeCards.forEach(card => {
    card.addEventListener('click', () => {
        sizeCards.forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        if (card.id === 'size-option-custom') {
            customInputs.classList.remove('hidden');
            updateCustomSize();
        } else {
            customInputs.classList.add('hidden');
            state.selectedSize = { width: parseInt(card.dataset.width), height: parseInt(card.dataset.height) };
            btnToStep3.disabled = false;
        }
    });
});

function updateCustomSize() {
    const w = parseInt(customWidthInput.value);
    const h = parseInt(customHeightInput.value);
    if (w >= 100 && h >= 100) {
        state.selectedSize = { width: w, height: h };
        btnToStep3.disabled = false;
    } else {
        state.selectedSize = null;
        btnToStep3.disabled = true;
    }
}
customWidthInput.addEventListener('input', updateCustomSize);
customHeightInput.addEventListener('input', updateCustomSize);

footerHeightSlider.addEventListener('input', () => {
    const val = parseInt(footerHeightSlider.value);
    footerHeightValue.textContent = val + '%';
    // Update all images' default footerPercent if they haven't been individually changed
});

btnBackToStep1.addEventListener('click', () => goToStep(1));
btnToStep3.addEventListener('click', () => goToStep(3));

// ===== STEP 3: Image Upload + Live Preview =====
const imagesUploadArea = $('#images-upload-area');
const imagesInput = $('#images-input');
const imagesQueue = $('#images-queue');
const queueGrid = $('#queue-grid');
const queueCount = $('#queue-count');
const clearQueueBtn = $('#clear-queue');
const btnProcess = $('#btn-process');
const btnBackToStep2 = $('#btn-back-to-step2');
const livePreviewPanel = $('#live-preview-panel');
const previewCanvas = $('#preview-canvas');
const previewCtx = previewCanvas.getContext('2d');
const previewImageIndicator = $('#preview-image-indicator');

// Slider refs
const previewFooterSlider = $('#preview-footer-slider');
const previewFooterValue = $('#preview-footer-value');
const previewWidthSlider = $('#preview-width-slider');
const previewWidthValue = $('#preview-width-value');
const footerZoomSlider = $('#footer-zoom-slider');
const footerZoomValue = $('#footer-zoom-value');
const footerOffsetSlider = $('#footer-offset-slider');
const footerOffsetValue = $('#footer-offset-value');
const previewZoomSlider = $('#preview-zoom-slider');
const previewZoomValue = $('#preview-zoom-value');
const previewOffsetSlider = $('#preview-offset-slider');
const previewOffsetValue = $('#preview-offset-value');

// ===== PER-IMAGE ADJUSTMENTS =====
function getCurrentAdj() {
    const idx = Math.min(state._previewIdx, state.imageAdjustments.length - 1);
    return state.imageAdjustments[idx] || defaultAdjustments();
}

function setCurrentAdj(key, value) {
    const idx = Math.min(state._previewIdx, state.imageAdjustments.length - 1);
    if (state.imageAdjustments[idx]) {
        state.imageAdjustments[idx][key] = value;
    }
}

function loadSlidersFromCurrentImage() {
    const adj = getCurrentAdj();
    previewFooterSlider.value = adj.footerPercent;
    previewFooterValue.textContent = adj.footerPercent + '%';
    previewWidthSlider.value = adj.footerWidthPercent;
    previewWidthValue.textContent = adj.footerWidthPercent + '%';
    footerZoomSlider.value = adj.footerZoom;
    footerZoomValue.textContent = adj.footerZoom + '%';
    footerOffsetSlider.value = adj.footerOffsetY;
    footerOffsetValue.textContent = adj.footerOffsetY;
    previewZoomSlider.value = adj.imageZoom;
    previewZoomValue.textContent = adj.imageZoom + '%';
    previewOffsetSlider.value = adj.imageOffsetY;
    previewOffsetValue.textContent = adj.imageOffsetY;
    // Update indicator
    updateImageIndicator();
}

function updateImageIndicator() {
    const idx = Math.min(state._previewIdx, state.imageFiles.length - 1);
    previewImageIndicator.textContent = `Imagem ${idx + 1}/${state.imageFiles.length}`;
}

// Slider event handlers — save per image
previewFooterSlider.addEventListener('input', () => {
    const v = parseInt(previewFooterSlider.value);
    previewFooterValue.textContent = v + '%';
    setCurrentAdj('footerPercent', v);
    footerHeightSlider.value = v;
    footerHeightValue.textContent = v + '%';
    updateLivePreview();
});
previewWidthSlider.addEventListener('input', () => {
    const v = parseInt(previewWidthSlider.value);
    previewWidthValue.textContent = v + '%';
    setCurrentAdj('footerWidthPercent', v);
    updateLivePreview();
});
footerZoomSlider.addEventListener('input', () => {
    const v = parseInt(footerZoomSlider.value);
    footerZoomValue.textContent = v + '%';
    setCurrentAdj('footerZoom', v);
    updateLivePreview();
});
footerOffsetSlider.addEventListener('input', () => {
    const v = parseInt(footerOffsetSlider.value);
    footerOffsetValue.textContent = v;
    setCurrentAdj('footerOffsetY', v);
    updateLivePreview();
});
previewZoomSlider.addEventListener('input', () => {
    const v = parseInt(previewZoomSlider.value);
    previewZoomValue.textContent = v + '%';
    setCurrentAdj('imageZoom', v);
    updateLivePreview();
});
previewOffsetSlider.addEventListener('input', () => {
    const v = parseInt(previewOffsetSlider.value);
    previewOffsetValue.textContent = v;
    setCurrentAdj('imageOffsetY', v);
    updateLivePreview();
});

// Sync step 2 slider
footerHeightSlider.addEventListener('input', () => {
    const v = parseInt(footerHeightSlider.value);
    footerHeightValue.textContent = v + '%';
    previewFooterSlider.value = v;
    previewFooterValue.textContent = v + '%';
    setCurrentAdj('footerPercent', v);
});

// ===== IMAGE FILES =====
async function handleImageFiles(files) {
    for (const file of files) {
        if (!file.type.startsWith('image/')) continue;
        state.imageFiles.push(file);
        const img = await loadImage(URL.createObjectURL(file));
        state.loadedImages.push(img);
        state.imageAdjustments.push(defaultAdjustments());
    }
    renderQueue();
    loadSlidersFromCurrentImage();
    updateLivePreview();
}

function renderQueue() {
    queueGrid.innerHTML = '';
    queueCount.textContent = state.imageFiles.length;

    if (state.imageFiles.length === 0) {
        imagesQueue.classList.add('hidden');
        livePreviewPanel.classList.add('hidden');
        btnProcess.disabled = true;
        return;
    }

    imagesQueue.classList.remove('hidden');
    btnProcess.disabled = false;

    state.imageFiles.forEach((file, idx) => {
        const div = document.createElement('div');
        div.className = 'queue-item';
        if (idx === state._previewIdx) div.classList.add('queue-item-active');

        const img = document.createElement('img');
        img.src = URL.createObjectURL(file);
        img.alt = file.name;

        const removeBtn = document.createElement('button');
        removeBtn.className = 'remove-item';
        removeBtn.textContent = '✕';
        removeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            state.imageFiles.splice(idx, 1);
            state.loadedImages.splice(idx, 1);
            state.imageAdjustments.splice(idx, 1);
            if (state._previewIdx >= state.imageFiles.length) {
                state._previewIdx = Math.max(0, state.imageFiles.length - 1);
            }
            renderQueue();
            loadSlidersFromCurrentImage();
            updateLivePreview();
        });

        div.addEventListener('click', () => {
            state._previewIdx = idx;
            document.querySelectorAll('.queue-item').forEach(q => q.classList.remove('queue-item-active'));
            div.classList.add('queue-item-active');
            loadSlidersFromCurrentImage();
            updateLivePreview();
        });

        const nameEl = document.createElement('div');
        nameEl.className = 'queue-item-name';
        nameEl.textContent = file.name;

        div.appendChild(img);
        div.appendChild(removeBtn);
        div.appendChild(nameEl);
        queueGrid.appendChild(div);
    });
}

setupDragDrop(imagesUploadArea, imagesInput, handleImageFiles);
clearQueueBtn.addEventListener('click', () => {
    state.imageFiles = [];
    state.loadedImages = [];
    state.imageAdjustments = [];
    state._previewIdx = 0;
    imagesInput.value = '';
    renderQueue();
    updateLivePreview();
});
btnBackToStep2.addEventListener('click', () => goToStep(2));

// ===== SHARED DRAWING FUNCTION =====
function drawComposite(targetCanvas, targetCtx, srcImg, footerImg, opts) {
    const { outW, outH, footerPercent, footerWidthPercent, footerZoom, footerOffsetY, imageZoom, imageOffsetY, showGuides } = opts;

    const footerH = Math.round(outH * (footerPercent / 100));
    const contentH = outH - footerH;
    const footerDrawW = Math.round(outW * (footerWidthPercent / 100));
    const footerX = Math.round((outW - footerDrawW) / 2);

    targetCanvas.width = outW;
    targetCanvas.height = outH;

    targetCtx.fillStyle = '#FFFFFF';
    targetCtx.fillRect(0, 0, outW, outH);

    function drawImageCover(ctx, img, targetX, targetY, targetW, targetH, zoomPct, offsetPctY) {
        // Base scale for "object-fit: cover"
        const scaleX = targetW / img.naturalWidth;
        const scaleY = targetH / img.naturalHeight;
        const baseScale = Math.max(scaleX, scaleY);
        
        // Apply user zoom
        const finalScale = baseScale * (zoomPct / 100);
        const drawW = img.naturalWidth * finalScale;
        const drawH = img.naturalHeight * finalScale;
        
        // Center position
        let dx = targetX + (targetW - drawW) / 2;
        let dy = targetY + (targetH - drawH) / 2;
        
        // Vertical offset (-50 to 50)
        const maxOffset = Math.abs(drawH - targetH) / 2;
        dy += (offsetPctY / 50) * maxOffset;
        
        // Draw with clipping to target area
        ctx.save();
        ctx.beginPath();
        ctx.rect(targetX, targetY, targetW, targetH);
        ctx.clip();
        ctx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, dx, dy, drawW, drawH);
        ctx.restore();
    }

    // Draw Source Image
    drawImageCover(targetCtx, srcImg, 0, 0, outW, contentH, imageZoom, imageOffsetY);

    // Draw Footer Image
    drawImageCover(targetCtx, footerImg, footerX, contentH, footerDrawW, footerH, footerZoom || 100, footerOffsetY || 0);

    if (showGuides) {
        targetCtx.strokeStyle = 'rgba(99,102,241,0.5)';
        targetCtx.lineWidth = 2;
        targetCtx.setLineDash([8, 4]);
        targetCtx.beginPath();
        targetCtx.moveTo(0, contentH);
        targetCtx.lineTo(outW, contentH);
        targetCtx.stroke();
        targetCtx.setLineDash([]);
    }
}

function updateLivePreview() {
    if (!state.footerImg || !state.selectedSize || state.loadedImages.length === 0) {
        livePreviewPanel.classList.add('hidden');
        return;
    }
    livePreviewPanel.classList.remove('hidden');

    const idx = Math.min(state._previewIdx, state.loadedImages.length - 1);
    const srcImg = state.loadedImages[idx];
    const adj = state.imageAdjustments[idx] || defaultAdjustments();

    drawComposite(previewCanvas, previewCtx, srcImg, state.footerImg, {
        outW: state.selectedSize.width,
        outH: state.selectedSize.height,
        ...adj,
        showGuides: true
    });
}

function loadImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
    });
}

// ===== PROCESSING =====
const processingIndicator = $('#processing-indicator');
const processingProgress = $('#processing-progress');
const progressFill = $('#progress-fill');
const resultsActions = $('#results-actions');
const resultsGrid = $('#results-grid');
const canvas = $('#processing-canvas');
const ctx = canvas.getContext('2d');

btnProcess.addEventListener('click', () => { goToStep(4); processImages(); });

async function processImages() {
    state.results = [];
    resultsGrid.innerHTML = '';
    resultsActions.classList.add('hidden');
    processingIndicator.classList.remove('hidden');

    const total = state.imageFiles.length;

    for (let i = 0; i < total; i++) {
        processingProgress.textContent = `${i + 1}/${total}`;
        progressFill.style.width = `${((i + 1) / total) * 100}%`;

        const srcImg = state.loadedImages[i];
        const adj = state.imageAdjustments[i] || defaultAdjustments();

        drawComposite(canvas, ctx, srcImg, state.footerImg, {
            outW: state.selectedSize.width,
            outH: state.selectedSize.height,
            ...adj,
            showGuides: false
        });

        const dataURL = canvas.toDataURL('image/jpeg', 0.92);
        const nameWithoutExt = state.imageFiles[i].name.replace(/\.[^.]+$/, '');
        state.results.push({ name: `${nameWithoutExt}_rodape.jpg`, dataURL });

        await new Promise(r => setTimeout(r, 50));
    }

    processingIndicator.classList.add('hidden');
    resultsActions.classList.remove('hidden');
    renderResults();
}

function renderResults() {
    resultsGrid.innerHTML = '';
    state.results.forEach((result, idx) => {
        const card = document.createElement('div');
        card.className = 'result-card';
        card.innerHTML = `
            <div class="result-card-image">
                <img src="${result.dataURL}" alt="${result.name}">
            </div>
            <div class="result-card-footer">
                <span class="result-card-name" title="${result.name}">${result.name}</span>
                <button class="btn-download" data-idx="${idx}">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/>
                    </svg>
                    Baixar JPG
                </button>
            </div>
        `;
        resultsGrid.appendChild(card);
    });
    resultsGrid.querySelectorAll('.btn-download').forEach(btn => {
        btn.addEventListener('click', () => downloadResult(state.results[parseInt(btn.dataset.idx)]));
    });
}

function downloadResult(result) {
    const a = document.createElement('a');
    a.href = result.dataURL;
    a.download = result.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

$('#btn-download-all').addEventListener('click', () => {
    state.results.forEach((r, i) => setTimeout(() => downloadResult(r), i * 200));
});

$('#btn-new-batch').addEventListener('click', () => {
    state.imageFiles = [];
    state.loadedImages = [];
    state.imageAdjustments = [];
    state.results = [];
    state._previewIdx = 0;
    imagesInput.value = '';
    renderQueue();
    goToStep(3);
});

$('#btn-back-to-step3').addEventListener('click', () => goToStep(3));

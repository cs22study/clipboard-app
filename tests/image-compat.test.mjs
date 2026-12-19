import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function loadGasContext() {
  const code = fs.readFileSync(path.join(ROOT_DIR, 'Code.gs'), 'utf8');
  const createdFiles = [];
  let seq = 1;

  const sandbox = {
    console,
    Date,
    Math,
    JSON,
    String,
    Number,
    Boolean,
    Array,
    Object,
    RegExp,
    Error,
    Set,
    Utilities: {
      base64Decode(b64) {
        return Buffer.from(b64, 'base64');
      },
      newBlob(bytes, mimeType, name) {
        return { bytes, mimeType, name };
      },
      formatDate(d) {
        return String(d);
      },
      getUuid() {
        return 'uuid-' + seq++;
      }
    },
    DriveApp: {
      Access: { ANYONE_WITH_LINK: 'ANYONE_WITH_LINK' },
      Permission: { VIEW: 'VIEW' },
      getFolderById(folderId) {
        return {
          createFile(blob) {
            const id = 'DRIVE_FILE_' + seq++;
            const rec = { id, folderId, blob, sharing: null };
            createdFiles.push(rec);
            return {
              getId: () => id,
              setSharing: (acc, perm) => {
                rec.sharing = { acc, perm };
              }
            };
          }
        };
      }
    },
    ContentService: {
      MimeType: { JSON: 'JSON', TEXT: 'TEXT' },
      createTextOutput(str) {
        return {
          content: str,
          mimeType: null,
          setMimeType(mt) {
            this.mimeType = mt;
            return this;
          }
        };
      }
    },
    Logger: { log() {} },
    SpreadsheetApp: {
      openById() {
        throw new Error('Not needed in image unit tests');
      }
    }
  };

  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'Code.gs' });
  return { sandbox, createdFiles };
}

function makeFakeElement(id = '') {
  const listeners = {};
  const attrs = {};
  const classSet = new Set();
  const el = {
    id,
    tagName: 'DIV',
    _className: '',
    get className() { return this._className; },
    set className(val) {
      this._className = String(val || '');
      classSet.clear();
      this._className.split(/\s+/).filter(Boolean).forEach(c => classSet.add(c));
    },
    value: '',
    innerText: '',
    innerHTML: '',
    src: '',
    href: '',
    checked: false,
    draggable: false,
    dataset: {},
    style: {},
    children: [],
    parentElement: null,
    classList: {
      add: (c) => classSet.add(c),
      remove: (c) => classSet.delete(c),
      toggle: (c, force) => (force === undefined ? (classSet.has(c) ? classSet.delete(c) : classSet.add(c)) : (force ? classSet.add(c) : classSet.delete(c))),
      contains: (c) => classSet.has(c)
    },
    addEventListener(evt, fn) {
      listeners[evt] = listeners[evt] || [];
      listeners[evt].push(fn);
    },
    removeAttribute(name) {
      delete attrs[name];
    },
    setAttribute(name, val) {
      attrs[name] = val;
    },
    getAttribute(name) {
      return attrs[name];
    },
    appendChild(child) {
      child.parentElement = el;
      el.children.push(child);
      return child;
    },
    querySelector(sel) {
      if (sel === '.column-cards') {
        return makeFakeElement('col-cards');
      }
      if (sel.startsWith('.')) {
        const cls = sel.slice(1);
        return el.children.find(c => c.classList && c.classList.contains(cls)) || null;
      }
      return null;
    },
    querySelectorAll() {
      return [];
    },
    closest() {
      return null;
    },
    focus() {},
    click() {},
    scrollIntoView() {}
  };
  return el;
}

function loadFrontendContext(overrides = {}) {
  const html = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
  const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/i);
  assert.ok(scriptMatch, 'index.html must contain main <script> block');

  const elements = new Map();
  const getEl = (id) => {
    if (!elements.has(id)) {
      elements.set(id, makeFakeElement(id));
    }
    return elements.get(id);
  };

  const sandbox = {
    console,
    Date,
    Math,
    JSON,
    String,
    Number,
    Boolean,
    Array,
    Object,
    RegExp,
    Error,
    Set,
    Map,
    Promise,
    parseInt,
    parseFloat,
    encodeURIComponent,
    decodeURIComponent,
    setTimeout: (fn) => {
      // avoid background timers dangling in test runner
      return 0;
    },
    clearTimeout: () => {},
    localStorage: {
      _map: new Map(),
      getItem(k) { return this._map.has(k) ? this._map.get(k) : null; },
      setItem(k, v) { this._map.set(k, String(v)); },
      removeItem(k) { this._map.delete(k); }
    },
    addEventListener: () => {},
    removeEventListener: () => {},
    navigator: {},
    fetch: async () => ({
      json: async () => ({ status: 'success', topics: [], archivedTopics: [], cards: [] })
    }),
    URL: {
      createObjectURL: () => 'blob:mock-url',
      revokeObjectURL: () => {}
    },
    document: {
      activeElement: null,
      head: makeFakeElement('head'),
      addEventListener: () => {},
      removeEventListener: () => {},
      getElementById: (id) => getEl(id),
      querySelectorAll: () => [],
      createElement: (tag) => {
        const el = makeFakeElement('');
        el.tagName = String(tag).toUpperCase();
        if (el.tagName === 'CANVAS') {
          el.width = 0;
          el.height = 0;
          el.getContext = () => ({
            globalCompositeOperation: 'source-over',
            fillStyle: '#FFFFFF',
            drawImage: () => {},
            fillRect: () => {},
            getImageData: () => ({
              data: new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255])
            })
          });
          el.toDataURL = (mime) => {
            if (mime === 'image/png') return 'data:image/png;base64,iVBORw0KGgo=';
            return 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
          };
        }
        return el;
      }
    },
    Image: class MockImage {
      constructor() {
        this.naturalWidth = 1200;
        this.naturalHeight = 800;
        this.width = 1200;
        this.height = 800;
      }
      set src(val) {
        this._src = val;
        queueMicrotask(() => {
          if (overrides.onMockImageSrc) {
            overrides.onMockImageSrc(this, val);
          } else if (this.onload) {
            this.onload();
          }
        });
      }
      get src() {
        return this._src;
      }
    },
    FileReader: class MockFileReader {
      readAsDataURL(blob) {
        queueMicrotask(() => {
          if (this.onload) {
            const type = (blob && blob.type) ? blob.type : '';
            this.onload({
              target: { result: `data:${type};base64,AAAA` }
            });
          }
        });
      }
    }
  };

  sandbox.window = sandbox;
  Object.assign(sandbox, overrides.globals || {});

  vm.createContext(sandbox);
  vm.runInContext(scriptMatch[1], sandbox, { filename: 'index.html' });
  return { sandbox, elements, getEl };
}

test('GAS Code.gs: parseImageDataUri handles WebP, HEIC/HEIF, AVIF, BMP, SVG, JPG, PNG, GIF', () => {
  const { sandbox } = loadGasContext();

  const cases = [
    ['data:image/webp;base64,UklGRg==', 'image/webp', '.webp'],
    ['data:image/heic;base64,AAAA', 'image/heic', '.heic'],
    ['data:image/heif;base64,AAAA', 'image/heif', '.heif'],
    ['data:image/jpg;base64,/9j/4AAQ', 'image/jpeg', '.jpg'],
    ['data:image/jpeg;base64,/9j/4AAQ', 'image/jpeg', '.jpg'],
    ['data:image/png;base64,iVBORw0K', 'image/png', '.png'],
    ['data:image/gif;base64,R0lGODlh', 'image/gif', '.gif'],
    ['data:image/avif;base64,AAAA', 'image/avif', '.avif'],
    ['data:image/bmp;base64,Qk0=', 'image/bmp', '.bmp'],
    ['data:image/svg+xml;base64,PHN2Zz4=', 'image/svg+xml', '.svg'],
    ['DATA:IMAGE/WEBP;BASE64,UklGRg==', 'image/webp', '.webp']
  ];

  for (const [uri, expectedMime, expectedExt] of cases) {
    const parsed = sandbox.parseImageDataUri(uri);
    assert.equal(parsed.mimeType, expectedMime);
    assert.equal(parsed.ext, expectedExt);
    assert.ok(parsed.base64String.length > 0);
  }
});

test('GAS Code.gs: saveBase64ImageToDrive & resolveImagesInput & handleUploadImage', () => {
  const { sandbox, createdFiles } = loadGasContext();

  const res = JSON.parse(sandbox.handleUploadImage({
    image: 'data:image/webp;base64,UklGRg==',
    index: 0
  }).content);
  assert.equal(res.status, 'success');
  assert.match(res.url, /^https:\/\/lh3\.googleusercontent\.com\/d\/DRIVE_FILE_/);
  assert.equal(createdFiles[0].blob.mimeType, 'image/webp');
  assert.ok(createdFiles[0].blob.name.endsWith('.webp'));

  const resolved = sandbox.resolveImagesInput([
    'https://lh3.googleusercontent.com/d/EXIST123',
    'data:image/heic;base64,AAAA',
    'data:image/jpeg;base64,/9j/4AAQ'
  ]);
  assert.equal(resolved.length, 3);
  assert.equal(resolved[0], 'https://lh3.googleusercontent.com/d/EXIST123');
  assert.equal(createdFiles[1].blob.mimeType, 'image/heic');
  assert.ok(createdFiles[1].blob.name.endsWith('.heic'));
  assert.equal(createdFiles[2].blob.mimeType, 'image/jpeg');
  assert.ok(createdFiles[2].blob.name.endsWith('.jpg'));

  assert.throws(() => sandbox.handleUploadImage({ image: 'invalid' }), /無效的圖片資料格式/);
  assert.throws(() => sandbox.saveBase64ImageToDrive('data:image/png;base64,', 0), /Base64 內容為空/);
});

test('Frontend: isSupportedImageFile & inferImageMimeType handle Redmi Pad WebP & iPhone HEIC even with empty MIME', () => {
  const { sandbox } = loadFrontendContext();

  assert.equal(sandbox.inferImageMimeType({ name: 'Screenshot.webp', type: '' }), 'image/webp');
  assert.equal(sandbox.inferImageMimeType({ name: 'Screenshot.webp', type: 'application/octet-stream' }), 'image/webp');
  assert.equal(sandbox.inferImageMimeType({ name: 'IMG_1024.HEIC', type: '' }), 'image/heic');
  assert.equal(sandbox.inferImageMimeType({ name: 'IMG_1025.heif', type: 'image/heif' }), 'image/heif');
  assert.equal(sandbox.inferImageMimeType({ name: 'photo.JPG', type: 'image/jpg' }), 'image/jpeg');
  assert.equal(sandbox.inferImageMimeType({ name: 'anim.avif', type: '' }), 'image/avif');
  assert.equal(sandbox.inferImageMimeType({ name: 'vector.svg', type: '' }), 'image/svg+xml');
  assert.equal(sandbox.inferImageMimeType({ name: 'doc.pdf', type: 'application/pdf' }), '');

  assert.equal(sandbox.isSupportedImageFile({ name: 'Screenshot.webp', type: '' }), true);
  assert.equal(sandbox.isSupportedImageFile({ name: 'IMG_1024.HEIC', type: '' }), true);
  assert.equal(sandbox.isSupportedImageFile({ name: 'notes.txt', type: 'text/plain' }), false);

  assert.equal(sandbox.isHeicOrHeifFile({ name: 'IMG_1024.HEIC', type: '' }), true);
  assert.equal(sandbox.isHeicOrHeifFile({ name: 'IMG_1025.jpg', type: 'image/heif' }), true);
  assert.equal(sandbox.isHeicOrHeifFile({ name: 'Screenshot.webp', type: 'image/webp' }), false);
});

test('Frontend: Drive URL extraction and multi-stage thumbnail fallback chain', () => {
  const { sandbox } = loadFrontendContext();

  assert.equal(sandbox.getDriveFileId('https://lh3.googleusercontent.com/d/1AbCdEfGhIjK'), '1AbCdEfGhIjK');
  assert.equal(sandbox.getDriveFileId('https://drive.google.com/file/d/1AbCdEfGhIjK/view?usp=sharing'), '1AbCdEfGhIjK');
  assert.equal(sandbox.getDriveFileId('https://drive.google.com/uc?export=view&id=1AbCdEfGhIjK'), '1AbCdEfGhIjK');
  assert.equal(sandbox.getDriveFileId('https://drive.google.com/thumbnail?id=1AbCdEfGhIjK&sz=w1000'), '1AbCdEfGhIjK');
  assert.equal(sandbox.getDriveFileId('data:image/jpeg;base64,abc'), '');

  const candidates = Array.from(sandbox.getImageCandidateUrls('https://lh3.googleusercontent.com/d/1AbCdEfGhIjK'));
  assert.deepEqual(candidates, [
    'https://lh3.googleusercontent.com/d/1AbCdEfGhIjK',
    'https://drive.google.com/thumbnail?id=1AbCdEfGhIjK&sz=w1600',
    'https://lh3.googleusercontent.com/d/1AbCdEfGhIjK=w1600',
    'https://drive.google.com/uc?export=view&id=1AbCdEfGhIjK'
  ]);
  assert.equal(sandbox.getDriveViewerUrl('https://lh3.googleusercontent.com/d/1AbCdEfGhIjK'), 'https://drive.google.com/file/d/1AbCdEfGhIjK/view');
});

test('Frontend: computeSafeCanvasDimensions preserves tall Redmi Pad scrollshots & caps iOS Safari memory', () => {
  const { sandbox } = loadFrontendContext();

  // Normal Redmi Pad screenshot
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.computeSafeCanvasDimensions(2000, 1200))), { width: 1600, height: 960 });

  // Redmi Pad tall scrolling screenshot (height / width >= 2.2)
  const tall = sandbox.computeSafeCanvasDimensions(1200, 5000);
  assert.equal(tall.height, 2800);
  assert.equal(tall.width, 672);
  assert.ok(tall.width * tall.height <= 3600000);

  // Huge 48MP iPhone ProRAW / photo
  const iphone48mp = sandbox.computeSafeCanvasDimensions(8064, 6048);
  assert.deepEqual(JSON.parse(JSON.stringify(iphone48mp)), { width: 1600, height: 1200 });
  assert.ok(iphone48mp.width * iphone48mp.height <= 3600000);
});

test('Frontend: renderCardImageGallery, handleCardImgError fallback, and openLightboxByCard with numeric/string ID', () => {
  const { sandbox, getEl } = loadFrontendContext();

  const cardHtml = sandbox.renderCardImageGallery({
    id: 101,
    imageUrls: ['https://lh3.googleusercontent.com/d/XYZ987']
  });
  assert.match(cardHtml, /class="card-img-wrap"/);
  assert.match(cardHtml, /onclick="openLightboxByCard\('101', 0\)"/);
  assert.match(cardHtml, /referrerpolicy="no-referrer"/);
  assert.match(cardHtml, /draggable="false"/);
  assert.match(cardHtml, /onerror="handleCardImgError\(this\)"/);

  // Simulate handleCardImgError cycling through fallback URLs and showing fallback box on final failure
  const wrap = makeFakeElement();
  wrap.classList.add('card-img-wrap');
  const img = makeFakeElement();
  img.parentElement = wrap;
  wrap.children.push(img);
  img.dataset.fallbacks = JSON.stringify([
    'https://lh3.googleusercontent.com/d/XYZ987',
    'https://drive.google.com/thumbnail?id=XYZ987&sz=w1600'
  ]);
  img.dataset.fallbackIdx = '0';

  sandbox.handleCardImgError(img);
  assert.equal(img.dataset.fallbackIdx, '1');
  assert.equal(img.src, 'https://drive.google.com/thumbnail?id=XYZ987&sz=w1600');

  sandbox.handleCardImgError(img);
  assert.equal(img.style.display, 'none');
  assert.ok(wrap.querySelector('.card-img-fallback'), 'fallback placeholder must be rendered');

  // Verify openLightboxByCard opens modal even when card.id is numeric in boardCards
  vm.runInContext(`boardCards = [{ id: 101, topic: '截圖區', title: 'Redmi Pad 截圖', content: '', imageUrls: ['https://lh3.googleusercontent.com/d/XYZ987'] }];`, sandbox);
  sandbox.openLightboxByCard('101', 0);
  assert.equal(getEl('lightboxModal').classList.contains('show'), true);
  assert.equal(getEl('btnLightboxOpenOriginal').href, 'https://drive.google.com/file/d/XYZ987/view');
  assert.equal(getEl('lightboxImg').src, 'https://lh3.googleusercontent.com/d/XYZ987');

  // Simulate lightbox image fallback + final error box
  getEl('lightboxImg').onerror();
  assert.equal(getEl('lightboxImg').src, 'https://drive.google.com/thumbnail?id=XYZ987&sz=w1600');
  getEl('lightboxImg').onerror();
  getEl('lightboxImg').onerror();
  getEl('lightboxImg').onerror();
  assert.equal(getEl('lightboxImg').style.display, 'none');
  assert.equal(getEl('lightboxErrorBox').style.display, 'flex');
});

test('Frontend: compressImageForUpload converts Redmi Pad WebP to universal JPG, keeps transparent PNG, preserves GIF, and converts iOS HEIC via heic2any fallback', async () => {
  // 1. Standard opaque WebP -> JPG
  {
    const { sandbox } = loadFrontendContext();
    const out = await sandbox.compressImageForUpload({ name: 'Screenshot.webp', type: '', size: 500000 });
    assert.equal(out.format, 'JPG');
    assert.ok(out.base64.startsWith('data:image/jpeg;base64,'));
  }

  // 2. Transparent PNG (> 1.2MB) -> Canvas preserves PNG transparency
  {
    const { sandbox } = loadFrontendContext({
      globals: {}
    });
    sandbox.document.createElement = (tag) => {
      const el = makeFakeElement('');
      el.tagName = String(tag).toUpperCase();
      if (el.tagName === 'CANVAS') {
        el.getContext = () => ({
          drawImage: () => {},
          fillRect: () => {},
          getImageData: () => ({
            data: new Uint8ClampedArray([255, 0, 0, 0, 0, 255, 0, 255]) // has both alpha=0 and alpha=255 pixels
          })
        });
        el.toDataURL = () => 'data:image/png;base64,iVBORw0KGgo=';
      }
      return el;
    };
    const out = await sandbox.compressImageForUpload({ name: 'logo.png', type: 'image/png', size: 1500000 });
    assert.equal(out.format, 'PNG');
    assert.ok(out.base64.startsWith('data:image/png;base64,'));
  }

  // 2b. Small JPG screenshot (<= 1.2MB, <= 1600px) -> direct pass-through without Canvas re-encode
  {
    let canvasCreated = false;
    const { sandbox } = loadFrontendContext();
    const origCreate = sandbox.document.createElement;
    sandbox.document.createElement = (tag) => {
      if (String(tag).toUpperCase() === 'CANVAS') canvasCreated = true;
      return origCreate(tag);
    };
    const out = await sandbox.compressImageForUpload({ name: 'redmi_screenshot.jpg', type: 'image/jpeg', size: 320000 });
    assert.equal(canvasCreated, false);
    assert.equal(out.format, 'JPG');
    assert.ok(out.base64.startsWith('data:image/jpeg;base64,'));
  }

  // 2c. Blank all-transparent Canvas (alpha=0 everywhere) -> rejected instead of uploading corrupt blank image
  {
    const { sandbox } = loadFrontendContext();
    sandbox.document.createElement = (tag) => {
      const el = makeFakeElement('');
      el.tagName = String(tag).toUpperCase();
      if (el.tagName === 'CANVAS') {
        el.getContext = () => ({
          drawImage: () => {},
          fillRect: () => {},
          getImageData: () => ({
            data: new Uint8ClampedArray([0, 0, 0, 0, 0, 0, 0, 0])
          })
        });
        el.toDataURL = () => 'data:image/png;base64,BLANK';
      }
      return el;
    };
    await assert.rejects(
      () => sandbox.compressImageForUpload({ name: 'gpu_bug.webp', type: 'image/webp', size: 400000 }),
      /空白透明畫面/
    );
  }

  // 3. GIF <= 3.5MB -> preserved as GIF
  {
    const { sandbox } = loadFrontendContext();
    const out = await sandbox.compressImageForUpload({ name: 'anim.gif', type: 'image/gif', size: 400000 });
    assert.equal(out.format, 'GIF');
    assert.ok(out.base64.startsWith('data:image/gif;base64,'));
  }

  // 4. iPhone HEIC when native Image fails -> converts via heic2any fallback -> universal JPG
  {
    let heicCalled = false;
    let firstDecode = true;
    const { sandbox } = loadFrontendContext({
      onMockImageSrc(imgEl) {
        if (firstDecode) {
          firstDecode = false;
          imgEl.onerror && imgEl.onerror();
        } else {
          imgEl.onload && imgEl.onload();
        }
      },
      globals: {
        heic2any: async ({ blob, toType }) => {
          heicCalled = true;
          assert.equal(toType, 'image/jpeg');
          assert.equal(blob.name, 'IMG_0001.HEIC');
          return { name: 'converted.jpg', type: 'image/jpeg', size: 200000 };
        }
      }
    });
    const out = await sandbox.compressImageForUpload({ name: 'IMG_0001.HEIC', type: '', size: 2400000 });
    assert.equal(heicCalled, true);
    assert.equal(out.format, 'JPG');
    assert.ok(out.base64.startsWith('data:image/jpeg;base64,'));
  }
});

test('Frontend: escapeHtml safely handles numeric, empty, and XSS input', () => {
  const { sandbox } = loadFrontendContext();
  assert.equal(sandbox.escapeHtml(12345), '12345');
  assert.equal(sandbox.escapeHtml(null), '');
  assert.equal(sandbox.escapeHtml('<img src=x onerror="alert(1)">'), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
});

test('Frontend: addImagesToModal accepts Redmi Pad WebP with empty MIME and rejects corrupt un-decodable HEIC instead of faking PNG', async () => {
  const { sandbox } = loadFrontendContext();
  await sandbox.addImagesToModal('new', [{ name: 'Screenshot_RedmiPad.webp', type: '', size: 180000 }]);
  const listAfterWebp = vm.runInContext('newCardImages', sandbox);
  assert.equal(listAfterWebp.length, 1);
  assert.ok(listAfterWebp[0].src.startsWith('data:image/jpeg;base64,'));
  assert.equal(listAfterWebp[0].meta.format, 'JPG');

  // Now simulate HEIC decode failure when offline (no heic2any) -> should NOT push broken raw HEIC data
  let first = true;
  const { sandbox: s2 } = loadFrontendContext({
    onMockImageSrc(imgEl) {
      if (first) {
        first = false;
      }
      imgEl.onerror && imgEl.onerror();
    }
  });
  // Override ensureHeicConverterLoaded so it fails offline without creating DOM script tags
  s2.ensureHeicConverterLoaded = async () => { throw new Error('offline'); };
  await s2.addImagesToModal('new', [{ name: 'IMG_OFFLINE.HEIC', type: 'image/heic', size: 1500000 }]);
  const listAfterFail = vm.runInContext('newCardImages', s2);
  assert.equal(listAfterFail.length, 0);
});

test('Frontend: togglePasswordVisibility switches password/text and closeAllModals resets to password', () => {
  const { sandbox, getEl } = loadFrontendContext();
  const loginInput = getEl('loginPassword');
  const loginBtn = getEl('btnToggleLoginPassword');
  const regInput = getEl('regPassword');
  const regBtn = getEl('btnToggleRegPassword');

  loginInput.type = 'password';
  regInput.type = 'password';

  sandbox.togglePasswordVisibility('loginPassword', loginBtn);
  assert.equal(loginInput.type, 'text');
  assert.equal(loginBtn.getAttribute('aria-pressed'), 'true');
  assert.equal(loginBtn.getAttribute('aria-label'), '隱藏密碼');

  sandbox.togglePasswordVisibility('regPassword', regBtn);
  assert.equal(regInput.type, 'text');
  assert.equal(regBtn.getAttribute('aria-pressed'), 'true');

  sandbox.togglePasswordVisibility('loginPassword', loginBtn);
  assert.equal(loginInput.type, 'password');
  assert.equal(loginBtn.getAttribute('aria-pressed'), 'false');
  assert.equal(loginBtn.getAttribute('aria-label'), '顯示密碼');

  // When left visible, closeAllModals resets both back to hidden password
  sandbox.togglePasswordVisibility('loginPassword', loginBtn);
  assert.equal(loginInput.type, 'text');
  sandbox.closeAllModals();
  assert.equal(loginInput.type, 'password');
  assert.equal(regInput.type, 'password');
  assert.equal(loginBtn.getAttribute('aria-pressed'), 'false');
  assert.equal(regBtn.getAttribute('aria-pressed'), 'false');
});

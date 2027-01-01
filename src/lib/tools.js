/* Browser-only tools mounted by ToolsScreen. */
export const mountTools = (() => {
  const LIB = {
    pdf: 'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js',
    qr: 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js',
  };
  const MAX = 25 * 1024 * 1024;
  let cleanups = [];
  let activeUnmount = () => {};

  const css = `
  .tl{color:var(--ink,#eee);font:inherit;padding:16px}
  .tl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:12px}
  .tl button,.tl input,.tl select,.tl textarea{font:inherit;color:var(--ink,#eee);background:var(--page,#151515);border:1px solid var(--line,#333);border-radius:14px;padding:12px;box-sizing:border-box}
  .tl input,.tl select,.tl textarea{width:100%;margin:6px 0}
  .tl textarea{min-height:140px}
  .tl button{cursor:pointer;background:var(--tonal,#262a3d);margin:4px 4px 4px 0}
  .tl-grid button{background:var(--card,#1f1f1f);min-height:80px;margin:0}
  .tl output{display:block;white-space:pre-wrap;word-break:break-word;margin:12px 0}
  .tl img,.tl canvas{max-width:100%}
  .tl label{display:block}
  .tl h2{font-family:inherit;margin:12px 0}
  .tl [data-message]{color:var(--muted,#777);font-size:.875rem;margin:8px 0}
  @media(max-width:420px){.tl{padding:8px}.tl-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.tl-grid button{min-height:72px;padding:10px;font-size:.9rem}}`;

  function el(tag, props = {}, ...kids) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...kids);
    return node;
  }
  const btn = (label, fn) => el('button', { type: 'button', textContent: label, onclick: fn });
  const out = () => el('output');
  const field = (label, props = {}) => {
    const input = el(props.tag || 'input');
    delete props.tag;
    Object.assign(input, props);
    return [el('label', {}, label, input), input];
  };
  const select = (label, options) => {
    const input = el('select', {}, ...options.map((value) => el('option', { value, textContent: value })));
    return [el('label', {}, label, input), input];
  };
  const copy = (output) => {
    const button = btn('Copy', async () => {
      try {
        if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(output.value);
        else {
          if (output instanceof HTMLInputElement || output instanceof HTMLTextAreaElement) {
            output.focus();
            output.select();
          } else {
            const range = document.createRange();
            range.selectNodeContents(output);
            const selection = window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
          }
          if (!document.execCommand('copy')) throw new Error('Clipboard access is unavailable here.');
          window.getSelection()?.removeAllRanges();
        }
        button.textContent = 'Copied';
      } catch {
        button.textContent = 'Copy unavailable';
      }
      setTimeout(() => { button.textContent = 'Copy'; }, 2000);
    });
    return button;
  };
  const save = (blob, name) => {
    const anchor = el('a', { href: URL.createObjectURL(blob), download: name });
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(anchor.href), 30_000);
  };
  const load = (src) => new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"][data-ok]`)) return resolve();
    const script = el('script', { src, async: true });
    script.onload = () => { script.dataset.ok = '1'; resolve(); };
    script.onerror = () => { script.remove(); reject(new Error('Could not load the tool. Check your connection and try again.')); };
    document.head.append(script);
  });
  const checkFiles = (input) => {
    const files = [...input.files];
    if (!files.length) throw new Error('Choose a file first.');
    if (files.some((file) => file.size > MAX)) throw new Error('Each file must be under 25 MB.');
    return files;
  };
  const run = (output, fn) => async () => {
    try { output.value = 'Working…'; output.value = (await fn()) || 'Done.'; }
    catch (error) { output.value = error.message || 'Something went wrong.'; }
  };
  const UNITS = {
    Length: { m: 1, km: 1000, cm: 0.01, mm: 0.001, mile: 1609.344, ft: 0.3048, inch: 0.0254 },
    Weight: { kg: 1, g: 0.001, lb: 0.45359237, oz: 0.028349523 },
    Volume: { L: 1, mL: 0.001, 'US gallon': 3.785411784, 'US cup': 0.2365882365 },
  };

  const TOOLS = [
    ['words', 'Word counter', (box) => {
      const [label, text] = field('Your text', { tag: 'textarea' }), output = out();
      text.oninput = () => {
        const words = text.value.trim().split(/\s+/).filter(Boolean).length;
        output.value = `${words} words, ${text.value.length} characters, about ${Math.ceil(words / 200)} min read`;
      };
      box.append(label, output);
    }],
    ['case', 'Case converter', (box) => {
      const [label, text] = field('Your text', { tag: 'textarea' });
      box.append(label,
        btn('UPPER', () => { text.value = text.value.toUpperCase(); }),
        btn('lower', () => { text.value = text.value.toLowerCase(); }),
        btn('Title Case', () => { text.value = text.value.toLowerCase().replace(/(^|\s)\S/g, (char) => char.toUpperCase()); }),
        copy(text));
    }],
    ['speech', 'Text to speech', (box) => {
      const [label, text] = field('Your text', { tag: 'textarea' }), output = out();
      box.append(label, btn('Play', () => {
        if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
          output.value = 'Text to speech is unavailable in this browser.';
          return;
        }
        speechSynthesis.cancel();
        speechSynthesis.speak(new SpeechSynthesisUtterance(text.value));
        output.value = 'Speaking.';
      }), btn('Stop', () => { window.speechSynthesis?.cancel(); output.value = 'Stopped.'; }), output);
      cleanups.push(() => window.speechSynthesis?.cancel());
    }],
    ['qr', 'QR code', (box) => {
      const [label, text] = field('Link or text'), picture = el('div'), output = out();
      picture.style.cssText = 'background:#fff;padding:16px;width:max-content;display:none';
      box.append(label, btn('Make QR code', run(output, async () => {
        if (!text.value) throw new Error('Type a link or some text.');
        await load(LIB.qr);
        picture.replaceChildren();
        new QRCode(picture, { text: text.value, width: 220, height: 220 });
        picture.style.display = 'block';
      })), btn('Download', () => {
        const canvas = picture.querySelector('canvas');
        if (canvas) canvas.toBlob((blob) => blob && save(blob, 'qr.png'));
      }), picture, output);
    }],
    ['password', 'Password generator', (box) => {
      const [label, length] = field('Length (8 to 64)', { type: 'number', value: 16, min: 8, max: 64 }), output = out();
      const chars = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%&*?';
      box.append(label, btn('Generate', () => {
        const size = Math.min(64, Math.max(8, Number(length.value) || 16));
        const limit = 2 ** 32 - (2 ** 32 % chars.length), values = new Uint32Array(1);
        let password = '';
        while (password.length < size) {
          crypto.getRandomValues(values);
          if (values[0] < limit) password += chars[values[0] % chars.length];
        }
        output.value = password;
      }), copy(output), output);
    }],
    ['units', 'Unit converter', (box) => {
      const [typeLabel, type] = select('Type', Object.keys(UNITS));
      const [valueLabel, value] = field('Amount', { type: 'number' });
      const [fromLabel, from] = select('From', []), [toLabel, to] = select('To', []), output = out();
      const calculate = () => {
        const units = UNITS[type.value];
        output.value = value.value === '' ? '' : `${+(value.value * units[from.value] / units[to.value]).toPrecision(8)} ${to.value}`;
      };
      const fill = () => {
        [from, to].forEach((selectEl, index) => {
          selectEl.replaceChildren(...Object.keys(UNITS[type.value]).map((unit) => el('option', { value: unit, textContent: unit })));
          selectEl.selectedIndex = index;
        });
        calculate();
      };
      type.onchange = fill;
      value.oninput = from.onchange = to.onchange = calculate;
      box.append(typeLabel, valueLabel, fromLabel, toLabel, output);
      fill();
    }],
    ['percent', 'Percentage', (box) => {
      const [percentLabel, percent] = field('Percent (%)', { type: 'number' }), [numberLabel, number] = field('Of number', { type: 'number' }), output = out();
      percent.oninput = number.oninput = () => { output.value = percent.value && number.value ? +(percent.value * number.value / 100).toFixed(4) : ''; };
      box.append(percentLabel, numberLabel, output);
    }],
    ['age', 'Age calculator', (box) => {
      const [label, date] = field('Date of birth', { type: 'date' }), output = out();
      date.onchange = () => {
        if (!date.value) {
          output.value = 'Choose your date of birth.';
          return;
        }
        const [year, month, day] = date.value.split('-').map(Number), now = new Date();
        let age = now.getFullYear() - year;
        if (now.getMonth() + 1 < month || (now.getMonth() + 1 === month && now.getDate() < day)) age--;
        output.value = age >= 0 ? `${age} years old` : 'Choose a past date.';
      };
      box.append(label, output);
    }],
    ['timer', 'Timer and Pomodoro', (box) => {
      const [label, minutes] = field('Minutes', { type: 'number', value: 25, min: 1 }), output = out();
      let interval;
      const stop = () => clearInterval(interval);
      const start = () => {
        stop();
        const end = Date.now() + (Number(minutes.value) || 25) * 60_000;
        const tick = () => {
          const seconds = Math.max(0, Math.ceil((end - Date.now()) / 1000));
          output.value = seconds ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : 'Time is up!';
          if (!seconds) { stop(); navigator.vibrate?.(500); }
        };
        tick();
        interval = setInterval(tick, 500);
      };
      output.style.fontSize = '2.5rem';
      box.append(label, btn('Start', start), btn('Stop', stop), btn('Break (5 min)', () => { minutes.value = 5; start(); }), output);
      cleanups.push(stop);
    }],
    ['notes', 'Notes', (box) => {
      const [label, text] = field('Saved on this device', { tag: 'textarea' });
      let canRemoveLegacy = false;
      try {
        const current = localStorage.getItem('notes');
        const legacy = localStorage.getItem('tl-notes');
        const saved = current === null ? (legacy || '') : legacy && !current.includes(legacy) ? `${current}\n\n${legacy}` : current;
        text.value = saved;
        canRemoveLegacy = !legacy || (current !== null && current.includes(legacy));
        if (saved && saved !== current) {
          try {
            localStorage.setItem('notes', saved);
            canRemoveLegacy = true;
          } catch {}
        }
        if (legacy && canRemoveLegacy) localStorage.removeItem('tl-notes');
      } catch {}
      text.oninput = () => { try { localStorage.setItem('notes', text.value); } catch {} };
      box.append(label, copy(text));
    }],
    ['cite', 'Citation generator', (box) => {
      const fields = ['Author (Surname, A.)', 'Year', 'Book title', 'Publisher'].map((name) => field(name)), output = out();
      box.append(...fields.map((item) => item[0]), btn('Create APA citation', () => {
        const [author, year, title, publisher] = fields.map((item) => item[1].value.trim().replace(/\.$/, ''));
        output.value = author && title ? `${author}. (${year || 'n.d.'}). ${title}.${publisher ? ` ${publisher}.` : ''}` : 'Add an author and title.';
      }), copy(output), output);
    }],
    ['image', 'Compress, resize and convert images', (box) => {
      const [fileLabel, file] = field('Image', { type: 'file', accept: 'image/*' });
      const [widthLabel, width] = field('Max width in pixels', { type: 'number', value: 1600 });
      const [formatLabel, format] = select('Format', ['jpeg', 'png', 'webp']);
      const [qualityLabel, quality] = field('Quality (JPG and WebP)', { type: 'range', min: 0.2, max: 1, step: 0.05, value: 0.8 }), output = out();
      box.append(fileLabel, widthLabel, formatLabel, qualityLabel, btn('Convert and download', run(output, async () => {
        const [source] = checkFiles(file);
        const image = typeof createImageBitmap === 'function'
          ? await createImageBitmap(source)
          : await new Promise((resolve, reject) => {
              const image = new Image(), url = URL.createObjectURL(source);
              image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
              image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not open this image.')); };
              image.src = url;
            });
        const scale = Math.min(1, (Number(width.value) || image.width) / image.width);
        const canvas = el('canvas', { width: Math.max(1, Math.round(image.width * scale)), height: Math.max(1, Math.round(image.height * scale)) });
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Image conversion is unavailable.');
        if (format.value === 'jpeg') { context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height); }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, `image/${format.value}`, Number(quality.value)));
        if (!blob) throw new Error('Could not convert this image.');
        image.close?.();
        save(blob, `image.${blob.type.split('/')[1]}`);
        return `${Math.round(source.size / 1024)} KB → ${Math.round(blob.size / 1024)} KB`;
      })), output);
    }],
    ['merge', 'Merge PDF', (box) => pdfTool(box, '.pdf', true, async (files, pdf) => {
      const document = await pdf.PDFDocument.create();
      for (const file of files) {
        const source = await pdf.PDFDocument.load(await file.arrayBuffer());
        (await document.copyPages(source, source.getPageIndices())).forEach((page) => document.addPage(page));
      }
      return document;
    })],
    ['split', 'Split PDF', (box) => {
      const [fromLabel, from] = field('From page', { type: 'number', value: 1, min: 1 });
      const [toLabel, to] = field('To page', { type: 'number', value: 1, min: 1 });
      box.append(fromLabel, toLabel);
      pdfTool(box, '.pdf', false, async ([file], pdf) => {
        const source = await pdf.PDFDocument.load(await file.arrayBuffer());
        const first = Number(from.value), last = Number(to.value);
        if (!(first >= 1 && last >= first && last <= source.getPageCount())) throw new Error(`Pick pages between 1 and ${source.getPageCount()}.`);
        const document = await pdf.PDFDocument.create();
        const pages = Array.from({ length: last - first + 1 }, (_, index) => first - 1 + index);
        (await document.copyPages(source, pages)).forEach((page) => document.addPage(page));
        return document;
      });
    }],
    ['img2pdf', 'Images to PDF', (box) => pdfTool(box, 'image/png,image/jpeg', true, async (files, pdf) => {
      const document = await pdf.PDFDocument.create();
      for (const file of files) {
        const data = await file.arrayBuffer();
        const image = file.type === 'image/png' ? await document.embedPng(data) : await document.embedJpg(data);
        document.addPage([image.width, image.height]).drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
      }
      return document;
    })],
  ];

  function pdfTool(box, accept, multiple, build) {
    const [label, input] = field(multiple ? 'Choose files (in order)' : 'Choose a PDF', { type: 'file', accept, multiple }), output = out();
    box.append(label, btn('Create PDF', run(output, async () => {
      const files = checkFiles(input);
      await load(LIB.pdf);
      const document = await build(files, window.PDFLib);
      save(new Blob([await document.save()], { type: 'application/pdf' }), 'result.pdf');
    })), output);
  }

  async function mountTools(root, { hidden = [], featured = [] } = {}) {
    activeUnmount();
    if (!root) return () => {};
    root.className = 'tl';
    const mountCleanups = [];
    cleanups = mountCleanups;
    if (!document.getElementById('tl-css')) document.head.append(el('style', { id: 'tl-css', textContent: css }));
    const list = TOOLS.filter((tool) => !hidden.includes(tool[0])).sort((a, b) => Number(featured.includes(b[0])) - Number(featured.includes(a[0])));
    const show = () => {
      mountCleanups.forEach((cleanup) => cleanup());
      mountCleanups.length = 0;
      const tool = list.find((item) => location.hash === `#tool-${item[0]}`);
      if (tool) {
        const box = el('section');
        root.replaceChildren(btn('← All tools', () => { location.hash = 'tools'; }), el('h2', { textContent: tool[1] }), box);
        tool[2](box);
        return;
      }
      const grid = el('div', { className: 'tl-grid' });
      const [label, search] = field('Search tools', { type: 'search' });
      const draw = () => grid.replaceChildren(...list.filter((item) => item[1].toLowerCase().includes(search.value.toLowerCase())).map((item) => btn(item[1], () => { location.hash = `tool-${item[0]}`; })));
      search.oninput = draw;
      root.replaceChildren(el('h2', { textContent: 'Popular tools' }), label, grid);
      draw();
    };
    const onHashChange = () => show();
    window.addEventListener('hashchange', onHashChange);
    let mounted = true;
    const cleanup = () => {
      if (!mounted) return;
      mounted = false;
      window.removeEventListener('hashchange', onHashChange);
      mountCleanups.forEach((clean) => clean());
      mountCleanups.length = 0;
      if (root.isConnected) root.replaceChildren();
    };
    activeUnmount = cleanup;
    show();
    return cleanup;
  }

  return mountTools;
})();

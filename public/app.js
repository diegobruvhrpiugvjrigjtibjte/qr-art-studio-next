
        // --- Translations ---
        const i18n = {
            it: {
                hero_desc: "La nuova frontiera del design digitale. Trasforma link e dati in capolavori scansionabili unici.",
                btn_start: "CREA ORA",
                back_home: "HOME",
                sec_content: "COSA VUOI CREARE?",
                sec_design: "STILE & GRAFICA",
                preview_title: "ANTEPRIMA",
                preview_sub: "Rendering Live",
                btn_download: "SCARICA HD",
                lbl_url: "INDIRIZZO WEB",
                lbl_phone: "NUMERO",
                lbl_text: "CONTENUTO TESTUALE",
                cookie_title: "Privacy & Cookies",
                cookie_desc: "Utilizziamo i cookie per migliorare la tua esperienza di design e garantire la sicurezza dei tuoi dati. Nessun dato viene salvato sui nostri server.",
                cookie_accept: "ACCETTA TUTTI",
                cookie_reject: "RIFIUTA",
                h1_main: "Generatore di QR code <br><span class='text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-pink-300 to-cyan-300'>artistici gratuito</span>",
                h2_sub: "Crea QR code personalizzati, scansionabili e ad alta risoluzione, direttamente dal browser.",
                seo_text: "QR Art Studio è uno strumento online gratuito per creare QR code artistici e personalizzati. Supporta link, Wi-Fi, social network e testo, senza login e senza salvare dati. Tutto avviene localmente nel browser, con esportazione fino a 4K.",
                step_1: "Inserisci il contenuto",
                step_2: "Personalizza lo stile",
                step_3: "Scarica in HD",
            },
            en: {
                hero_desc: "The new frontier of digital design. Transform links and data into unique scannable masterpieces.",
                btn_start: "CREATE NOW",
                back_home: "HOME",
                sec_content: "CHOOSE CONTENT",
                sec_design: "STYLE & GRAPHICS",
                preview_title: "PREVIEW",
                preview_sub: "Live Rendering",
                btn_download: "DOWNLOAD HD",
                lbl_url: "WEBSITE URL",
                lbl_phone: "PHONE NUMBER",
                lbl_text: "TEXT CONTENT",
                cookie_title: "Privacy & Cookies",
                cookie_desc: "We use cookies to improve your design experience and ensure the security of your data. No data is saved on our servers.",
                cookie_accept: "ACCEPT ALL",
                cookie_reject: "REJECT",
                h1_main: "Free Artistic <br><span class='text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-pink-300 to-cyan-300'>QR Code Generator</span>",
                h2_sub: "Create custom, scannable, high-resolution QR codes directly from your browser.",
                seo_text: "QR Art Studio is a free online tool to create artistic and personalized QR codes. Supports links, Wi-Fi, social networks, and text, with no login or data saving. Everything happens locally in the browser, with up to 4K export.",
                step_1: "Enter content",
                step_2: "Customize style",
                step_3: "Download in HD",
            }
        };

        const prefixes = [
            { code: "+39", label: "🇮🇹 +39" }, { code: "+1", label: "🇺🇸 +1" }, { code: "+44", label: "🇬🇧 +44" },
            { code: "+33", label: "🇫🇷 +33" }, { code: "+49", label: "🇩🇪 +49" }, { code: "+34", label: "🇪🇸 +34" },
            { code: "+41", label: "🇨🇭 +41" }, { code: "+86", label: "🇨🇳 +86" }, { code: "+81", label: "🇯🇵 +81" }
        ];

        const tabs = [
            { id: 'url', icon: 'fa-link', label: 'Link', color: 'text-blue-600' },
            { id: 'wifi', icon: 'fa-wifi', label: 'WiFi', color: 'text-cyan-500' },
            { id: 'social', icon: 'fa-share-nodes', label: 'Social', color: 'text-pink-500' },
            { id: 'whatsapp', icon: 'fa-whatsapp', label: 'Chat', color: 'text-green-500' },
            { id: 'vcard', icon: 'fa-address-card', label: 'V-Card', color: 'text-indigo-500' },
            { id: 'file', icon: 'fa-file-pdf', label: 'File', color: 'text-red-500' },
            { id: 'media', icon: 'fa-images', label: 'Media', color: 'text-purple-500' },
            { id: 'event', icon: 'fa-calendar-day', label: 'Event', color: 'text-orange-500' },
            { id: 'text', icon: 'fa-align-left', label: 'Text', color: 'text-slate-600' },
            { id: 'email', icon: 'fa-envelope', label: 'Email', color: 'text-sky-500' }
        ];

        let currentLang = 'it';
        const state = {
            type: 'url',
            data: '',
            design: {
                moduleStyle: 'rounded', eyeStyle: 'rounded', colorMode: 'gradient-linear',
                color1: '#2563eb', color2: '#a855f7', eyeColor: null, bg: '#ffffff',
                bgImage: null, logo: 'none', frame: 'none', frameText: 'SCAN ME', frameColor: '#000000'
            }
        };

        document.addEventListener('DOMContentLoaded', () => {
            renderTabs();
            populatePrefixes();
            switchTab('url');
            updateLang();
            initThemeCustomizer();
            renderHistory();
            const params = new URLSearchParams(location.search);
            if (params.has('studio')) {
                document.getElementById('landing-page').style.display = 'none';
                document.getElementById('app-interface').classList.remove('hidden');
            }
            if (params.has('demo')) {
                state.data = 'https://qr-art-studio.vaultsemplice.com/';
                renderCanvas();
            }
            
            // Animation for charts on load (simple simulation)
            setTimeout(() => {
                document.querySelectorAll('.chart-bar').forEach(bar => {
                    bar.style.height = bar.getAttribute('data-h');
                });
            }, 1000);
        });

        function initThemeCustomizer() {
            const palettes = {
                aurora: ['#6d5dfc', '#0ea5e9'],
                sunset: ['#f97316', '#db2777'],
                ocean: ['#0891b2', '#0f766e'],
                night: ['#111827', '#4338ca']
            };
            const panel = document.getElementById('theme-panel');
            const toggle = document.getElementById('theme-toggle');
            const colorA = document.getElementById('theme-color-a');
            const colorB = document.getElementById('theme-color-b');
            const motion = document.getElementById('theme-motion');
            const saved = JSON.parse(localStorage.getItem('qr-art-theme') || '{}');

            const apply = (a, b, animated = true) => {
                document.documentElement.style.setProperty('--bg-a', a);
                document.documentElement.style.setProperty('--bg-b', b);
                document.documentElement.classList.toggle('reduce-bg-motion', !animated);
                colorA.value = a;
                colorB.value = b;
                motion.textContent = `Animazione: ${animated ? 'attiva' : 'pausa'}`;
                localStorage.setItem('qr-art-theme', JSON.stringify({ a, b, animated }));
            };

            apply(saved.a || colorA.value, saved.b || colorB.value, saved.animated !== false);
            toggle.addEventListener('click', () => {
                panel.hidden = !panel.hidden;
                toggle.setAttribute('aria-expanded', String(!panel.hidden));
            });
            document.querySelectorAll('[data-theme]').forEach((button) => button.addEventListener('click', () => {
                const [a, b] = palettes[button.dataset.theme];
                document.querySelectorAll('[data-theme]').forEach((item) => item.classList.remove('is-active'));
                button.classList.add('is-active');
                apply(a, b, !document.documentElement.classList.contains('reduce-bg-motion'));
            }));
            [colorA, colorB].forEach((input) => input.addEventListener('input', () => {
                document.querySelectorAll('[data-theme]').forEach((item) => item.classList.remove('is-active'));
                apply(colorA.value, colorB.value, !document.documentElement.classList.contains('reduce-bg-motion'));
            }));
            motion.addEventListener('click', () => apply(colorA.value, colorB.value, document.documentElement.classList.contains('reduce-bg-motion')));
        }

        function enterApp() {
            document.getElementById('landing-page').classList.add('fade-out');
            setTimeout(() => {
                document.getElementById('landing-page').style.display = 'none';
                const app = document.getElementById('app-interface');
                app.classList.remove('hidden');
                app.classList.add('fade-in');
            }, 400);
        }

        function setActionStatus(message, isError = false) {
            const target = document.getElementById('action-status');
            if (!target) return;
            target.textContent = message;
            target.classList.toggle('text-red-600', isError);
            target.classList.toggle('text-emerald-600', !isError && Boolean(message));
        }

        function resetEditor() {
            document.querySelectorAll('#app-interface input:not([type="color"]), #app-interface textarea').forEach((field) => {
                if (field.type !== 'file') field.value = '';
            });
            state.data = '';
            switchTab('url');
            applyPreset('classic');
            setActionStatus('Editor ripristinato.');
        }

        function toggleLang() {
            currentLang = currentLang === 'it' ? 'en' : 'it';
            updateLang();
        }

        function updateLang() {
            document.getElementById('lang-display').innerText = currentLang.toUpperCase();
            document.querySelectorAll('[data-i18n]').forEach(el => {
                const key = el.getAttribute('data-i18n');
                if (i18n[currentLang][key]) {
                    if(key === 'h1_main') el.innerHTML = i18n[currentLang][key];
                    else el.innerText = i18n[currentLang][key];
                }
            });
        }

        function renderTabs() {
            const container = document.getElementById('tabs-container');
            container.innerHTML = tabs.map(t => `
                <button onclick="switchTab('${t.id}')" class="tab-btn p-4 rounded-2xl bg-white/40 border border-white/60 flex flex-col items-center justify-center gap-2 group hover:bg-white/70">
                    <i class="fa-solid ${t.icon} text-2xl ${t.color} group-hover:scale-110 transition-transform"></i>
                    <span class="text-[9px] font-bold text-slate-500 uppercase tracking-wide group-hover:text-slate-800 transition">${t.label}</span>
                </button>
            `).join('');
        }

        function populatePrefixes() {
            const opts = prefixes.map(p => `<option value="${p.code}">${p.label}</option>`).join('');
            ['call-prefix', 'wa-prefix', 'sms-prefix'].forEach(id => {
                const el = document.getElementById(id);
                if(el) el.innerHTML = opts;
            });
        }

        function switchTab(type) {
            state.type = type;
            document.querySelectorAll('.tab-btn').forEach((b, i) => {
                if(tabs[i].id === type) b.classList.add('active'); else b.classList.remove('active');
            });
            document.querySelectorAll('.form-section').forEach(f => f.classList.add('hidden'));
            const form = document.getElementById(`form-${type}`);
            if(form) form.classList.remove('hidden');
            updateQRData();
        }

        function val(id) { const el = document.getElementById(id); return el ? el.value : ''; }

        function updateQRData() {
            let text = '';
            const esc = (s) => s ? s.replace(/([\\;,:"])/g, '\\$1') : '';

            switch(state.type) {
                case 'url': text = val('url-input'); break;
                case 'wifi': if(val('wifi-ssid')) text = `WIFI:S:${esc(val('wifi-ssid'))};T:${val('wifi-type')};P:${esc(val('wifi-pass'))};;`; break;
                case 'call': if(val('call-input')) text = `tel:${val('call-prefix')}${val('call-input')}`; break;
                case 'whatsapp': if(val('wa-phone')) text = `https://wa.me/${val('wa-prefix').replace('+','')}${val('wa-phone')}?text=${encodeURIComponent(val('wa-msg'))}`; break;
                case 'sms': if(val('sms-phone')) text = `SMSTO:${val('sms-prefix')}${val('sms-phone')}:${val('sms-msg')}`; break;
                case 'text': text = val('text-input'); break;
                case 'social': 
                    const u = val('social-input');
                    const s = val('social-select');
                    if(u) {
                        const maps = { instagram: 'instagram.com/', facebook: 'facebook.com/', twitter: 'x.com/', tiktok: 'tiktok.com/@', youtube: 'youtube.com/@' };
                        text = `https://${maps[s]}${u}`;
                    }
                    break;
                case 'file': text = val('file-input'); break;
                case 'media': text = val('media-input'); break;
                case 'email': if(val('email-addr')) text = `mailto:${val('email-addr')}?subject=${encodeURIComponent(val('email-subj'))}&body=${encodeURIComponent(val('email-body'))}`; break;
                case 'vcard': if(val('vcard-name')) text = `BEGIN:VCARD\nVERSION:3.0\nFN:${val('vcard-name')} ${val('vcard-surname')}\nTEL:${val('vcard-phone')}\nEND:VCARD`; break;
                case 'event': if(val('event-title')) text = `BEGIN:VEVENT\nSUMMARY:${val('event-title')}\nDTSTART:${val('event-start')}\nDTEND:${val('event-end')}\nEND:VEVENT`; break;
            }
            state.data = text;
            renderCanvas();
        }

        // Design Logic
        function toggleDesignTab(tab) {
            document.querySelectorAll('.design-panel').forEach(p => p.classList.add('hidden'));
            document.getElementById(`design-${tab}`).classList.remove('hidden');
            document.querySelectorAll('#design-tabs button').forEach(b => b.classList.remove('border-blue-500', 'text-blue-600'));
        }

        function setModuleStyle(s) { state.design.moduleStyle = s; renderCanvas(); }
        function setEyeStyle(s) { state.design.eyeStyle = s; renderCanvas(); }
        function setFrame(f) { 
            state.design.frame = f; 
            const fg = document.getElementById('frame-text-group');
            if(f !== 'none') { fg.classList.remove('hidden'); } else { fg.classList.add('hidden'); }
            renderCanvas(); 
        }
        function setLogo(l) { state.design.logo = l; customLogoImg = null; renderCanvas(); }
        
        function handleCustomLogo(i) { 
            if(i.files[0]) { 
                const r = new FileReader(); 
                r.onload = e => { const img = new Image(); img.onload = () => { customLogoImg = img; state.design.logo = 'custom'; renderCanvas(); }; img.src = e.target.result; }; 
                r.readAsDataURL(i.files[0]); 
            } 
        }
        function handleBgImage(i) {
            if(i.files[0]) {
                const r = new FileReader();
                r.onload = e => { 
                    const img = new Image(); 
                    img.onload = () => { 
                        bgImgObj = img; state.design.bgImage = true; 
                        document.getElementById('clear-bg-btn').classList.remove('hidden'); renderCanvas(); 
                    }; 
                    img.src = e.target.result; 
                };
                r.readAsDataURL(i.files[0]);
            }
        }
        function clearBgImage() { bgImgObj = null; state.design.bgImage = false; document.getElementById('clear-bg-btn').classList.add('hidden'); renderCanvas(); }

        function updateDesign() {
            const d = state.design;
            d.colorMode = val('color-mode');
            d.color1 = val('col-1');
            d.color2 = val('col-2');
            d.bg = val('col-bg');
            d.frameText = val('frame-text');
            d.frameColor = val('frame-color');
            const customEye = document.getElementById('eye-color-custom').checked;
            document.getElementById('eye-color').disabled = !customEye;
            d.eyeColor = customEye ? val('eye-color') : null;
            
            const col2Cont = document.getElementById('col-2-container');
            if(d.colorMode.includes('gradient')) col2Cont.classList.remove('hidden'); else col2Cont.classList.add('hidden');
            
            renderCanvas();
        }

        function applyPreset(p) {
            if(p === 'classic') { state.design.moduleStyle='square'; state.design.eyeStyle='square'; state.design.colorMode='solid'; state.design.color1='#000000'; state.design.bg='#ffffff'; state.design.logo='none'; state.design.frame='none'; }
            if(p === 'insta') { state.design.moduleStyle='rounded'; state.design.eyeStyle='rounded'; state.design.colorMode='gradient-linear'; state.design.color1='#fbbf24'; state.design.color2='#db2777'; state.design.bg='#ffffff'; state.design.logo='instagram'; state.design.frame='none'; }
            if(p === 'whatsapp') { state.design.moduleStyle='dots'; state.design.eyeStyle='circle'; state.design.colorMode='solid'; state.design.color1='#16a34a'; state.design.bg='#f0fdf4'; state.design.logo='whatsapp'; state.design.frame='bubble'; state.design.frameText='CHAT'; state.design.frameColor='#16a34a'; }
            if(p === 'dark') { state.design.moduleStyle='square'; state.design.eyeStyle='square'; state.design.colorMode='solid'; state.design.color1='#facc15'; state.design.bg='#0f172a'; state.design.logo='none'; state.design.eyeColor='#ffffff'; }
            if(p === 'love') { state.design.moduleStyle='dots'; state.design.eyeStyle='leaf'; state.design.colorMode='gradient-radial'; state.design.color1='#e11d48'; state.design.color2='#fda4af'; state.design.bg='#fff1f2'; state.design.logo='heart'; state.design.frame='bottom'; state.design.frameText='LOVE'; state.design.frameColor='#e11d48'; }
            
            document.getElementById('col-1').value = state.design.color1;
            document.getElementById('col-bg').value = state.design.bg;
            document.getElementById('color-mode').value = state.design.colorMode;
            document.getElementById('frame-text').value = state.design.frameText;
            updateDesign();
        }

        // Render Canvas
        const canvas = document.getElementById('qr-canvas');
        const ctx = canvas.getContext('2d');
        let customLogoImg = null;
        let bgImgObj = null;

        const logoMap = {
            'instagram': { icon: '\uf16d', color: '#E1306C' },
            'whatsapp': { icon: '\uf232', color: '#25D366' },
            'facebook': { icon: '\uf09a', color: '#1877F2' },
            'heart': { icon: '\uf004', color: '#ef4444' }
        };

        function renderCanvas() {
            if(!state.data) {
                canvas.classList.add('hidden'); document.getElementById('placeholder').classList.remove('hidden'); document.getElementById('download-btn').disabled = true; return;
            }
            canvas.classList.remove('hidden'); document.getElementById('placeholder').classList.add('hidden'); document.getElementById('download-btn').disabled = false;

            let qr;
            try { qr = qrcode(0, 'H'); qr.addData(state.data); qr.make(); } catch(e) { try { qr = qrcode(0, 'M'); qr.addData(state.data); qr.make(); } catch(e2) { return; } }

            const count = qr.getModuleCount();
            const size = 1000;
            let pad = 80;
            if(state.design.frame === 'bottom') pad = 130;
            if(state.design.frame === 'bubble') pad = 150;
            
            const drawSize = size - (pad * 2);
            const cellSize = drawSize / count;

            ctx.clearRect(0,0,size,size);

            // BG
            if(state.design.bgImage && bgImgObj) {
                const r = Math.max(size/bgImgObj.width, size/bgImgObj.height);
                ctx.drawImage(bgImgObj, (size-bgImgObj.width*r)/2, (size-bgImgObj.height*r)/2, bgImgObj.width*r, bgImgObj.height*r);
                ctx.fillStyle = "rgba(255,255,255,0.7)"; ctx.fillRect(0,0,size,size);
            } else {
                ctx.fillStyle = state.design.bg; ctx.fillRect(0,0,size,size);
            }

            let fill;
            if(state.design.colorMode === 'solid') fill = state.design.color1;
            else if(state.design.colorMode === 'gradient-linear') {
                const g = ctx.createLinearGradient(pad, pad, size-pad, size-pad);
                g.addColorStop(0, state.design.color1); g.addColorStop(1, state.design.color2); fill = g;
            } else {
                const g = ctx.createRadialGradient(size/2,size/2, 10, size/2,size/2, size/2);
                g.addColorStop(0, state.design.color1); g.addColorStop(1, state.design.color2); fill = g;
            }

            const isEye = (r,c) => (r<7 && c<7) || (r<7 && c>=count-7) || (r>=count-7 && c<7);

            // Modules
            for(let r=0; r<count; r++) {
                for(let c=0; c<count; c++) {
                    if(qr.isDark(r,c) && !isEye(r,c)) {
                        const cx = Math.floor(count/2);
                        if(state.design.logo !== 'none' && r >= cx-4 && r <= cx+4 && c >= cx-4 && c <= cx+4) continue;

                        const x = pad + c*cellSize; const y = pad + r*cellSize;
                        ctx.fillStyle = fill; ctx.beginPath();
                        const ms = state.design.moduleStyle;
                        if(ms === 'square') ctx.rect(x,y,cellSize+0.5,cellSize+0.5);
                        else if(ms === 'rounded') ctx.roundRect(x,y,cellSize,cellSize,cellSize*0.3);
                        else if(ms === 'dots') ctx.arc(x+cellSize/2,y+cellSize/2,cellSize/2.2,0,Math.PI*2);
                        else if(ms === 'diamond') { ctx.moveTo(x+cellSize/2,y); ctx.lineTo(x+cellSize,y+cellSize/2); ctx.lineTo(x+cellSize/2,y+cellSize); ctx.lineTo(x,y+cellSize/2); }
                        else if(ms === 'star') { ctx.roundRect(x+cellSize*0.2,y,cellSize*0.6,cellSize,2); ctx.roundRect(x,y+cellSize*0.2,cellSize,cellSize*0.6,2); }
                        ctx.fill();
                    }
                }
            }

            // Eyes
            const eyeColor = state.design.eyeColor || fill;
            const drawEye = (r,c) => {
                const x = pad + c*cellSize; const y = pad + r*cellSize;
                const s = cellSize * 7;
                const es = state.design.eyeStyle;
                ctx.fillStyle = eyeColor; ctx.beginPath();
                if(es==='square') ctx.rect(x,y,s,s);
                else if(es==='circle') ctx.arc(x+s/2,y+s/2,s/2,0,Math.PI*2);
                else if(es==='rounded') ctx.roundRect(x,y,s,s,cellSize*2);
                else if(es==='leaf') ctx.roundRect(x,y,s,s,[0,s/2,0,s/2]);
                ctx.fill();
                
                ctx.fillStyle = state.design.bgImage ? '#ffffff' : state.design.bg;
                const gap = cellSize; ctx.beginPath();
                if(es==='square') ctx.rect(x+gap,y+gap,s-2*gap,s-2*gap);
                else if(es==='circle') ctx.arc(x+s/2,y+s/2,s/2-gap,0,Math.PI*2);
                else if(es==='rounded') ctx.roundRect(x+gap,y+gap,s-2*gap,s-2*gap,cellSize*1.5);
                else if(es==='leaf') ctx.roundRect(x+gap,y+gap,s-2*gap,s-2*gap,[0,(s-2*gap)/2,0,(s-2*gap)/2]);
                ctx.fill();
                
                ctx.fillStyle = eyeColor;
                const cen = cellSize*2; ctx.beginPath();
                if(es==='square') ctx.rect(x+cen,y+cen,s-4*gap,s-4*gap);
                else if(es==='circle') ctx.arc(x+s/2,y+s/2,s/2-2*gap,0,Math.PI*2);
                else if(es==='rounded') ctx.roundRect(x+cen,y+cen,s-4*gap,s-4*gap,cellSize);
                else if(es==='leaf') ctx.roundRect(x+cen,y+cen,s-4*gap,s-4*gap,[0,(s-4*gap)/2,0,(s-4*gap)/2]);
                ctx.fill();
            };
            drawEye(0,0); drawEye(0,count-7); drawEye(count-7,0);

            // Frame
            const fc = state.design.frameColor;
            const ft = state.design.frameText.toUpperCase();
            if(state.design.frame === 'simple') {
                ctx.strokeStyle = fc; ctx.lineWidth = 20; ctx.strokeRect(40,40,size-80,size-80);
            } else if(state.design.frame === 'bottom') {
                ctx.fillStyle = fc; ctx.fillRect(0,size-120,size,120);
                ctx.fillStyle = "#ffffff"; ctx.font = "bold 60px Space Grotesk"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(ft, size/2, size-60);
            } else if(state.design.frame === 'bubble') {
                ctx.fillStyle = fc; ctx.beginPath(); ctx.roundRect(100,20,size-200,100,50);
                ctx.moveTo(size/2-20,120); ctx.lineTo(size/2,140); ctx.lineTo(size/2+20,120); ctx.fill();
                ctx.fillStyle = "#ffffff"; ctx.font = "bold 50px Space Grotesk"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(ft, size/2, 70);
            }

            // Logo
            if(state.design.logo !== 'none') {
                const ls = cellSize * 9;
                const lx = (size-ls)/2; const ly = (size-ls)/2;
                ctx.fillStyle = state.design.bgImage ? '#ffffff' : state.design.bg;
                ctx.beginPath(); ctx.roundRect(lx,ly,ls,ls,25); ctx.fill();
                
                if(state.design.logo === 'custom' && customLogoImg) {
                    ctx.drawImage(customLogoImg, lx+10, ly+10, ls-20, ls-20);
                } else {
                    const d = logoMap[state.design.logo];
                    if(d) {
                        ctx.fillStyle = d.color;
                        ctx.font = `${ls*0.6}px "Font Awesome 6 Brands"`;
                        if(state.design.logo === 'heart') ctx.font = `${ls*0.6}px "Font Awesome 6 Free"`;
                        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(d.icon, size/2, size/2);
                    }
                }
            }
        }

        function downloadCanvas() {
            if (!state.data) return setActionStatus('Inserisci prima un contenuto.', true);
            const size = Number(document.getElementById('export-size').value || 1024);
            const format = document.getElementById('export-format').value || 'png';
            const output = document.createElement('canvas');
            output.width = size;
            output.height = size;
            output.getContext('2d').drawImage(canvas, 0, 0, size, size);
            output.toBlob(blob => {
                if (!blob) return setActionStatus('Esportazione non riuscita.', true);
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a'); a.download = `qr-art-studio-${size}px-${Date.now()}.${format}`; a.href = url;
                document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
                saveCurrentToHistory(false);
                setActionStatus(`File ${format.toUpperCase()} da ${size}px scaricato.`);
            }, `image/${format}`, .92);
        }

        async function copyQRContent() {
            if (!state.data) return setActionStatus('Non c’è ancora un contenuto da copiare.', true);
            try {
                await navigator.clipboard.writeText(state.data);
                setActionStatus('Contenuto copiato negli appunti.');
            } catch {
                setActionStatus('Il browser non consente la copia automatica.', true);
            }
        }

        function getHistory() {
            try { return JSON.parse(localStorage.getItem('qr-art-history') || '[]'); }
            catch { return []; }
        }

        function saveCurrentToHistory(showStatus = true) {
            if (!state.data) return showStatus && setActionStatus('Crea prima un QR da salvare.', true);
            const history = getHistory().filter((item) => item.data !== state.data);
            history.unshift({ type: state.type, data: state.data, savedAt: Date.now() });
            localStorage.setItem('qr-art-history', JSON.stringify(history.slice(0, 8)));
            renderHistory();
            if (showStatus) setActionStatus('QR salvato nella cronologia locale.');
        }

        function loadHistoryItem(index) {
            const item = getHistory()[index];
            if (!item) return;
            state.type = item.type;
            state.data = item.data;
            renderCanvas();
            setActionStatus(`QR ${item.type.toUpperCase()} caricato dalla cronologia.`);
        }

        function removeHistoryItem(index) {
            const history = getHistory();
            history.splice(index, 1);
            localStorage.setItem('qr-art-history', JSON.stringify(history));
            renderHistory();
        }

        function clearHistory() {
            localStorage.removeItem('qr-art-history');
            renderHistory();
            setActionStatus('Cronologia locale svuotata.');
        }

        function renderHistory() {
            const target = document.getElementById('history-list');
            if (!target) return;
            const history = getHistory();
            target.replaceChildren();
            if (!history.length) {
                const empty = document.createElement('p');
                empty.className = 'history-empty';
                empty.textContent = 'Nessun QR salvato.';
                target.appendChild(empty);
                return;
            }
            history.forEach((item, index) => {
                const row = document.createElement('div');
                row.className = 'history-item';
                const open = document.createElement('button');
                open.type = 'button'; open.title = 'Carica QR'; open.innerHTML = '<i class="fa-solid fa-arrow-up-right-from-square"></i>';
                open.addEventListener('click', () => loadHistoryItem(index));
                const text = document.createElement('div');
                const type = document.createElement('strong'); type.textContent = item.type;
                const data = document.createElement('span'); data.textContent = item.data;
                text.append(type, data);
                const remove = document.createElement('button');
                remove.type = 'button'; remove.className = 'history-remove'; remove.title = 'Rimuovi'; remove.innerHTML = '<i class="fa-solid fa-xmark"></i>';
                remove.addEventListener('click', () => removeHistoryItem(index));
                row.append(open, text, remove);
                target.appendChild(row);
            });
        }
    

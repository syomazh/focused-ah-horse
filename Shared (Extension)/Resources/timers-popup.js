/*
 * Timers, in the popup: a clock beside every item that can be hidden, and a
 * row in the table at the top for the whole site. See timers.js for how they
 * are stored and applied. Works beside popup.js and only reads its page.
 */
document.addEventListener('DOMContentLoaded', function () {
    const TEXT = {
        siteName: 'Back to the stable',
        siteTitle: 'Block the whole site after a time',
        siteBefore: 'Block the site after',
        itemBefore: 'Hide after',
        up: 'Time’s up',
        left: minutes => `${minutes} min left`,
        locked: 'The stable is locked, so you can only make this shorter.',
        lockedItem: 'The stable is locked',
        updated: 'This horse was updated. Restart it to finish.',
        restart: 'Restart',
    };
    const CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
    const MAX_MINUTES = 1440;

    let site = null;
    let platform = null;
    let host = '';
    let rules = {};
    let picks = [];
    let use = null;
    let locked = false;
    let editor = null; // { key, el }
    let siteCard = null;

    const selectorOf = p => (typeof p === 'string' ? p : p.selector);

    function today() {
        const d = new Date();
        const two = n => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
    }
    const usedSeconds = () => (use && use.day === today() ? use.seconds : 0);

    // A timer's key is ['site'], ['items', name] or ['picks', selector].
    const get = key => (key.length === 1 ? rules.site : (rules[key[0]] || {})[key[1]]) || 0;

    function set(key, minutes, name) {
        const next = { site: rules.site || 0, items: { ...rules.items }, picks: { ...rules.picks }, names: { ...rules.names } };
        if (key.length === 1) next.site = minutes;
        else if (minutes) next[key[0]][key[1]] = minutes;
        else delete next[key[0]][key[1]];
        // The page can't see the popup's labels, so keep the names it may need.
        if (key[0] === 'items') {
            if (minutes) next.names[key[1]] = name;
            else delete next.names[key[1]];
        }
        rules = next;
        const empty = !next.site && !Object.keys(next.items).length && !Object.keys(next.picks).length;
        const storageKey = `${site}Timers`;
        if (empty) chrome.storage.sync.remove(storageKey);
        else chrome.storage.sync.set({ [storageKey]: next });
        refresh();
    }

    // For the lock (hasSomethingToLock in popup.js).
    window.siteHasTimers = () => !!rules.site || Object.keys(rules.items || {}).length > 0 || Object.keys(rules.picks || {}).length > 0;

    function stateText(key) {
        const minutes = get(key);
        if (!minutes) return '';
        const left = Math.ceil(minutes - usedSeconds() / 60);
        if (left <= 0) return TEXT.up;
        return left < minutes ? TEXT.left(left) : `${minutes} min`;
    }

    // --- The editor: one at a time ---

    function closeEditor() {
        if (!editor) return;
        editor.el.remove();
        editor.button.setAttribute('aria-expanded', 'false');
        editor.button.classList.remove('is-editing');
        editor = null;
    }

    function openEditor(key, button, place, beforeSet) {
        const again = editor && editor.button === button;
        closeEditor();
        if (again) return;

        const current = get(key);
        const held = locked && current > 0;
        const el = document.createElement('div');
        el.className = 'feature-panel timer-editor';

        const line = document.createElement('div');
        line.className = 'feature-panel-line';
        const input = document.createElement('input');
        input.type = 'number';
        input.inputMode = 'numeric';
        input.min = '1';
        input.max = String(held ? current : MAX_MINUTES);
        input.value = String(current || (key[0] === 'site' ? 20 : 10));
        input.className = 'shadcn-input compact-seconds-input timer-minutes';
        input.setAttribute('aria-label', `${key[0] === 'site' ? TEXT.siteBefore : TEXT.itemBefore} this many minutes a day`);
        line.append(key[0] === 'site' ? TEXT.siteBefore : TEXT.itemBefore, input, 'min a day');

        const note = document.createElement('p');
        note.className = 'timer-note';
        const describe = () => {
            const used = Math.floor(usedSeconds() / 60);
            note.textContent = held ? TEXT.locked
                : `${window.siteHasTimers() ? `${used} min used on ${host} today. ` : 'Counting starts when you set it. '}Starts over at midnight.`;
        };
        describe();

        const actions = document.createElement('div');
        actions.className = 'feature-panel-actions';
        if (current && !held) {
            const off = document.createElement('button');
            off.type = 'button';
            off.className = 'feature-panel-off';
            off.textContent = 'Turn off';
            off.addEventListener('click', () => { closeEditor(); set(key, 0); button.focus(); });
            actions.append(off);
        }
        const done = document.createElement('button');
        done.type = 'button';
        done.className = 'feature-panel-done';
        done.textContent = 'Set';
        const commit = () => {
            const minutes = Math.round(Number(input.value));
            if (!(minutes >= 1 && minutes <= Number(input.max))) {
                input.classList.add('is-invalid');
                input.focus();
                input.select();
                return;
            }
            closeEditor();
            set(key, minutes, button.timerName);
            if (beforeSet) beforeSet();
        };
        done.addEventListener('click', commit);
        input.addEventListener('input', () => input.classList.remove('is-invalid'));
        input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); commit(); } });
        actions.append(done);

        el.append(line, note, actions);
        place(el);
        editor = { button, el, describe };
        button.setAttribute('aria-expanded', 'true');
        button.classList.add('is-editing');
        input.focus();
        input.select();
        el.scrollIntoView({ block: 'nearest' });
    }

    // --- Clocks beside the items ---

    // find() looks the row up again: popup.js redraws the list of picks whenever it changes.
    function makeClock(key, name, find, place) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'timer-btn';
        button.setAttribute('aria-expanded', 'false');
        button.timerKey = key;
        button.timerName = name;
        const isHidden = toggle => (toggle.tagName === 'BUTTON' ? toggle.getAttribute('data-state') !== 'On' : toggle.checked);
        button.addEventListener('click', e => {
            e.stopPropagation();
            openEditor(key, button, place, () => {
                // Ticked means always hidden, so a timer unticks it. The thumbnails
                // button steps through its states, hence the loop.
                const { row, toggle } = find();
                if (!toggle || row.classList.contains('lock-protected')) return;
                for (let i = 0; i < 4 && isHidden(toggle); i++) toggle.click();
            });
        });
        return button;
    }

    function paintClock(button) {
        const text = stateText(button.timerKey);
        const row = button.closest('.a-toggle');
        const blocked = !!row && row.classList.contains('lock-protected');
        button.classList.toggle('is-set', !!text);
        if (text) button.textContent = text;
        else button.innerHTML = CLOCK;
        button.disabled = blocked;
        button.title = blocked ? TEXT.lockedItem : text ? `Hides after ${get(button.timerKey)} min a day` : 'Hide after a time';
        button.setAttribute('aria-label', `Timer for ${button.timerName}${text ? `: ${text}` : ''}`);
    }

    function addItemClocks() {
        if (!platform) return;
        elementsThatCanBeHidden.filter(item => item.startsWith(platform)).forEach(item => {
            // This one colours ads instead of hiding something.
            if (item === 'googleBackground') return;
            const toggle = document.getElementById(item + 'Toggle');
            const row = toggle && toggle.closest('.a-toggle');
            if (!row || row.querySelector('.timer-btn')) return;
            const label = row.querySelector('label');
            row.classList.add('has-timer-btn');
            row.append(makeClock(['items', item], label ? label.textContent.trim() : item, () => ({ row, toggle }), el => row.append(el)));
        });
    }

    function addPickClocks() {
        const list = document.getElementById((platform || 'generic') + 'CustomElements');
        if (!list) return;
        const saved = new Set(picks.map(selectorOf));
        list.querySelectorAll('.custom-element').forEach(row => {
            const label = row.querySelector('label');
            const toggle = row.querySelector('input[type="checkbox"]');
            const buttons = row.querySelector('.custom-element-buttons');
            if (!label || !toggle || !buttons || row.querySelector('.timer-btn')) return;
            // One that lives only in this visit has nowhere to keep a timer.
            if (!saved.has(label.title)) return;
            const find = () => {
                const now = Array.from(list.querySelectorAll('.custom-element')).find(r => r.querySelector('label').title === label.title);
                return { row: now, toggle: now && now.querySelector('input[type="checkbox"]') };
            };
            buttons.prepend(makeClock(['picks', label.title], label.textContent, find, el => row.after(el)));
        });
    }

    // --- The whole site: a row in the table at the top ---

    function addSiteCard() {
        const grid = document.querySelector('.feature-cards');
        const panels = document.querySelector('.feature-panels');
        if (siteCard || !grid || !panels) return;
        siteCard = document.createElement('button');
        siteCard.type = 'button';
        siteCard.className = 'feature-card';
        siteCard.dataset.feature = 'timer';
        siteCard.title = TEXT.siteTitle;
        siteCard.setAttribute('aria-expanded', 'false');
        siteCard.innerHTML = `<span class="feature-card-name">${TEXT.siteName}</span><span class="feature-card-foot"><span class="feature-card-state">Off</span><span class="feature-tile">${CLOCK}</span></span>`;
        siteCard.addEventListener('click', () => {
            panels.querySelectorAll('.feature-panel:not([hidden]):not(.timer-editor) .feature-panel-done').forEach(b => b.click());
            openEditor(['site'], siteCard, el => panels.append(el));
        });
        grid.addEventListener('click', e => { if (!siteCard.contains(e.target)) closeEditor(); });
        grid.append(siteCard);
    }

    function refresh() {
        // Gone with a redrawn list of picks
        if (editor && !editor.el.isConnected) editor = null;
        addItemClocks();
        addPickClocks();
        addSiteCard();
        document.querySelectorAll('.timer-btn').forEach(paintClock);
        if (siteCard) {
            const text = stateText(['site']);
            siteCard.classList.toggle('is-on', !!text);
            siteCard.querySelector('.feature-card-state').textContent = text || 'Off';
        }
        if (editor) editor.describe();
    }

    /** Keep a pick's timer when its selector is edited; drop it when the pick is removed. */
    function followPicks(before, after) {
        const timed = Object.keys(rules.picks || {});
        if (!timed.length) return;
        const next = { ...rules.picks };
        const now = new Set(after.map(selectorOf));
        before.map(selectorOf).forEach((selector, i) => {
            if (!next[selector] || now.has(selector)) return;
            const edited = before.length === after.length && selectorOf(after[i]);
            if (edited) next[edited] = next[selector];
            delete next[selector];
        });
        if (Object.keys(next).join('\n') === timed.join('\n')) return;
        rules = { ...rules, picks: next };
        chrome.storage.sync.set({ [`${site}Timers`]: rules });
    }

    /*
     * Loaded from a folder, the browser reads this popup from disk every time
     * but keeps running the old page scripts until the extension restarts, so
     * a new timer would look fine and do nothing. Raise the version in
     * manifest.json with every change and this notices.
     */
    function offerRestart() {
        fetch(chrome.runtime.getURL('manifest.json')).then(r => r.json()).then(onDisk => {
            const scroll = document.querySelector('.popup-main-scroll');
            if (onDisk.version === chrome.runtime.getManifest().version || !scroll) return;
            const note = document.createElement('div');
            note.className = 'page-needs-reload timer-stale';
            note.setAttribute('role', 'status');
            const text = document.createElement('p');
            text.textContent = TEXT.updated;
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = TEXT.restart;
            button.addEventListener('click', () => chrome.runtime.reload());
            note.append(text, button);
            scroll.prepend(note);
        }).catch(() => { /* nothing to offer */ });
    }

    function start(url) {
        const parsed = new URL(url);
        if (!/^https?:$/.test(parsed.protocol)) return;
        platform = Object.keys(platformHostnames).find(p => platformHostnames[p].includes(parsed.hostname)) || null;
        site = platform || parsed.hostname;
        host = parsed.hostname.replace(/^www\./, '');
        const useKey = `timerUse:${site}`;
        offerRestart();
        const keys = { rules: `${site}Timers`, picks: `${site}CustomHiddenElements`, lock: `${site}SettingsLocked` };

        chrome.storage.sync.get(Object.values(keys), synced => {
            chrome.storage.local.get(useKey, local => {
                rules = synced[keys.rules] || {};
                picks = Array.isArray(synced[keys.picks]) ? synced[keys.picks] : [];
                locked = synced[keys.lock] === true;
                use = local[useKey] || null;
                refresh();
                // popup.js redraws the list of picks, builds the table and marks
                // locked rows in its own time, so follow along.
                let queued = false;
                new MutationObserver(records => {
                    const ours = records.every(r => r.target.closest && r.target.closest('.timer-btn, .timer-editor, [data-feature="timer"]'));
                    if (ours || queued) return;
                    queued = true;
                    requestAnimationFrame(() => { queued = false; refresh(); });
                }).observe(document.querySelector('.toggle-wrapper'), { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
            });
        });

        chrome.storage.onChanged.addListener((changes, area) => {
            if (area === 'local' && changes[useKey]) use = changes[useKey].newValue || null;
            else if (area === 'sync') {
                if (changes[keys.lock]) { locked = changes[keys.lock].newValue === true; closeEditor(); }
                if (changes[keys.rules]) rules = changes[keys.rules].newValue || {};
                if (changes[keys.picks]) {
                    const before = picks;
                    picks = Array.isArray(changes[keys.picks].newValue) ? changes[keys.picks].newValue : [];
                    followPicks(before, picks);
                }
            } else return;
            refresh();
        });
    }

    chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
        if (chrome.runtime.lastError || !tabs || !tabs[0] || !tabs[0].url) return;
        try { start(tabs[0].url); } catch (e) { /* not a website */ }
    });
});

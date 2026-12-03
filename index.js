/*
 * Character Maker — edit or create any character / persona field with an LLM,
 * review the changes in a mini-chat, refine, then apply.
 */

const MODULE = 'characterMaker';
const LOG = '[Character Maker]';

// --------------------------------------------------------------------------------------------
// Fields
// --------------------------------------------------------------------------------------------

/** Field definitions. `id` = textarea id in SillyTavern. */
const FIELDS = {
    description_textarea: {
        label: 'Description',
        guide: `This is the main character definition (sent to the model every turn). It may contain appearance, background, personality, abilities, relationships, speech style, likes/dislikes, etc. Keep whatever structure the original uses (headings, brackets, lists, prose). Be concrete and specific; avoid vague filler adjectives.`,
    },
    personality_textarea: {
        label: 'Personality summary',
        guide: `This is a short personality summary (a few sentences or a comma-separated trait list). Keep it compact; the full detail belongs in the Description.`,
    },
    scenario_pole: {
        label: 'Scenario',
        guide: `This describes the current situation / setting in which the roleplay starts: where, when, what is going on, and how {{char}} and {{user}} are related right now. Keep it short (a paragraph or two).`,
    },
    firstmessage_textarea: {
        label: 'First message',
        guide: `This is the opening roleplay message written by {{char}} (or the narrator) that starts the chat. Write it as roleplay prose: actions/narration and dialogue in the same style as the original. Set the scene and give {{user}} something to respond to. NEVER write {{user}}'s actions, words, thoughts or feelings — end on a hook for {{user}}.`,
    },
    alternate_greeting: {
        label: 'Alternate greeting',
        guide: `This is an alternate opening message (another possible first message). Same rules as the first message: roleplay prose by {{char}}/narrator, sets a scene, NEVER writes {{user}}'s actions, words, thoughts or feelings, ends on a hook.`,
    },
    mes_example_textarea: {
        label: 'Examples of dialogue',
        guide: `These are example dialogues that teach the model {{char}}'s voice. Format strictly: each example starts with a line "<START>", followed by lines "{{user}}: ..." and "{{char}}: ...". Focus on {{char}}'s speech style and mannerisms.`,
    },
    creator_notes_textarea: {
        label: "Creator's notes",
        guide: `These are notes for humans (usage tips, recommended settings, author notes). They are NOT sent to the model. Write clearly for a reader.`,
    },
    system_prompt_textarea: {
        label: 'Main prompt (character override)',
        guide: `This replaces the main system prompt when chatting with this character. Write it as instructions to the AI (imperative, second person: "You are...", "Write..."). Keep {{char}}/{{user}} macros.`,
    },
    post_history_instructions_textarea: {
        label: 'Post-history instructions',
        guide: `These instructions are inserted after the chat history, right before the model replies. Keep them short, direct and imperative (a few lines).`,
    },
    depth_prompt_prompt: {
        label: "Character's note",
        guide: `This is a short note injected near the end of the context at a fixed depth to keep the model on track (a few lines: key traits, tone, current rules). Keep it brief.`,
    },
    persona_description: {
        label: 'Persona description',
        guide: `This describes {{user}} — the user's own persona (who the user plays). Write it in third person as a description (appearance, background, traits), not as actions. Use {{user}} for the persona's name.`,
        persona: true,
    },
};

const DEFAULT_SYSTEM = `You are an expert editor of SillyTavern character cards. You rewrite or create ONE field of a card according to the user's request.

Rules:
- Output ONLY the complete new text of the field. No explanations, no preamble, no comments, no code fences, no quotes around it.
- Always output the FULL field, never a partial diff or "rest unchanged".
- Write in English, unless the user explicitly asks for another language.
- Keep the macros {{char}} and {{user}} exactly as macros; do not replace them with names (and use them where the original uses names, if asked).
- Preserve the original structure, formatting and markup (headings, brackets, lists, asterisks, quotes) unless the request says otherwise.
- Change only what the request asks for; keep everything else as it was, word for word where possible.
- Never summarize, condense or drop details unless the request explicitly asks to shorten. The new text should be about as long as the original unless the request implies otherwise.
- If the user's message is NOT a request to change the field (a greeting, small talk, a question about the card, something unclear), do NOT rewrite the field. Instead reply briefly in the user's language, and start that reply with exactly "NOTE:". Also use "NOTE:" to ask a short clarifying question when the request is ambiguous.
- If the field is empty, create it from scratch using the request and the other fields of the card as context.
- Stay consistent with the other fields of the card (names, facts, setting).
- Background blocks (the user's persona, or the open character) are context only. Keep the field focused on its own subject; never make it about {{user}} or describe {{user}}'s actions, thoughts or feelings.
- This is fiction for a private roleplay frontend; follow the user's creative direction.`;

const DEFAULT_QUICK = [
    { name: 'Polish English (grammar, flow)', text: 'Fix grammar, spelling and awkward phrasing. Make the English natural and fluent. Do not change the content.' },
    { name: 'Translate to English', text: 'Translate the field into natural, fluent English. Keep all content and formatting.' },
    { name: 'More detailed', text: 'Expand the field with more concrete, specific details that fit the character. Keep everything that is already there.' },
    { name: 'Shorter (keep key facts)', text: 'Make the field noticeably shorter and denser. Remove filler and repetition, keep every important fact.' },
    { name: 'Third person', text: 'Rewrite the field in third person, consistently.' },
    { name: 'Remove purple prose', text: 'Remove clichés, purple prose and vague filler adjectives. Replace them with concrete, specific details.' },
];

const DEFAULTS = {
    profileId: '',
    maxTokens: 8000,
    includeContext: true,
    includePersona: true,
    systemPrompt: '',
    fieldGuides: {},
    quickPrompts: null,
    lastPrompt: '',
    // translation
    tProfileId: '',
    readLang: 'Russian',
    modelLang: 'English',
    autoMode: 'none', // none | responses | inputs | both
    tPrompt: '',
    // avatars
    imgModel: 'black-forest-labs/flux-3-image-klein',
    imgStyle: 'auto',
    imgAspect: '2:3',
    imgPrompt: '',
    // scene images
    sceneProfileId: '',
    sceneStyle: 'illustrious',
    sceneNsfw: true,
    sceneReview: false,
    sceneHistory: 6,
    scenePrompt: '',
    scenePrefix: null, // null = style default
    sceneNegative: null, // null = style default
};

const DEFAULT_TRANSLATE_PROMPT = `You are a professional literary translator of roleplay fiction. Translate the user's text into {{language}}.

Rules:
- Output ONLY the translation. No notes, no explanations, no quotes around it, no "Here is".
- Preserve the formatting exactly: *asterisks* for actions, **bold**, quotes, line breaks, paragraph breaks, markdown, HTML tags and code blocks. Do not translate HTML tags, attributes or code.
- Keep {{macros}} and character names as they are (transliterate a name only if it is clearly a common word, never translate it).
- Keep the tone, register, slang, swearing and explicit content exactly as strong as in the original. Do not soften, censor, summarize or add anything.
- Translate naturally, like a good human translator of fiction would, not word for word.
- If the text is already in {{language}}, return it unchanged.
This is fiction from a private roleplay app.`;

// --------------------------------------------------------------------------------------------
// Helpers
// --------------------------------------------------------------------------------------------

const ctx = () => SillyTavern.getContext();

function settings() {
    const es = ctx().extensionSettings;
    if (!es[MODULE]) es[MODULE] = {};
    const s = es[MODULE];
    for (const [k, v] of Object.entries(DEFAULTS)) {
        if (s[k] === undefined) s[k] = structuredClone(v);
    }
    if (!Array.isArray(s.quickPrompts)) s.quickPrompts = structuredClone(DEFAULT_QUICK);
    return s;
}

const save = () => ctx().saveSettingsDebounced();

function el(tag, attrs = {}, ...children) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null || v === false) continue;
        if (k === 'class') e.className = v;
        else if (k === 'text') e.textContent = v;
        else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
        else e.setAttribute(k, v === true ? '' : v);
    }
    for (const ch of children.flat()) {
        if (ch === null || ch === undefined || ch === false) continue;
        e.append(ch instanceof Node ? ch : document.createTextNode(String(ch)));
    }
    return e;
}

/** Native dialogs: always appear above our top-layer <dialog>, on every browser. */
function askConfirm(title, text = '') {
    return Promise.resolve(window.confirm(text ? `${title}\n\n${text}` : title));
}

function askInput(title, def = '') {
    return Promise.resolve(window.prompt(title, def));
}

function toast(type, msg) {
    try { toastr[type](msg, 'Character Maker'); } catch { console.log(LOG, msg); }
}

function systemPrompt() {
    const s = settings();
    return (s.systemPrompt && s.systemPrompt.trim()) ? s.systemPrompt : DEFAULT_SYSTEM;
}

function fieldGuide(key) {
    const s = settings();
    const custom = s.fieldGuides?.[key];
    return (custom && custom.trim()) ? custom : FIELDS[key].guide;
}

function profiles() {
    return ctx().extensionSettings?.connectionManager?.profiles ?? [];
}

/** Clean the model output: drop reasoning blocks, code fences, wrapper quotes. */
function cleanOutput(text) {
    let t = String(text ?? '');
    t = t.replace(/<(think|thinking|reasoning)>[\s\S]*?<\/\1>/gi, '');
    t = t.trim();
    const fence = t.match(/^```[\w-]*\n([\s\S]*?)\n```$/);
    if (fence) t = fence[1];
    return t.trim();
}

async function countTokens(text) {
    try { return await ctx().getTokenCountAsync(text); } catch { return Math.round(text.length / 4); }
}

// --------------------------------------------------------------------------------------------
// Card context
// --------------------------------------------------------------------------------------------

function val(id) {
    return document.getElementById(id)?.value ?? '';
}

function cardContext(excludeKey, target) {
    const lines = [];
    const add = (label, text) => {
        if (!text || !text.trim()) return;
        lines.push(`### ${label}\n${text.trim()}`);
    };

    const c = ctx();
    if (FIELDS[excludeKey]?.persona) {
        add('Persona name ({{user}})', c.name1);
        // The open character, for consistency only — the persona stays the subject.
        if (settings().includePersona && charName()) {
            const desc = val('description_textarea');
            lines.push([
                '### Background only — the character the user is currently playing with ({{char}})',
                'Use this ONLY to keep the persona consistent with this character (relationship, setting, names).',
                'Do not describe this character in the persona field.',
                `Name: ${charName()}`,
                desc ? (desc.length > 4000 ? desc.slice(0, 4000) + '\n[...]' : desc) : '',
            ].filter(Boolean).join('\n'));
        }
        return lines.join('\n\n');
    }

    add('Character name', val('character_name_pole'));
    for (const [id, def] of Object.entries(FIELDS)) {
        if (def.persona || id === 'alternate_greeting') continue;
        if (id === excludeKey) continue;
        if (id === 'creator_notes_textarea') continue;
        let text = val(id);
        if (id === 'firstmessage_textarea' && text.length > 3000) text = text.slice(0, 3000) + '\n[...]';
        add(def.label, text);
    }
    if (settings().includePersona) {
        const personaDesc = (c.powerUserSettings?.persona_description ?? val('persona_description') ?? '').trim();
        if (c.name1 || personaDesc) {
            lines.push([
                '### Background only — the user\'s persona ({{user}})',
                'This is who the user plays. Use it ONLY so the field stays consistent with {{user}} (names, relationship, how {{char}} treats {{user}}, physical scale).',
                'The field you write is about {{char}}, not {{user}}: do not shift the focus to {{user}}, do not describe {{user}}\'s appearance, feelings, thoughts or actions, and do not copy persona details into the field unless the request asks for it.',
                `Name: ${c.name1 || '(unnamed)'}`,
                personaDesc ? (personaDesc.length > 3000 ? personaDesc.slice(0, 3000) + '\n[...]' : personaDesc) : '',
            ].filter(Boolean).join('\n'));
        }
    }
    if (excludeKey === 'alternate_greeting') {
        const others = [...document.querySelectorAll('.alternate_greeting_text')]
            .filter(t => t !== target)
            .map((t, i) => `(#${i + 1}) ${t.value.slice(0, 600)}${t.value.length > 600 ? ' [...]' : ''}`)
            .filter(x => x.trim().length > 5);
        if (others.length) add('Other alternate greetings (avoid repeating their setups)', others.join('\n'));
    }
    return lines.join('\n\n');
}

function charName() {
    return val('character_name_pole').trim();
}

// --------------------------------------------------------------------------------------------
// LLM
// --------------------------------------------------------------------------------------------

/**
 * Sends the conversation to the selected profile. Streams when possible so the user sees
 * progress; falls back to a plain request (and then to a request without the profile's
 * preset) if the provider rejects it.
 * @param {Array} messages
 * @param {AbortSignal} signal
 * @param {(text: string, reasoning: string) => void} [onProgress]
 * @param {number} [minTokens] response budget needed for this field
 */
async function callModel(messages, signal, onProgress, minTokens = 0, profileId = null) {
    const s = settings();
    const c = ctx();
    const Svc = c.ConnectionManagerRequestService;
    const pid = profileId || s.profileId;
    if (!pid) throw new Error('Choose a connection profile in Extensions → Character Maker.');
    if (!profiles().some(p => p.id === pid)) throw new Error('The selected connection profile no longer exists. Choose another one in Extensions → Character Maker.');
    if (!Svc) throw new Error('Connection Manager is not available.');

    const maxTokens = Math.min(64000, Math.max(Number(s.maxTokens) || 6000, minTokens));
    const base = { signal, extractData: true, includePreset: true, includeInstruct: true };

    const attempts = [
        { ...base, stream: true },
        { ...base, stream: false },
        { ...base, stream: false, includePreset: false },
    ];
    let lastErr;
    for (const opts of attempts) {
        try {
            const res = await Svc.sendRequest(pid, messages, maxTokens, opts);
            let content = '';
            if (typeof res === 'function') {
                for await (const chunk of res()) {
                    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
                    content = chunk?.text ?? content;
                    onProgress?.(content, chunk?.state?.reasoning ?? '');
                }
            } else {
                content = typeof res === 'string' ? res : (res?.content ?? '');
            }
            const out = cleanOutput(content);
            if (!out) throw new Error('The model returned an empty answer (it may have spent all tokens on reasoning — raise Max tokens).');
            return out;
        } catch (err) {
            if (signal?.aborted || err?.name === 'AbortError') throw err;
            lastErr = err;
            console.warn(LOG, `Request failed (stream=${opts.stream}, preset=${opts.includePreset}), trying the next way:`, err);
        }
    }
    throw lastErr;
}

// --------------------------------------------------------------------------------------------
// Diff (word level, LCS)
// --------------------------------------------------------------------------------------------

function tokenizeDiff(text) {
    return String(text).match(/\s+|[^\s]+/g) ?? [];
}

/** Returns [{type:'eq'|'add'|'del', text}] */
function diff(a, b) {
    let A = tokenizeDiff(a);
    let B = tokenizeDiff(b);
    let unit = 'word';
    if (A.length * B.length > 6_000_000) {
        A = String(a).split(/(?<=\n)/);
        B = String(b).split(/(?<=\n)/);
        unit = 'line';
        if (A.length * B.length > 6_000_000) return null;
    }
    // trim common prefix/suffix
    let pre = 0;
    while (pre < A.length && pre < B.length && A[pre] === B[pre]) pre++;
    let suf = 0;
    while (suf < A.length - pre && suf < B.length - pre && A[A.length - 1 - suf] === B[B.length - 1 - suf]) suf++;
    const a2 = A.slice(pre, A.length - suf);
    const b2 = B.slice(pre, B.length - suf);
    const n = a2.length, m = b2.length;
    const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) {
        for (let j = m - 1; j >= 0; j--) {
            dp[i][j] = a2[i] === b2[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
    }
    const out = [];
    const push = (type, text) => {
        const last = out[out.length - 1];
        if (last && last.type === type) last.text += text; else out.push({ type, text });
    };
    if (pre) push('eq', A.slice(0, pre).join(''));
    let i = 0, j = 0;
    while (i < n && j < m) {
        if (a2[i] === b2[j]) { push('eq', a2[i]); i++; j++; }
        else if (dp[i + 1][j] >= dp[i][j + 1]) { push('del', a2[i]); i++; }
        else { push('add', b2[j]); j++; }
    }
    while (i < n) push('del', a2[i++]);
    while (j < m) push('add', b2[j++]);
    if (suf) push('eq', A.slice(A.length - suf).join(''));
    out.unit = unit;
    return out;
}

function renderDiff(oldText, newText) {
    const wrap = el('div', { class: 'cm-diff' });
    if (!oldText.trim()) {
        wrap.append(el('div', { class: 'cm-muted', text: 'The field was empty — everything is new.' }));
        return wrap;
    }
    const d = diff(oldText, newText);
    if (!d) {
        wrap.append(el('div', { class: 'cm-muted', text: 'The texts are too long to compare.' }));
        return wrap;
    }
    let added = 0, removed = 0;
    for (const part of d) {
        if (part.type === 'eq') wrap.append(el('span', { text: part.text }));
        else if (part.type === 'add') { wrap.append(el('ins', { text: part.text })); added += part.text.trim() ? 1 : 0; }
        else { wrap.append(el('del', { text: part.text })); removed += part.text.trim() ? 1 : 0; }
    }
    if (!added && !removed) {
        wrap.replaceChildren(el('div', { class: 'cm-muted', text: 'No changes.' }));
    }
    return wrap;
}

// --------------------------------------------------------------------------------------------
// Undo memory (per session)
// --------------------------------------------------------------------------------------------

const backups = new WeakMap(); // textarea -> previous text (last apply)

function applyToField(target, text) {
    if (!document.body.contains(target)) {
        throw new Error('The field is no longer on screen (the editor was closed or another character was opened). Copy the text instead.');
    }
    backups.set(target, target.value);
    target.value = text;
    target.dispatchEvent(new Event('input', { bubbles: true }));
    target.dispatchEvent(new Event('change', { bubbles: true }));
    try { window.jQuery?.(target).trigger('input'); } catch { /* already dispatched natively */ }
}

// --------------------------------------------------------------------------------------------
// Modal
// --------------------------------------------------------------------------------------------

let openModal = null;

function closeModal() {
    if (!openModal) return;
    openModal.abort?.abort();
    try { openModal.root.close(); } catch { /* already closed */ }
    openModal.root.remove();
    openModal = null;
}

function startSession(key, target) {
    closeModal();
    const s = settings();
    const def = FIELDS[key];
    const original = target.value;
    const createMode = !original.trim();
    const state = {
        key, target, original,
        messages: [],
        latest: null,
        abort: null,
        busy: false,
    };

    // ---------- layout
    const title = el('div', { class: 'cm-title' },
        el('i', { class: 'fa-solid fa-wand-magic-sparkles' }),
        el('span', { text: ` ${createMode ? 'Create' : 'Edit'}: ${def.label}` }),
        !def.persona && charName() ? el('span', { class: 'cm-sub', text: ` — ${charName()}` }) : null,
    );
    const closeBtn = el('div', { class: 'cm-icon-btn fa-solid fa-xmark', title: 'Close (Esc)', onclick: () => tryClose() });
    const undoBtn = el('div', {
        class: 'menu_button cm-small', title: 'Restore the text that was in the field before your last apply',
        onclick: () => {
            const prev = backups.get(target);
            if (prev === undefined) return;
            applyToField(target, prev);
            backups.delete(target);
            undoBtn.classList.add('cm-hidden');
            toast('info', 'Previous text restored.');
        },
    }, el('i', { class: 'fa-solid fa-rotate-left' }), ' Revert last apply');
    if (backups.get(target) === undefined) undoBtn.classList.add('cm-hidden');

    const header = el('div', { class: 'cm-header' }, title, el('div', { class: 'cm-header-right' }, undoBtn, closeBtn));

    // quick prompts row
    const quickSelect = el('select', { class: 'text_pole cm-quick' });
    const fillQuick = () => {
        quickSelect.replaceChildren(el('option', { value: '', text: '— quick prompts —' }),
            ...s.quickPrompts.map((q, i) => el('option', { value: String(i), text: q.name })));
    };
    fillQuick();
    quickSelect.addEventListener('change', () => {
        const q = s.quickPrompts[Number(quickSelect.value)];
        if (q) { input.value = q.text; input.focus(); autoGrow(); }
    });
    const saveQuickBtn = el('div', {
        class: 'cm-icon-btn fa-solid fa-floppy-disk', title: 'Save the current request as a quick prompt',
        onclick: async () => {
            const text = input.value.trim();
            if (!text) return toast('warning', 'Write a request first.');
            const name = await askInput('Name for the quick prompt:', text.slice(0, 40));
            if (!name) return;
            s.quickPrompts.push({ name: String(name), text });
            save(); fillQuick();
            quickSelect.value = String(s.quickPrompts.length - 1);
            toast('success', 'Saved.');
        },
    });
    const delQuickBtn = el('div', {
        class: 'cm-icon-btn fa-solid fa-trash-can', title: 'Delete the selected quick prompt',
        onclick: async () => {
            const i = Number(quickSelect.value);
            if (!quickSelect.value || !s.quickPrompts[i]) return toast('warning', 'Select a quick prompt first.');
            const ok = await askConfirm('Delete quick prompt?', s.quickPrompts[i].name);
            if (!ok) return;
            s.quickPrompts.splice(i, 1);
            save(); fillQuick();
        },
    });
    const ctxBox = el('label', { class: 'checkbox_label cm-ctx', title: 'Send the other fields of the card so the edit stays consistent' },
        el('input', { type: 'checkbox', ...(s.includeContext ? { checked: true } : {}), onchange: e => { s.includeContext = e.target.checked; save(); } }),
        el('span', { text: 'Card as context' }));
    const personaBox = el('label', { class: 'checkbox_label cm-ctx', title: def.persona ? 'Also send the open character, so the persona fits them' : 'Also send your persona as background, so the card stays consistent with {{user}}' },
        el('input', { type: 'checkbox', ...(s.includePersona ? { checked: true } : {}), onchange: e => { s.includePersona = e.target.checked; save(); } }),
        el('span', { text: def.persona ? 'Character as context' : 'Persona as context' }));
    const toolbar = el('div', { class: 'cm-toolbar' }, quickSelect, saveQuickBtn, delQuickBtn, ctxBox, personaBox);

    // log
    const log = el('div', { class: 'cm-log' });
    log.append(el('div', { class: 'cm-hint' },
        createMode
            ? 'The field is empty. Describe what to create — the model will write it from scratch using the rest of the card.'
            : 'Describe what to change. You will see the result and the changes, then you can refine it with follow-up messages before applying.'));

    // composer
    const input = el('textarea', {
        class: 'text_pole cm-input', rows: '2',
        placeholder: createMode ? 'What should be in this field?' : 'What to change? (Ctrl+Enter to send)',
    });
    const autoGrow = () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 220) + 'px'; };
    input.addEventListener('input', autoGrow);
    input.addEventListener('keydown', e => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); }
    });
    const sendBtn = el('div', { class: 'menu_button cm-send', title: 'Send (Ctrl+Enter)', onclick: () => send() },
        el('i', { class: 'fa-solid fa-paper-plane' }));
    const stopBtn = el('div', { class: 'menu_button cm-send cm-hidden', title: 'Stop', onclick: () => state.abort?.abort() },
        el('i', { class: 'fa-solid fa-stop' }));
    const composer = el('div', { class: 'cm-composer' }, input, sendBtn, stopBtn);

    // footer
    const applyBtn = el('div', { class: 'menu_button cm-apply disabled', onclick: () => apply(state.latest) },
        el('i', { class: 'fa-solid fa-check' }), ' Apply');
    const cancelBtn = el('div', { class: 'menu_button', onclick: () => tryClose() }, 'Close');
    const status = el('div', { class: 'cm-status' });
    const footer = el('div', { class: 'cm-footer' }, status, el('div', { class: 'cm-footer-btns' }, cancelBtn, applyBtn));

    const dialog = el('div', { class: 'cm-dialog' }, header, toolbar, log, composer, footer);
    // A native <dialog> opened with showModal() lives in the browser's top layer, so it also
    // appears above SillyTavern's own popups (e.g. the Alternate Greetings editor).
    const root = el('dialog', { class: 'cm-overlay' }, dialog);
    root.addEventListener('mousedown', e => { if (e.target === root) tryClose(); });
    root.addEventListener('cancel', e => { e.preventDefault(); tryClose(); });
    document.body.append(root);
    root.showModal();

    openModal = { root, abort: null };

    setTimeout(() => input.focus(), 30);

    // ---------- behaviour
    async function tryClose() {
        if (state.busy) { state.abort?.abort(); }
        if (state.latest && !state.applied) {
            const ok = await askConfirm('Close without applying?', 'The generated text will be lost.');
            if (!ok) return;
        }
        closeModal();
    }

    function setBusy(b) {
        state.busy = b;
        sendBtn.classList.toggle('cm-hidden', b);
        stopBtn.classList.toggle('cm-hidden', !b);
        input.disabled = b;
        if (b) status.textContent = 'Generating…';
        status.classList.toggle('cm-working', b);
    }

    function scrollDown() { log.scrollTop = log.scrollHeight; }

    function buildFirstUserMessage(request) {
        const parts = [];
        if (s.includeContext) {
            const cc = cardContext(key, target);
            if (cc) parts.push(`<card_context>\n${cc}\n</card_context>`);
        }
        parts.push(`<field name="${def.label}">\n${original.trim() ? original : '(empty)'}\n</field>`);
        parts.push(`<request>\n${request}\n</request>`);
        parts.push(createMode
            ? `Write the full text of the "${def.label}" field now.`
            : `Rewrite the "${def.label}" field according to the request. Output the full new text of the field only.`);
        return parts.join('\n\n');
    }

    async function send() {
        if (state.busy) return;
        const request = input.value.trim();
        if (!request) { input.focus(); return; }

        if (!state.messages.length) {
            state.messages.push({ role: 'system', content: `${systemPrompt()}\n\nField being edited: ${def.label}\n${fieldGuide(key)}` });
            state.messages.push({ role: 'user', content: buildFirstUserMessage(request) });
            s.lastPrompt = request; save();
        } else {
            state.messages.push({ role: 'user', content: state.latest
                ? `${request}\n\n(Apply this to your last version of the field and output the full new text of the field only — or reply with NOTE: if this is not an edit request.)`
                : `${request}\n\n(Apply this to the original field and output the full new text of the field only — or reply with NOTE: if this is not an edit request.)` });
        }

        log.querySelector('.cm-hint')?.remove();
        log.append(el('div', { class: 'cm-msg cm-user', text: request }));
        input.value = ''; autoGrow();
        const pendingLabel = el('span', { text: ' Waiting for the model…' });
        const pendingText = el('div', { class: 'cm-text cm-stream' });
        const pending = el('div', { class: 'cm-msg cm-bot cm-pending' },
            el('div', {}, el('i', { class: 'fa-solid fa-spinner fa-spin' }), pendingLabel), pendingText);
        log.append(pending); scrollDown();

        const ac = new AbortController();
        state.abort = ac; openModal.abort = ac;
        setBusy(true);
        const started = Date.now();
        const timer = setInterval(() => { status.textContent = `Generating… ${Math.round((Date.now() - started) / 1000)}s`; }, 1000);
        const lastText = state.latest ?? original;
        const need = Math.ceil((await countTokens(lastText)) * 1.5) + 3000;
        let follow = true;
        log.addEventListener('scroll', () => { follow = log.scrollTop + log.clientHeight >= log.scrollHeight - 40; }, { passive: true });
        const onProgress = (text, reasoning) => {
            if (text) {
                pendingLabel.textContent = ` Writing… ${text.length} chars`;
                pendingText.textContent = cleanOutput(text).replace(/^NOTE:\s*/i, '');
            } else if (reasoning) {
                pendingLabel.textContent = ` Thinking… ${reasoning.length} chars`;
            }
            if (follow) scrollDown();
        };
        try {
            const text = await callModel(state.messages, ac.signal, onProgress, need);
            state.messages.push({ role: 'assistant', content: text });
            const note = text.match(/^\s*NOTE:\s*([\s\S]*)$/i);
            if (note) {
                // The model answered conversationally instead of producing a new version.
                pending.replaceWith(el('div', { class: 'cm-msg cm-note', text: note[1].trim() }));
            } else {
                pending.replaceWith(await resultCard(text, state.latest));
                state.latest = text; state.applied = false;
                applyBtn.classList.remove('disabled');
            }
            status.textContent = `Done in ${Math.round((Date.now() - started) / 1000)}s`;
        } catch (err) {
            state.messages.pop(); // remove the failed user turn
            if (state.messages.length === 1) state.messages.length = 0;
            const aborted = ac.signal.aborted || err?.name === 'AbortError';
            pending.replaceWith(el('div', { class: 'cm-msg cm-error', text: aborted ? 'Stopped.' : `Error: ${err?.message || err}` }));
            input.value = request; autoGrow();
            status.textContent = '';
            if (!aborted) console.error(LOG, err);
        } finally {
            clearInterval(timer);
            setBusy(false);
            scrollDown();
            input.focus();
        }
    }

    async function resultCard(text, previous) {
        const tokens = await countTokens(text);
        const oldTokens = await countTokens(original);
        const body = el('div', { class: 'cm-result-body' });
        const tabs = [];
        const tab = (label, title, render) => {
            const t = el('div', { class: 'cm-tab', title, onclick: () => { tabs.forEach(x => x.classList.remove('active')); t.classList.add('active'); body.replaceChildren(render()); } }, label);
            tabs.push(t);
            return t;
        };
        const tabText = tab('Result', 'The new text', () => el('div', { class: 'cm-text', text }));
        const tabPrev = previous !== null ? tab('Changes', 'Compared with the previous version in this chat', () => renderDiff(previous, text)) : null;
        const tabOrig = original.trim() ? tab(previous !== null ? 'vs original' : 'Changes', 'Compared with the text currently in the field', () => renderDiff(original, text)) : null;
        const delta = original.trim() ? ` (${tokens - oldTokens >= 0 ? '+' : ''}${tokens - oldTokens})` : '';
        const meta = el('span', { class: 'cm-meta', text: `${tokens} tokens${delta}` });
        const copyBtn = el('div', {
            class: 'cm-icon-btn fa-solid fa-copy', title: 'Copy',
            onclick: async () => { try { await navigator.clipboard.writeText(text); toast('success', 'Copied.'); } catch { toast('error', 'Clipboard is not available here.'); } },
        });
        const useBtn = el('div', { class: 'menu_button cm-small', title: 'Apply this version to the field', onclick: () => apply(text) },
            el('i', { class: 'fa-solid fa-check' }), ' Use this');
        const head = el('div', { class: 'cm-result-head' }, tabText, tabPrev, tabOrig, meta, el('span', { class: 'cm-grow' }), copyBtn, useBtn);
        const card = el('div', { class: 'cm-msg cm-bot' }, head, body);
        (tabPrev ?? tabOrig ?? tabText).click();
        return card;
    }

    function apply(text) {
        if (!text) return;
        try {
            applyToField(target, text);
            state.applied = true;
            undoBtn.classList.remove('cm-hidden');
            toast('success', `${def.label} updated.`);
            closeModal();
        } catch (err) {
            toast('error', err.message);
        }
    }
}

// --------------------------------------------------------------------------------------------
// Buttons next to fields
// --------------------------------------------------------------------------------------------

const liveButtons = new WeakSet();

/** True if a working Character Maker button already follows this icon. */
function hasLiveButton(icon) {
    const next = icon.nextElementSibling;
    if (!next?.classList?.contains('cm-field-btn')) return false;
    if (liveButtons.has(next)) return true;
    next.remove(); // a dead copy (e.g. cloned from a template) — replace it
    return false;
}

function makeButton(key, getTarget) {
    const btn = el('i', {
        class: 'cm-field-btn fa-solid fa-wand-magic-sparkles right_menu_button interactable',
        title: 'Edit with AI (Character Maker)',
        tabindex: '0',
        onclick: e => {
            e.preventDefault(); e.stopPropagation();
            const t = getTarget();
            if (!t) return toast('error', 'Field not found.');
            if (!FIELDS[key]?.persona && ctx().characterId === undefined && !document.getElementById('character_name_pole')?.value) {
                return toast('warning', 'Open a character first.');
            }
            startSession(key, t);
        },
    });
    liveButtons.add(btn);
    return btn;
}

function injectButtons(root = document) {
    for (const id of Object.keys(FIELDS)) {
        if (id === 'alternate_greeting') continue;
        const icons = root.querySelectorAll(`.editor_maximize[data-for="${id}"]`);
        for (const icon of icons) {
            if (icon.closest('.popup, .template_element')) continue; // expanded-editor copies and templates
            if (hasLiveButton(icon)) continue;
            icon.after(makeButton(id, () => document.getElementById(id)));
        }
    }
    for (const box of root.querySelectorAll('.alternate_greeting')) {
        if (box.closest('.template_element')) continue;
        const icon = box.querySelector('.editor_maximize');
        if (!icon || hasLiveButton(icon)) continue;
        icon.after(makeButton('alternate_greeting', () => box.querySelector('textarea.alternate_greeting_text')));
    }
}

// --------------------------------------------------------------------------------------------
// Translation
// --------------------------------------------------------------------------------------------

function translatePrompt(language) {
    const s = settings();
    const base = (s.tPrompt && s.tPrompt.trim()) ? s.tPrompt : DEFAULT_TRANSLATE_PROMPT;
    return base.replaceAll('{{language}}', language);
}

/** Translate text with the translation profile (falls back to the editor profile). */
async function translateText(text, language, signal) {
    const s = settings();
    if (!text || !text.trim()) return text;
    const need = Math.ceil((await countTokens(text)) * 2.2) + 1500;
    return await callModel([
        { role: 'system', content: translatePrompt(language) },
        { role: 'user', content: text },
    ], signal, null, need, s.tProfileId || s.profileId);
}

const translating = new Set(); // message ids in progress

/** Small fast string hash (cyrb53) — used to tell whether a cached translation is still valid. */
function hash(str) {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) {
        const ch = str.charCodeAt(i);
        h1 = Math.imul(h1 ^ ch, 2654435761);
        h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/** Cached translation of this exact text into this language, if any (stored in the chat file). */
function cachedTranslation(message, text, language) {
    const c = message.extra?.cm_tr_cache;
    if (c && c.lang === language && c.src === hash(text) && typeof c.text === 'string') return c.text;
    return null;
}

function setMesBusy(id, busy) {
    const btn = document.querySelector(`#chat .mes[mesid="${id}"] .cm-mes-translate`);
    if (!btn) return;
    btn.classList.toggle('fa-earth-europe', !busy);
    btn.classList.toggle('fa-spinner', busy);
    btn.classList.toggle('fa-spin', busy);
}

/** Show (or hide) the reading-language translation of a character message. */
async function toggleMessageTranslation(id, { force = false } = {}) {
    const c = ctx();
    const message = c.chat?.[id];
    if (!message || message.is_user || message.is_system) return;
    if (typeof message.extra !== 'object' || !message.extra) message.extra = {};

    if (!force && message.extra.display_text) {
        // back to the original — the translation stays cached for the next tap
        delete message.extra.display_text;
        delete message.extra.cm_translation;
        c.updateMessageBlock(Number(id), message);
        await c.saveChat();
        return;
    }
    const language = settings().readLang;
    const text = c.substituteParams(message.mes, { name2Override: message.name });
    const cached = cachedTranslation(message, text, language);
    if (cached !== null) {
        message.extra.display_text = cached;
        message.extra.cm_translation = true;
        c.updateMessageBlock(Number(id), message);
        await c.saveChat();
        return;
    }
    if (translating.has(id)) return;
    translating.add(id);
    setMesBusy(id, true);
    try {
        const translation = await translateText(text, language);
        // the message may have been swiped/edited meanwhile
        if (c.chat?.[id] !== message || c.substituteParams(message.mes, { name2Override: message.name }) !== text) return;
        message.extra.display_text = translation;
        message.extra.cm_translation = true;
        message.extra.cm_tr_cache = { lang: language, src: hash(text), text: translation };
        c.updateMessageBlock(Number(id), message);
        await c.saveChat();
    } catch (err) {
        console.error(LOG, err);
        toast('error', `Translation failed: ${err?.message || err}`);
    } finally {
        translating.delete(id);
        setMesBusy(id, false);
    }
}

/** Translate the user's outgoing message into the model language (original stays visible). */
async function translateOutgoing(id) {
    const c = ctx();
    const message = c.chat?.[id];
    if (!message || !message.is_user || !message.mes?.trim()) return;
    if (typeof message.extra !== 'object' || !message.extra) message.extra = {};
    try {
        const original = message.mes;
        const translated = await translateText(original, settings().modelLang);
        message.extra.display_text = original;
        message.extra.cm_translation = true;
        message.mes = translated;
        c.updateMessageBlock(Number(id), message);
    } catch (err) {
        console.error(LOG, err);
        toast('error', `Could not translate your message, it was sent as is: ${err?.message || err}`);
    }
}

async function translateInputBox() {
    const ta = document.getElementById('send_textarea');
    if (!ta?.value.trim()) return toast('warning', 'Type a message first.');
    const icon = document.querySelector('#cm_translate_input i');
    icon?.classList.add('fa-spin');
    try {
        ta.value = await translateText(ta.value, settings().modelLang);
        ta.dispatchEvent(new Event('input', { bubbles: true }));
    } catch (err) {
        toast('error', `Translation failed: ${err?.message || err}`);
    } finally {
        icon?.classList.remove('fa-spin');
    }
}

const BTN_HTML = '<div title="Translate with AI (Character Maker)" class="mes_button cm-mes-translate fa-solid fa-earth-europe"></div>';

function addTranslateButtons() {
    // the template, so every newly rendered message gets the button
    for (const box of document.querySelectorAll('#message_template .mes_buttons, #chat .mes .mes_buttons')) {
        if (box.querySelector('.cm-mes-translate')) continue;
        const edit = box.querySelector('.mes_edit');
        if (edit) edit.insertAdjacentHTML('beforebegin', BTN_HTML);
        else box.insertAdjacentHTML('beforeend', BTN_HTML);
    }
}

function addInputMenuItem() {
    const menu = document.getElementById('extensionsMenu');
    if (!menu || document.getElementById('cm_translate_input')) return;
    const item = el('div', { id: 'cm_translate_input', class: 'list-group-item flex-container flexGap5 interactable', tabindex: '0', title: 'Translate the message box with AI' },
        el('i', { class: 'fa-solid fa-earth-europe extensionsMenuExtensionButton' }),
        el('span', { text: 'Translate input (AI)' }));
    item.addEventListener('click', () => { translateInputBox(); });
    menu.append(item);
}

function initTranslation() {
    const c = ctx();
    const { eventSource, event_types: E } = c;
    addTranslateButtons();
    addCutButtons();
    addSceneButtons();
    addInputMenuItem();

    document.addEventListener('click', e => {
        const sceneBtn = e.target.closest?.('.cm-scene-btn');
        if (sceneBtn) {
            e.preventDefault(); e.stopPropagation();
            const sid = sceneBtn.closest('.mes')?.getAttribute('mesid');
            if (sid !== null && sid !== undefined) illustrateMessage(Number(sid));
            return;
        }
        const cutBtn = e.target.closest?.('.cm-cut-below');
        if (cutBtn) {
            e.preventDefault(); e.stopPropagation();
            const mid = cutBtn.closest('.mes')?.getAttribute('mesid');
            if (mid !== null && mid !== undefined) cutBelow(Number(mid));
            return;
        }
        const btn = e.target.closest?.('.cm-mes-translate');
        if (!btn) return;
        e.preventDefault(); e.stopPropagation();
        const id = btn.closest('.mes')?.getAttribute('mesid');
        if (id !== null && id !== undefined) toggleMessageTranslation(Number(id));
    }, true);

    const mode = () => settings().autoMode;
    eventSource.on(E.CHAT_CHANGED, () => setTimeout(() => { addTranslateButtons(); addCutButtons(); addSceneButtons(); }, 50));
    // Fix chats left broken by earlier deletions (runs after Summaryception's own checks; no-op on healthy chats).
    eventSource.on(E.CHAT_CHANGED, () => setTimeout(() => { repairSummaryception().catch(err => console.warn(LOG, err)); }, 2500));
    eventSource.on(E.MESSAGE_DELETED, () => setTimeout(() => { repairSummaryception().catch(err => console.warn(LOG, err)); }, 500));
    eventSource.on(E.CHARACTER_MESSAGE_RENDERED, async id => {
        if (mode() === 'responses' || mode() === 'both') await toggleMessageTranslation(Number(id), { force: true });
    });
    const onUser = async id => {
        if (mode() === 'inputs' || mode() === 'both') await translateOutgoing(Number(id));
    };
    if (typeof eventSource.makeFirst === 'function') eventSource.makeFirst(E.USER_MESSAGE_RENDERED, onUser);
    else eventSource.on(E.USER_MESSAGE_RENDERED, onUser);
    eventSource.on(E.MESSAGE_UPDATED, async id => {
        // an edited message makes our old translation stale
        const m = ctx().chat?.[id];
        if (m && !m.is_user) delete m.extra?.cm_tr_cache;
        if (m?.extra?.cm_translation && !m.is_user) {
            delete m.extra.display_text;
            delete m.extra.cm_translation;
            ctx().updateMessageBlock(Number(id), m);
            if (mode() === 'responses' || mode() === 'both') await toggleMessageTranslation(Number(id), { force: true });
            else await ctx().saveChat();
        }
    });
}

// --------------------------------------------------------------------------------------------
// Delete everything below a message
// --------------------------------------------------------------------------------------------

const CUT_HTML = '<div title="Delete all messages below this one (Character Maker)" class="mes_button cm-cut-below fa-solid fa-scissors"></div>';

function addCutButtons() {
    for (const box of document.querySelectorAll('#message_template .extraMesButtons, #chat .mes .extraMesButtons')) {
        if (box.querySelector('.cm-cut-below')) continue;
        box.insertAdjacentHTML('beforeend', CUT_HTML);
    }
}

/**
 * After messages are deleted, Summaryception can be left with summaries (and hidden "ghost"
 * messages) that reach into the last turns — then the model sees only summaries and no recent
 * messages. This restores its verbatim window: the newest N assistant turns are visible again
 * and the summaries covering them are dropped (they will be re-made when they get old).
 * Returns the number of messages made visible again.
 */
async function repairSummaryception({ quiet = false } = {}) {
    const c = ctx();
    const store = c.chatMetadata?.summaryception;
    const chat = c.chat;
    if (!store || !Array.isArray(store.layers) || !Array.isArray(chat) || !chat.length) return 0;

    const verbatim = Number(c.extensionSettings?.summaryception?.verbatimTurns) || 10;
    const assistant = [];
    for (let i = 0; i < chat.length; i++) {
        const m = chat[i];
        if (!m || m.is_user || !m.mes?.trim()) continue;
        if (m.is_system && !m.extra?.sc_ghosted) continue; // real system / user-hidden messages
        assistant.push(i);
    }
    // First message that must stay verbatim (and everything after it).
    const boundary = assistant.length > verbatim ? assistant[assistant.length - verbatim] : 0;

    const upTo = Number.isInteger(store.summarizedUpTo) ? store.summarizedUpTo : -1;
    const toShow = [];
    for (let i = boundary; i < chat.length; i++) if (chat[i]?.extra?.sc_ghosted) toShow.push(i);
    // Healthy chat: summaries end before the verbatim window and nothing in it is hidden.
    if (upTo < boundary && !toShow.length) return 0;

    // Drop only summaries that lie fully inside the verbatim window. Summaries that straddle the
    // boundary are kept (a little overlap is harmless; losing older events is not). Promoted,
    // deeper-layer summaries are left alone.
    const layer0 = Array.isArray(store.layers[0]) ? store.layers[0] : [];
    const kept = layer0.filter(sn => !sn?.turnRange || sn.turnRange[0] < boundary);
    const dropped = layer0.length - kept.length;
    if (store.layers[0]) store.layers[0] = kept;
    store.summarizedUpTo = Math.min(upTo, boundary - 1);
    store.ghostedIndices = (store.ghostedIndices ?? []).filter(i => i < boundary && i < chat.length);

    for (const i of toShow) delete chat[i].extra.sc_ghosted;
    // Unhide in contiguous runs so user-hidden messages in between are not touched.
    let runStart = null, prev = null;
    const runs = [];
    for (const i of toShow) {
        if (runStart === null) { runStart = i; prev = i; continue; }
        if (i === prev + 1) { prev = i; continue; }
        runs.push([runStart, prev]); runStart = i; prev = i;
    }
    if (runStart !== null) runs.push([runStart, prev]);
    for (const [a, b] of runs) {
        try { await c.executeSlashCommandsWithOptions(a === b ? `/unhide ${a}` : `/unhide ${a}-${b}`, { showOutput: false }); }
        catch (err) { console.warn(LOG, 'unhide failed', err); }
    }

    await c.saveMetadata?.();
    await c.saveChat();
    if (!quiet && (toShow.length || dropped)) {
        toast('info', `Summaryception repaired: ${toShow.length} recent message${toShow.length === 1 ? '' : 's'} visible to the model again${dropped ? `, ${dropped} stale summar${dropped === 1 ? 'y' : 'ies'} removed` : ''}.`);
    }
    return toShow.length;
}

async function cutBelow(id) {
    const c = ctx();
    const chat = c.chat;
    if (!Array.isArray(chat) || !chat[id]) return;
    const stop = document.getElementById('mes_stop');
    if (stop && getComputedStyle(stop).display !== 'none') {
        return toast('warning', 'Wait until the generation finishes.');
    }
    const count = chat.length - 1 - id;
    if (count <= 0) return toast('info', 'There are no messages below this one.');
    const ok = await askConfirm(`Delete ${count} message${count === 1 ? '' : 's'} below this one?`, 'This cannot be undone. The selected message stays.');
    if (!ok) return;

    const keptDate = chat[id]?.send_date;
    chat.length = id + 1; // same truncation SillyTavern's own "Delete messages" mode does
    if (c.chatMetadata) c.chatMetadata.tainted = true;
    await c.saveChat();
    await c.eventSource.emit(c.event_types.MESSAGE_DELETED, chat.length);
    // Restore Summaryception's verbatim window (otherwise the last messages stay hidden).
    await repairSummaryception({ quiet: true });
    // Reloading the chat fires CHAT_CHANGED: CharMemory moves its extraction pointer back.
    await c.reloadCurrentChat();

    toast('success', `Deleted ${count} message${count === 1 ? '' : 's'}.`);
    const hasCharMemory = !!document.querySelector('.charMemory_settings');
    if (hasCharMemory) {
        toastr.info(
            `CharMemory keeps memories that were already extracted. If some of them describe the deleted part, remove the newest blocks${keptDate ? ` (made after ${keptDate})` : ''} in CharMemory's memory manager.`,
            'Character Maker',
            { timeOut: 12000 },
        );
    }
}

// --------------------------------------------------------------------------------------------
// Avatar generator
// --------------------------------------------------------------------------------------------

const STYLES = {
    auto: { label: 'Auto (from the card)', text: 'Infer the art style from the card. If the card states or clearly implies a style (anime, furry/anthro art, realistic photo, painting, cartoon...), use it. Anthropomorphic animal characters: high-quality furry digital art. Anime/manga-like settings: detailed anime illustration. Ordinary humans with no style hints: semi-realistic digital painting.' },
    anime: { label: 'Anime', text: 'Detailed anime illustration, clean line art, cel shading, vibrant colors.' },
    furry: { label: 'Furry / anthro art', text: 'High-quality furry digital art (anthropomorphic character), detailed fur texture, expressive face, professional furry artist style.' },
    semi: { label: 'Semi-realistic', text: 'Semi-realistic digital painting, detailed, soft painterly rendering, cinematic lighting.' },
    realistic: { label: 'Realistic photo', text: 'Photorealistic portrait photograph, natural skin texture, 85mm lens, shallow depth of field, soft studio or natural light.' },
    painterly: { label: 'Painterly', text: 'Painterly illustration, visible brush strokes, rich colors, artistic lighting, fantasy book cover quality.' },
};

const DEFAULT_IMG_PROMPT = `You write ONE prompt for an AI image generator. The image will be used as the avatar (profile picture) of a roleplay character.

Write the prompt in English, as one paragraph of 60-120 words. Output ONLY the prompt — no title, no commentary, no quotes.

The image must be:
- a portrait of a single subject: head and shoulders or upper body, facing the viewer or at a slight angle, the face clearly visible and expressive;
- visually faithful to the card: species/body type, age impression, build, face, hair or fur colors and pattern, eye color, distinctive marks, typical clothing and accessories;
- an expression, pose and mood that fit the personality;
- a simple or softly blurred background that fits the setting, good lighting, high detail;
- fully clothed and tasteful (safe for work), even if the card itself is explicit — no nudity, no sexual content;
- without any text, letters, names, logos, watermarks or frames.

Describe everything visually. Never use the character's name, {{char}} or {{user}} as a visual term. For anthropomorphic animal characters say "anthropomorphic <species>" and describe fur, muzzle, ears and tail.

Art style: {{style}}`;

async function fetchImageModels() {
    try {
        const r = await fetch('/api/openrouter/models/image', { method: 'POST', headers: ctx().getRequestHeaders() });
        if (!r.ok) return [];
        const list = await r.json();
        return Array.isArray(list) ? list : [];
    } catch { return []; }
}

function base64ToFile(b64, format) {
    const fmt = (format || '').toLowerCase();
    let mime = 'image/png', ext = 'png';
    if (b64.startsWith('/9j/') || fmt === 'jpg' || fmt === 'jpeg') { mime = 'image/jpeg'; ext = 'jpg'; }
    else if (b64.startsWith('UklGR') || fmt === 'webp') { mime = 'image/webp'; ext = 'webp'; }
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new File([bytes], `avatar.${ext}`, { type: mime });
}

async function generateImage(prompt, signal) {
    const s = settings();
    const r = await fetch('/api/openrouter/image/generate', {
        method: 'POST',
        headers: ctx().getRequestHeaders(),
        signal,
        body: JSON.stringify({ model: s.imgModel, prompt, aspect_ratio: s.imgAspect }),
    });
    if (!r.ok) {
        let detail = '';
        try { detail = (await r.json())?.error ?? ''; } catch { /* plain status */ }
        throw new Error(detail || `The image model failed (HTTP ${r.status}). It may have refused the prompt (moderation) or this model may not work through SillyTavern — try another model or soften the prompt.`);
    }
    const data = await r.json();
    if (!data?.image) throw new Error('The image model returned no image.');
    return base64ToFile(data.image, data.format);
}

/** Who the avatar is for. */
function avatarTarget(kind) {
    const c = ctx();
    if (kind === 'persona') {
        let id = document.querySelector('#user_avatar_block .avatar-container.selected')?.getAttribute('data-avatar-id');
        const personas = c.powerUserSettings?.personas ?? {};
        if (!id) id = Object.keys(personas).find(k => personas[k] === c.name1);
        return {
            kind, id,
            name: document.getElementById('your_name')?.textContent?.trim() || c.name1 || 'Persona',
            context: `### Persona name\n${c.name1 || ''}\n\n### Persona description\n${val('persona_description')}`,
        };
    }
    const desc = val('description_textarea');
    const parts = [
        ['Character name', val('character_name_pole')],
        ['Description', desc.length > 9000 ? desc.slice(0, 9000) + '\n[...]' : desc],
        ['Personality', val('personality_textarea')],
        ['Scenario', val('scenario_pole').slice(0, 2000)],
    ].filter(([, v]) => v && v.trim()).map(([k, v]) => `### ${k}\n${v.trim()}`);
    return { kind, name: val('character_name_pole') || 'Character', context: parts.join('\n\n') };
}

async function applyAvatar(target, file) {
    const dt = new DataTransfer();
    dt.items.add(file);
    if (target.kind === 'persona') {
        if (!target.id) throw new Error('Could not find the current persona. Select it in Persona Management first.');
        const overwrite = document.getElementById('avatar_upload_overwrite');
        const input = document.getElementById('avatar_upload_file');
        if (!overwrite || !input) throw new Error('Persona upload form not found.');
        overwrite.value = target.id;
        input.files = dt.files;
        input.dispatchEvent(new Event('change', { bubbles: true }));
    } else {
        const input = document.getElementById('add_avatar_button');
        if (!input) throw new Error('Character avatar input not found.');
        input.files = dt.files;
        input.dispatchEvent(new Event('change', { bubbles: true }));
    }
}

function openAvatarMaker(kind) {
    closeModal();
    const s = settings();
    const c = ctx();
    if (kind === 'character' && c.characterId === undefined && !val('character_name_pole')) return toast('warning', 'Open a character first.');
    const target = avatarTarget(kind);
    if (!target.context.replace(/###.*\n/g, '').trim()) return toast('warning', 'The description is empty — write a description first, the prompt is built from it.');

    const state = { busy: false, abort: null, images: [], selected: -1, promptMessages: [] };

    // ---- header
    const closeBtn = el('div', { class: 'cm-icon-btn fa-solid fa-xmark', title: 'Close (Esc)', onclick: () => tryClose() });
    const header = el('div', { class: 'cm-header' },
        el('div', { class: 'cm-title' }, el('i', { class: 'fa-solid fa-palette' }), el('span', { text: ` Avatar: ${target.name}` }),
            el('span', { class: 'cm-sub', text: kind === 'persona' ? ' — persona' : ' — character' })),
        el('div', { class: 'cm-header-right' }, closeBtn));

    // ---- options
    const styleSel = el('select', { class: 'text_pole' }, ...Object.entries(STYLES).map(([k, v]) => el('option', { value: k, text: v.label })));
    styleSel.value = s.imgStyle in STYLES ? s.imgStyle : 'auto';
    styleSel.addEventListener('change', () => { s.imgStyle = styleSel.value; save(); });
    const modelSel = el('select', { class: 'text_pole' }, el('option', { value: s.imgModel, text: s.imgModel }));
    fetchImageModels().then(list => {
        if (!list.length) return;
        modelSel.replaceChildren(...list.map(m => el('option', { value: m.value, text: m.text })));
        if (!list.some(m => m.value === s.imgModel)) modelSel.prepend(el('option', { value: s.imgModel, text: `${s.imgModel} (not listed)` }));
        modelSel.value = s.imgModel;
    });
    modelSel.addEventListener('change', () => { s.imgModel = modelSel.value; save(); });
    const aspectSel = el('select', { class: 'text_pole' }, ...['2:3', '3:4', '1:1', '4:5'].map(a => el('option', { value: a, text: a })));
    aspectSel.value = s.imgAspect;
    aspectSel.addEventListener('change', () => { s.imgAspect = aspectSel.value; save(); });
    const wishes = el('input', { type: 'text', class: 'text_pole', placeholder: 'Extra wishes (optional): e.g. night city background, smiling, holding a sword' });
    const opts = el('div', { class: 'cm-av-opts' },
        el('label', {}, el('span', { text: 'Style' }), styleSel),
        el('label', {}, el('span', { text: 'Image model' }), modelSel),
        el('label', {}, el('span', { text: 'Format' }), aspectSel));

    // ---- prompt
    const promptTa = el('textarea', { class: 'text_pole cm-av-prompt', rows: '5', placeholder: 'Press "Write prompt" — or type your own prompt here.' });
    const writeBtn = el('div', { class: 'menu_button cm-small', onclick: () => writePrompt() }, el('i', { class: 'fa-solid fa-pen-nib' }), ' Write prompt');
    const fixIn = el('input', { type: 'text', class: 'text_pole', placeholder: 'Change the prompt: e.g. "make the hair longer", "add rain"' });
    fixIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); writePrompt(fixIn.value.trim()); } });
    const fixBtn = el('div', { class: 'menu_button cm-small', title: 'Ask the model to change the prompt', onclick: () => writePrompt(fixIn.value.trim()) }, el('i', { class: 'fa-solid fa-wand-magic-sparkles' }));
    const promptBox = el('div', { class: 'cm-av-section' },
        el('div', { class: 'cm-row' }, el('b', { text: 'Prompt' }), writeBtn),
        promptTa,
        el('div', { class: 'cm-av-fix' }, fixIn, fixBtn));

    // ---- image
    const imgView = el('div', { class: 'cm-av-view' }, el('div', { class: 'cm-muted', text: 'The image will appear here.' }));
    const thumbs = el('div', { class: 'cm-av-thumbs' });

    // ---- footer
    const status = el('div', { class: 'cm-status' });
    const stopBtn = el('div', { class: 'menu_button cm-hidden', onclick: () => state.abort?.abort() }, el('i', { class: 'fa-solid fa-stop' }), ' Stop');
    const genBtn = el('div', { class: 'menu_button', onclick: () => generate() }, el('i', { class: 'fa-solid fa-image' }), ' Generate');
    const dlBtn = el('div', { class: 'menu_button disabled', title: 'Download', onclick: () => download() }, el('i', { class: 'fa-solid fa-download' }));
    const setBtn = el('div', { class: 'menu_button cm-apply disabled', onclick: () => setAvatar() }, el('i', { class: 'fa-solid fa-check' }), ' Set as avatar');
    const footer = el('div', { class: 'cm-footer' }, status, el('div', { class: 'cm-footer-btns' }, stopBtn, dlBtn, genBtn, setBtn));

    const body = el('div', { class: 'cm-log cm-av-body' }, opts, wishes, promptBox, imgView, thumbs);
    const dialog = el('div', { class: 'cm-dialog' }, header, body, footer);
    const root = el('dialog', { class: 'cm-overlay' }, dialog);
    root.addEventListener('mousedown', e => { if (e.target === root) tryClose(); });
    root.addEventListener('cancel', e => { e.preventDefault(); tryClose(); });
    document.body.append(root);
    root.showModal();
    openModal = { root, abort: null };

    async function tryClose() {
        if (state.busy) state.abort?.abort();
        if (state.images.length && !state.applied) {
            const ok = await askConfirm('Close without setting the avatar?', 'The generated images will be lost (use Download to keep them).');
            if (!ok) return;
        }
        closeModal();
    }

    function busy(b, text = '') {
        state.busy = b;
        stopBtn.classList.toggle('cm-hidden', !b);
        [genBtn, writeBtn, fixBtn].forEach(x => x.classList.toggle('disabled', b));
        status.textContent = text;
        status.classList.toggle('cm-working', b);
    }

    function buildSystem() {
        const tpl = (s.imgPrompt && s.imgPrompt.trim()) ? s.imgPrompt : DEFAULT_IMG_PROMPT;
        return tpl.replaceAll('{{style}}', STYLES[styleSel.value]?.text ?? STYLES.auto.text);
    }

    async function writePrompt(change = '') {
        if (state.busy) return;
        const ac = new AbortController();
        state.abort = ac; openModal.abort = ac;
        busy(true, change ? 'Changing the prompt…' : 'Writing the prompt…');
        try {
            let messages;
            if (change && promptTa.value.trim()) {
                messages = [
                    { role: 'system', content: buildSystem() },
                    { role: 'user', content: `${target.context}\n\nCurrent image prompt:\n${promptTa.value.trim()}\n\nChange it: ${change}\nOutput the full new prompt only.` },
                ];
            } else {
                const w = wishes.value.trim();
                messages = [
                    { role: 'system', content: buildSystem() },
                    { role: 'user', content: `${target.context}${w ? `\n\n### Extra wishes for the picture\n${w}` : ''}\n\nWrite the image prompt now.` },
                ];
            }
            const out = await callModel(messages, ac.signal, (text) => { promptTa.value = cleanOutput(text); }, 2500);
            promptTa.value = out.replace(/^["']|["']$/g, '').trim();
            fixIn.value = '';
            busy(false, 'Prompt ready — edit it if you like, then press Generate.');
        } catch (err) {
            busy(false, '');
            if (!(ac.signal.aborted || err?.name === 'AbortError')) toast('error', `Prompt failed: ${err?.message || err}`);
        }
    }

    function show(i) {
        state.selected = i;
        const item = state.images[i];
        imgView.replaceChildren(el('img', { src: item.url, alt: 'generated avatar' }));
        [...thumbs.children].forEach((t, j) => t.classList.toggle('active', j === i));
        setBtn.classList.remove('disabled');
        dlBtn.classList.remove('disabled');
        genBtn.replaceChildren(el('i', { class: 'fa-solid fa-rotate' }), ' Regenerate');
    }

    async function generate() {
        if (state.busy) return;
        if (!promptTa.value.trim()) await writePrompt();
        const prompt = promptTa.value.trim();
        if (!prompt) return;
        const ac = new AbortController();
        state.abort = ac; openModal.abort = ac;
        const started = Date.now();
        busy(true, 'Generating the image…');
        const timer = setInterval(() => { status.textContent = `Generating the image… ${Math.round((Date.now() - started) / 1000)}s`; }, 1000);
        try {
            const file = await generateImage(prompt, ac.signal);
            const url = URL.createObjectURL(file);
            state.images.push({ file, url, prompt });
            const i = state.images.length - 1;
            thumbs.append(el('img', { src: url, title: 'Show this one', onclick: () => show(i) }));
            show(i);
            busy(false, `Done in ${Math.round((Date.now() - started) / 1000)}s`);
        } catch (err) {
            busy(false, '');
            if (!(ac.signal.aborted || err?.name === 'AbortError')) toast('error', err?.message || String(err));
        } finally {
            clearInterval(timer);
        }
    }

    function download() {
        const item = state.images[state.selected];
        if (!item) return;
        const a = el('a', { href: item.url, download: `${target.name.replace(/[^\w\- ]+/g, '_') || 'avatar'}.${item.file.name.split('.').pop()}` });
        document.body.append(a); a.click(); a.remove();
    }

    async function setAvatar() {
        const item = state.images[state.selected];
        if (!item) return;
        try {
            state.applied = true;
            closeModal(); // SillyTavern now shows its own crop dialog
            await applyAvatar(target, item.file);
            toast('success', 'Adjust the crop and confirm — the avatar will be saved.');
        } catch (err) {
            toast('error', err?.message || String(err));
        }
    }
}

function addAvatarButtons() {
    const charBlock = document.querySelector('#avatar_controls .form_create_bottom_buttons_block');
    if (charBlock && !document.getElementById('cm_char_avatar_btn')) {
        const b = el('div', { id: 'cm_char_avatar_btn', class: 'menu_button fa-solid fa-palette', title: 'Generate avatar with AI (Character Maker)', onclick: () => openAvatarMaker('character') });
        const ref = document.getElementById('export_button');
        ref ? ref.before(b) : charBlock.append(b);
    }
    const personaBlock = document.querySelector('.persona_controls_buttons_block');
    if (personaBlock && !document.getElementById('cm_persona_avatar_btn')) {
        const b = el('div', { id: 'cm_persona_avatar_btn', class: 'menu_button fa-solid fa-palette', title: 'Generate persona image with AI (Character Maker)', onclick: () => openAvatarMaker('persona') });
        const ref = document.getElementById('persona_set_image_button');
        ref ? ref.after(b) : personaBlock.append(b);
    }
}

// --------------------------------------------------------------------------------------------
// Scene images: LLM writes a tag prompt for the current moment → SillyTavern's Image Generation
// (ComfyUI or any other configured source) → the picture is attached to the message.
// --------------------------------------------------------------------------------------------

const SCENE_STYLES = {
    illustrious: {
        label: 'Illustrious / NoobAI (booru tags)',
        format: 'tags',
        ratings: 'general, sensitive, questionable, explicit',
        prefix: 'masterpiece, best quality, amazing quality, very aesthetic, absurdres, newest',
        negative: 'worst quality, low quality, lowres, bad anatomy, bad hands, extra digits, missing fingers, extra limbs, fused fingers, watermark, signature, text, logo, jpeg artifacts, blurry, child, loli, shota, aged down',
    },
    pony: {
        label: 'Pony Diffusion (score tags)',
        format: 'tags',
        ratings: 'rating_safe, rating_questionable, rating_explicit',
        prefix: 'score_9, score_8_up, score_7_up, score_6_up',
        negative: 'score_4, score_5, score_6, worst quality, low quality, bad anatomy, bad hands, extra digits, extra limbs, watermark, signature, text, jpeg artifacts, blurry, child, loli, shota, young',
    },
    booru: {
        label: 'Generic SDXL (booru tags)',
        format: 'tags',
        ratings: 'safe, questionable, explicit',
        prefix: 'masterpiece, best quality, highly detailed',
        negative: 'worst quality, low quality, bad anatomy, bad hands, extra limbs, watermark, signature, text, blurry, child, loli, shota',
    },
    natural: {
        label: 'Natural language (FLUX, Qwen-Image…)',
        format: 'natural',
        ratings: '',
        prefix: 'high quality, detailed',
        negative: 'low quality, blurry, bad anatomy, extra limbs, watermark, text, child',
    },
};

const DEFAULT_SCENE_PROMPT = `You turn the current moment of a roleplay into ONE prompt for an image generation model.

Output EXACTLY two lines in this format and nothing else:
POSITIVE: ...
NEGATIVE: ...

What to depict:
- The moment described in the TARGET message. Use the earlier messages only to know where everyone is, what they wear and what is going on.
- Appearance comes from the character card for {{char}} and from the persona for {{user}}. Include {{user}} only if they are physically present in that moment.

{{format}}

Content:
- {{nsfw}}
- Hard rules: every character is an adult — include the tag "adult" (and "mature" if it fits). Never use anything that suggests a minor (child, loli, shota, young-looking, aged down, school-age). If any character in the moment is a minor or childlike, keep the image completely non-sexual and safe. Never depict sexual content between a human and a non-anthropomorphic (feral) animal.
- NEGATIVE: only scene-specific things to avoid (e.g. "extra person", "human" for an anthro scene), at most 15 items. General quality negatives are added automatically.
- Never write character names, explanations or anything outside the two lines.`;

const SCENE_FORMAT_TAGS = `Format of POSITIVE: comma-separated Danbooru/e621-style tags only (lowercase, no sentences), 35–80 tags, most important first:
- first exactly one rating tag from: {{ratings}} — matching the moment;
- character count and composition (solo, duo, 1girl, 1boy, 2boys, 1girl 1boy, group...);
- species and body type (human, anthro, feral, kemono, the species, size difference...);
- for each character: hair or fur color/pattern and style, eye color, build, distinctive features;
- clothing — or exactly what is removed / nude;
- pose, action and the interaction between characters, facial expression;
- location / background, lighting, time of day;
- camera framing and angle (close-up, cowboy shot, full body, from above, from behind, pov...).`;

const SCENE_FORMAT_NATURAL = `Format of POSITIVE: one detailed English paragraph (60–150 words) in plain descriptive sentences: who is in the image, their species/body, appearance, clothing (or nudity), pose, action and interaction, expression, setting, lighting, camera framing. Start with the art style.`;

const SCENE_NSFW_ON = 'NSFW is allowed. If the moment is sexual or involves nudity, describe it explicitly and accurately (nudity, genitals, sex acts, position, fluids) and use the explicit rating. If the moment is not sexual, do not add sexual content.';
const SCENE_NSFW_OFF = 'Keep the image safe for work: no nudity or sexual content. If the moment is sexual, depict a tasteful non-explicit version of it (embrace, kiss, clothed, implied).';

function sceneStyle() {
    const s = settings();
    return SCENE_STYLES[s.sceneStyle] ?? SCENE_STYLES.illustrious;
}

function scenePrefix() {
    const s = settings();
    return (s.scenePrefix ?? sceneStyle().prefix).trim();
}

function sceneNegative() {
    const s = settings();
    return (s.sceneNegative ?? sceneStyle().negative).trim();
}

function sceneSystemPrompt() {
    const s = settings();
    const st = sceneStyle();
    const tpl = (s.scenePrompt && s.scenePrompt.trim()) ? s.scenePrompt : DEFAULT_SCENE_PROMPT;
    const format = (st.format === 'natural' ? SCENE_FORMAT_NATURAL : SCENE_FORMAT_TAGS).replaceAll('{{ratings}}', st.ratings);
    return ctx().substituteParams(tpl
        .replaceAll('{{format}}', format)
        .replaceAll('{{nsfw}}', s.sceneNsfw ? SCENE_NSFW_ON : SCENE_NSFW_OFF)
        .replaceAll('{{ratings}}', st.ratings));
}

function sceneContext(targetId) {
    const c = ctx();
    const s = settings();
    const parts = [];
    const persona = (c.powerUserSettings?.persona_description ?? '').trim();
    parts.push(`<user_persona name="${c.name1}">\n${clip(c.substituteParams(persona), 3000) || '(no description)'}\n</user_persona>`);

    let chars = [];
    if (c.groupId) {
        const group = c.groups?.find(g => g.id == c.groupId);
        chars = (group?.members ?? []).map(m => c.characters.find(ch => ch.avatar === m)).filter(Boolean);
    } else if (c.characters?.[c.characterId]) {
        chars = [c.characters[c.characterId]];
    }
    for (const ch of chars) {
        const d = ch.data ?? {};
        parts.push(`<character name="${ch.name}">\n${clip(c.substituteParams(d.description ?? ch.description ?? ''), 4000)}\n</character>`);
    }

    const msgs = [];
    for (let i = Math.max(0, targetId - Math.max(1, Number(s.sceneHistory) || 6)); i < targetId; i++) {
        const m = c.chat[i];
        if (m && !m.is_system && m.mes?.trim()) msgs.push(`${m.is_user ? c.name1 : m.name}: ${clip(m.mes, 1500)}`);
    }
    if (msgs.length) parts.push(`<earlier_messages>\n${msgs.join('\n\n')}\n</earlier_messages>`);
    const t = c.chat[targetId];
    parts.push(`<target_message>\n${t.is_user ? c.name1 : t.name}: ${clip(t.mes, 4000)}\n</target_message>`);
    parts.push('Write the two lines now.');
    return parts.join('\n\n');
}

function clip(text, max) {
    const t = String(text ?? '').trim();
    return t.length > max ? t.slice(0, max) + '\n[...]' : t;
}

function parseScenePrompt(text) {
    const out = cleanOutput(text);
    const pos = out.match(/^\s*POSITIVE\s*:\s*([\s\S]*?)(?:^\s*NEGATIVE\s*:|$(?![\s\S]))/im);
    const neg = out.match(/^\s*NEGATIVE\s*:\s*([\s\S]*)$/im);
    let positive = (pos ? pos[1] : out.replace(/^\s*NEGATIVE\s*:[\s\S]*$/im, '')).trim();
    let negative = (neg ? neg[1] : '').trim();
    const tidy = t => t.replace(/\s*\n+\s*/g, ', ').replace(/,\s*,+/g, ',').replace(/^[,\s]+|[,\s]+$/g, '');
    return { positive: tidy(positive), negative: tidy(negative) };
}

/** Text that is safe to pass as a slash-command argument. */
function slashSafe(t) {
    return String(t).replace(/\|/g, ',').replace(/\{\{|\}\}/g, '').replace(/"/g, "'").trim();
}

const sceneBusy = new Set();

function setSceneBusy(id, busy) {
    for (const b of document.querySelectorAll(`#chat .mes[mesid="${id}"] .cm-scene-btn`)) {
        b.classList.toggle('fa-image', !busy);
        b.classList.toggle('fa-hourglass-half', busy);
        b.classList.toggle('fa-fade', busy);
    }
}

async function reviewScenePrompt(positive, negative) {
    return new Promise(resolve => {
        const posTa = el('textarea', { class: 'text_pole', rows: '7' }); posTa.value = positive;
        const negTa = el('textarea', { class: 'text_pole', rows: '3' }); negTa.value = negative;
        const finish = v => { root.close(); root.remove(); resolve(v); };
        const dialog = el('div', { class: 'cm-dialog cm-scene-review' },
            el('div', { class: 'cm-header' }, el('div', { class: 'cm-title' }, el('i', { class: 'fa-solid fa-image' }), ' Scene prompt'),
                el('div', { class: 'cm-icon-btn fa-solid fa-xmark', onclick: () => finish(null) })),
            el('div', { class: 'cm-log' },
                el('b', { text: 'Positive' }), posTa,
                el('b', { text: 'Negative (added to the default negatives)' }), negTa),
            el('div', { class: 'cm-footer' }, el('div', {}),
                el('div', { class: 'cm-footer-btns' },
                    el('div', { class: 'menu_button', onclick: () => finish(null) }, 'Cancel'),
                    el('div', { class: 'menu_button cm-apply', onclick: () => finish({ positive: posTa.value.trim(), negative: negTa.value.trim() }) },
                        el('i', { class: 'fa-solid fa-image' }), ' Generate'))));
        const root = el('dialog', { class: 'cm-overlay' }, dialog);
        root.addEventListener('cancel', e => { e.preventDefault(); finish(null); });
        document.body.append(root);
        root.showModal();
    });
}

/** Illustrate the given message (or the last character message). */
async function illustrateMessage(id) {
    const c = ctx();
    if (id === undefined || id === null) {
        for (let i = c.chat.length - 1; i >= 0; i--) if (!c.chat[i]?.is_system && c.chat[i]?.mes?.trim()) { id = i; break; }
    }
    const message = c.chat?.[id];
    if (!message) return toast('warning', 'Nothing to illustrate yet.');
    if (sceneBusy.has(id)) return;
    sceneBusy.add(id);
    setSceneBusy(id, true);
    try {
        const s = settings();
        const raw = await callModel([
            { role: 'system', content: sceneSystemPrompt() },
            { role: 'user', content: sceneContext(id) },
        ], null, null, 2500, s.sceneProfileId || s.profileId);
        let { positive, negative } = parseScenePrompt(raw);
        if (!positive) throw new Error('The model did not return a prompt.');
        if (s.sceneReview) {
            const edited = await reviewScenePrompt(positive, negative);
            if (!edited) return;
            ({ positive, negative } = edited);
        }
        const fullPositive = [scenePrefix(), positive].filter(Boolean).join(', ');
        const fullNegative = [sceneNegative(), negative].filter(Boolean).join(', ');

        const cmd = `/sd quiet=true extend=false edit=false negative="${slashSafe(fullNegative)}" ${slashSafe(fullPositive)}`;
        const result = await c.executeSlashCommandsWithOptions(cmd, { showOutput: false, handleParserErrors: true });
        const url = String(result?.pipe ?? '').trim();
        if (!url) throw new Error('Image generation failed. Check Extensions → Image Generation (source, ComfyUI address and workflow) and the ComfyUI console.');

        if (c.chat[id] !== message) return; // the chat changed meanwhile
        if (typeof message.extra !== 'object' || !message.extra) message.extra = {};
        if (!Array.isArray(message.extra.media)) message.extra.media = [];
        if (!message.extra.media.length && !message.extra.media_display) message.extra.media_display = 'gallery';
        message.extra.inline_image = !(message.extra.media.length && !message.extra.inline_image);
        message.extra.media.push({ url, type: 'image', title: fullPositive, generation_type: 6, negative: fullNegative, source: 'generated' });
        message.extra.media_index = message.extra.media.length - 1;
        const $mes = window.jQuery(`#chat .mes[mesid="${id}"]`);
        if (typeof c.appendMediaToMessage === 'function' && $mes.length) c.appendMediaToMessage(message, $mes, 'keep');
        else c.updateMessageBlock(Number(id), message);
        await c.saveChat();
    } catch (err) {
        console.error(LOG, err);
        toast('error', err?.message || String(err));
    } finally {
        sceneBusy.delete(id);
        setSceneBusy(id, false);
    }
}

const SCENE_HTML = '<div title="Illustrate this moment (Character Maker)" class="mes_button cm-scene-btn fa-solid fa-image"></div>';

function addSceneButtons() {
    for (const box of document.querySelectorAll('#message_template .mes_buttons, #chat .mes .mes_buttons')) {
        if (box.querySelector('.cm-scene-btn')) continue;
        const ref = box.querySelector('.cm-mes-translate') ?? box.querySelector('.mes_edit');
        if (ref) ref.insertAdjacentHTML('beforebegin', SCENE_HTML);
        else box.insertAdjacentHTML('beforeend', SCENE_HTML);
    }
    const menu = document.getElementById('extensionsMenu');
    if (menu && !document.getElementById('cm_scene_menu')) {
        const item = el('div', { id: 'cm_scene_menu', class: 'list-group-item flex-container flexGap5 interactable', tabindex: '0', title: 'Illustrate the last message' },
            el('i', { class: 'fa-solid fa-image extensionsMenuExtensionButton' }), el('span', { text: 'Illustrate scene' }));
        item.addEventListener('click', () => illustrateMessage());
        menu.append(item);
    }
}

// --------------------------------------------------------------------------------------------
// Settings panel
// --------------------------------------------------------------------------------------------

function buildSettingsPanel() {
    const s = settings();
    const container = document.getElementById('extensions_settings2') ?? document.getElementById('extensions_settings');
    if (!container || document.getElementById('cm-settings')) return;

    const profileSel = el('select', { class: 'text_pole' });
    const fillProfiles = () => {
        profileSel.replaceChildren(el('option', { value: '', text: '— choose a connection profile —' }),
            ...profiles().map(p => el('option', { value: p.id, text: `${p.name}${p.model ? ` (${p.model})` : ''}` })));
        profileSel.value = s.profileId || '';
    };
    fillProfiles();
    profileSel.addEventListener('focus', fillProfiles);
    profileSel.addEventListener('change', () => { s.profileId = profileSel.value; save(); });

    const maxTok = el('input', { type: 'number', class: 'text_pole', min: '500', max: '64000', step: '500', value: String(s.maxTokens) });
    maxTok.addEventListener('change', () => { s.maxTokens = Math.max(500, Number(maxTok.value) || 6000); maxTok.value = s.maxTokens; save(); });

    const sysTa = el('textarea', { class: 'text_pole textarea_compact', rows: '8' });
    sysTa.value = systemPrompt();
    sysTa.addEventListener('input', () => { s.systemPrompt = sysTa.value === DEFAULT_SYSTEM ? '' : sysTa.value; save(); });
    const sysReset = el('div', { class: 'menu_button cm-small', onclick: () => { s.systemPrompt = ''; sysTa.value = DEFAULT_SYSTEM; save(); } },
        el('i', { class: 'fa-solid fa-rotate-left' }), ' Reset');

    const fieldSel = el('select', { class: 'text_pole' },
        ...Object.entries(FIELDS).map(([k, d]) => el('option', { value: k, text: d.label })));
    const fieldTa = el('textarea', { class: 'text_pole textarea_compact', rows: '5' });
    const loadField = () => { fieldTa.value = fieldGuide(fieldSel.value); };
    fieldSel.addEventListener('change', loadField);
    fieldTa.addEventListener('input', () => {
        const k = fieldSel.value;
        if (fieldTa.value.trim() === FIELDS[k].guide.trim() || !fieldTa.value.trim()) delete s.fieldGuides[k];
        else s.fieldGuides[k] = fieldTa.value;
        save();
    });
    const fieldReset = el('div', { class: 'menu_button cm-small', onclick: () => { delete s.fieldGuides[fieldSel.value]; loadField(); save(); } },
        el('i', { class: 'fa-solid fa-rotate-left' }), ' Reset');
    loadField();

    const quickReset = el('div', {
        class: 'menu_button cm-small',
        onclick: async () => {
            const ok = await askConfirm('Restore default quick prompts?', 'Your own quick prompts will be removed.');
            if (!ok) return;
            s.quickPrompts = structuredClone(DEFAULT_QUICK); save(); toast('success', 'Quick prompts restored.');
        },
    }, el('i', { class: 'fa-solid fa-rotate-left' }), ' Restore default quick prompts');

    const tProfileSel = el('select', { class: 'text_pole' });
    const fillTProfiles = () => {
        tProfileSel.replaceChildren(el('option', { value: '', text: '— same as editor profile —' }),
            ...profiles().map(p => el('option', { value: p.id, text: `${p.name}${p.model ? ` (${p.model})` : ''}` })));
        tProfileSel.value = s.tProfileId || '';
    };
    fillTProfiles();
    tProfileSel.addEventListener('focus', fillTProfiles);
    tProfileSel.addEventListener('change', () => { s.tProfileId = tProfileSel.value; save(); });

    const langInput = key => {
        const i = el('input', { type: 'text', class: 'text_pole', value: s[key], placeholder: 'e.g. Russian' });
        i.addEventListener('change', () => { s[key] = i.value.trim() || DEFAULTS[key]; i.value = s[key]; save(); });
        return i;
    };
    const readLangIn = langInput('readLang');
    const modelLangIn = langInput('modelLang');

    const autoSel = el('select', { class: 'text_pole' },
        el('option', { value: 'none', text: 'Off (manual 🌐 button only)' }),
        el('option', { value: 'responses', text: 'Character replies → your language' }),
        el('option', { value: 'inputs', text: 'Your messages → model language' }),
        el('option', { value: 'both', text: 'Both' }));
    autoSel.value = s.autoMode;
    autoSel.addEventListener('change', () => { s.autoMode = autoSel.value; save(); });

    const tTa = el('textarea', { class: 'text_pole textarea_compact', rows: '6' });
    tTa.value = (s.tPrompt && s.tPrompt.trim()) ? s.tPrompt : DEFAULT_TRANSLATE_PROMPT;
    tTa.addEventListener('input', () => { s.tPrompt = tTa.value === DEFAULT_TRANSLATE_PROMPT ? '' : tTa.value; save(); });
    const tReset = el('div', { class: 'menu_button cm-small', onclick: () => { s.tPrompt = ''; tTa.value = DEFAULT_TRANSLATE_PROMPT; save(); } },
        el('i', { class: 'fa-solid fa-rotate-left' }), ' Reset');

    const iTa = el('textarea', { class: 'text_pole textarea_compact', rows: '6' });
    iTa.value = (s.imgPrompt && s.imgPrompt.trim()) ? s.imgPrompt : DEFAULT_IMG_PROMPT;
    iTa.addEventListener('input', () => { s.imgPrompt = iTa.value === DEFAULT_IMG_PROMPT ? '' : iTa.value; save(); });
    const iReset = el('div', { class: 'menu_button cm-small', onclick: () => { s.imgPrompt = ''; iTa.value = DEFAULT_IMG_PROMPT; save(); } },
        el('i', { class: 'fa-solid fa-rotate-left' }), ' Reset');

    const scProfileSel = el('select', { class: 'text_pole' });
    const fillScProfiles = () => {
        scProfileSel.replaceChildren(el('option', { value: '', text: '— same as editor profile —' }),
            ...profiles().map(p => el('option', { value: p.id, text: `${p.name}${p.model ? ` (${p.model})` : ''}` })));
        scProfileSel.value = s.sceneProfileId || '';
    };
    fillScProfiles();
    scProfileSel.addEventListener('focus', fillScProfiles);
    scProfileSel.addEventListener('change', () => { s.sceneProfileId = scProfileSel.value; save(); });

    const scPrefix = el('textarea', { class: 'text_pole textarea_compact', rows: '2' });
    const scNeg = el('textarea', { class: 'text_pole textarea_compact', rows: '3' });
    const fillStyleTexts = () => { scPrefix.value = scenePrefix(); scNeg.value = sceneNegative(); };
    const scStyleSel = el('select', { class: 'text_pole' }, ...Object.entries(SCENE_STYLES).map(([k, v]) => el('option', { value: k, text: v.label })));
    scStyleSel.value = s.sceneStyle in SCENE_STYLES ? s.sceneStyle : 'illustrious';
    scStyleSel.addEventListener('change', () => { s.sceneStyle = scStyleSel.value; s.scenePrefix = null; s.sceneNegative = null; fillStyleTexts(); save(); });
    scPrefix.addEventListener('input', () => { s.scenePrefix = scPrefix.value === sceneStyle().prefix ? null : scPrefix.value; save(); });
    scNeg.addEventListener('input', () => { s.sceneNegative = scNeg.value === sceneStyle().negative ? null : scNeg.value; save(); });
    const scPrefixReset = el('div', { class: 'menu_button cm-small', onclick: () => { s.scenePrefix = null; fillStyleTexts(); save(); } }, el('i', { class: 'fa-solid fa-rotate-left' }), ' Reset');
    const scNegReset = el('div', { class: 'menu_button cm-small', onclick: () => { s.sceneNegative = null; fillStyleTexts(); save(); } }, el('i', { class: 'fa-solid fa-rotate-left' }), ' Reset');
    fillStyleTexts();

    const scNsfw = el('input', { type: 'checkbox', ...(s.sceneNsfw ? { checked: true } : {}) });
    scNsfw.addEventListener('change', () => { s.sceneNsfw = scNsfw.checked; save(); });
    const scReview = el('input', { type: 'checkbox', ...(s.sceneReview ? { checked: true } : {}) });
    scReview.addEventListener('change', () => { s.sceneReview = scReview.checked; save(); });
    const scHist = el('input', { type: 'number', class: 'text_pole', min: '0', max: '40', value: String(s.sceneHistory) });
    scHist.addEventListener('change', () => { s.sceneHistory = Math.max(0, Math.min(40, Number(scHist.value) || 0)); scHist.value = s.sceneHistory; save(); });

    const scTpl = el('textarea', { class: 'text_pole textarea_compact', rows: '8' });
    scTpl.value = (s.scenePrompt && s.scenePrompt.trim()) ? s.scenePrompt : DEFAULT_SCENE_PROMPT;
    scTpl.addEventListener('input', () => { s.scenePrompt = scTpl.value === DEFAULT_SCENE_PROMPT ? '' : scTpl.value; save(); });
    const scTplReset = el('div', { class: 'menu_button cm-small', onclick: () => { s.scenePrompt = ''; scTpl.value = DEFAULT_SCENE_PROMPT; save(); } }, el('i', { class: 'fa-solid fa-rotate-left' }), ' Reset');

    const panel = el('div', { id: 'cm-settings', class: 'cm-settings' },
        el('div', { class: 'inline-drawer' },
            el('div', { class: 'inline-drawer-toggle inline-drawer-header' },
                el('b', {}, '✨ Character Maker'),
                el('div', { class: 'inline-drawer-icon fa-solid fa-circle-chevron-down down' })),
            el('div', { class: 'inline-drawer-content' },
                el('small', { class: 'cm-muted', text: 'Click the ✨ icon next to any character or persona field to edit it with an LLM.' }),
                el('label', { text: 'Connection profile' }), profileSel,
                el('small', { class: 'cm-muted', text: 'Tip: a profile with a neutral preset (e.g. Default), not a roleplay preset.' }),
                el('label', { text: 'Max response tokens' }), maxTok,
                el('small', { class: 'cm-muted', text: 'Include room for reasoning if the model thinks before answering.' }),
                el('div', { class: 'cm-row' }, el('label', { text: 'System prompt' }), sysReset), sysTa,
                el('div', { class: 'cm-row' }, el('label', { text: 'Field instructions' }), fieldReset), fieldSel, fieldTa,
                quickReset,
                el('hr'),
                el('b', { text: '🌐 Translation' }),
                el('small', { class: 'cm-muted', text: 'The 🌐 button on character messages shows a translation (the model still sees the original). "Translate input (AI)" is in the wand menu.' }),
                el('label', { text: 'Translation profile' }), tProfileSel,
                el('small', { class: 'cm-muted', text: 'A fast, cheap model is enough (e.g. GLM 5.3 Flash).' }),
                el('label', { text: 'Your language (what you read)' }), readLangIn,
                el('label', { text: 'Model language (what the model reads)' }), modelLangIn,
                el('label', { text: 'Auto-translate' }), autoSel,
                el('small', { class: 'cm-muted', text: 'Do not enable auto mode in the built-in Chat Translation at the same time.' }),
                el('div', { class: 'cm-row' }, el('label', { text: 'Translation prompt' }), tReset), tTa,
                el('hr'),
                el('b', { text: '🎨 Avatars' }),
                el('small', { class: 'cm-muted', text: 'The 🎨 button next to the character avatar buttons and in Persona Management. Image model, style and format are chosen in the window. The prompt is written by the editor profile.' }),
                el('div', { class: 'cm-row' }, el('label', { text: 'Avatar prompt template' }), iReset), iTa,
                el('small', { class: 'cm-muted', text: '{{style}} is replaced with the chosen style.' }),
                el('hr'),
                el('b', { text: '🖼️ Scene images' }),
                el('small', { class: 'cm-muted', text: 'The 🖼️ button on a message (and "Illustrate scene" in the wand menu): an LLM writes a tag prompt for that moment, SillyTavern\'s Image Generation (e.g. ComfyUI) draws it, and the picture is attached to the message. Set up the source in Extensions → Image Generation first.' }),
                el('label', { text: 'Prompt profile' }), scProfileSel,
                el('label', { text: 'Image model family' }), scStyleSel,
                el('label', { class: 'checkbox_label' }, scNsfw, el('span', { text: ' Allow NSFW (explicit when the scene is explicit)' })),
                el('label', { class: 'checkbox_label' }, scReview, el('span', { text: ' Let me review/edit the prompt before generating' })),
                el('label', { text: 'Messages of context' }), scHist,
                el('div', { class: 'cm-row' }, el('label', { text: 'Quality prefix (positive)' }), scPrefixReset), scPrefix,
                el('div', { class: 'cm-row' }, el('label', { text: 'Base negative' }), scNegReset), scNeg,
                el('div', { class: 'cm-row' }, el('label', { text: 'Scene prompt template' }), scTplReset), scTpl,
                el('small', { class: 'cm-muted', text: '{{format}}, {{nsfw}} and {{ratings}} are filled in from the options above.' }),
            )));
    container.append(panel);
}

// --------------------------------------------------------------------------------------------
// Init
// --------------------------------------------------------------------------------------------

(function init() {
    settings();
    buildSettingsPanel();
    injectButtons();
    try { initTranslation(); } catch (err) { console.error(LOG, 'translation init failed', err); }
    try { addAvatarButtons(); } catch (err) { console.error(LOG, 'avatar buttons failed', err); }
    // Watch for editor panels / popups being (re)built. Mutations inside the chat and the
    // message box are ignored: they happen on every streamed token and every keystroke,
    // and re-scanning the page that often makes phones lag.
    const chat = document.getElementById('chat');
    const sendForm = document.getElementById('send_form');
    let timer = null;
    const obs = new MutationObserver(records => {
        if (timer) return;
        const relevant = records.some(r => {
            const t = r.target;
            if (chat?.contains(t) || sendForm?.contains(t)) return false;
            if (t.closest?.('.cm-overlay')) return false;
            return true;
        });
        if (!relevant) return;
        timer = setTimeout(() => { timer = null; injectButtons(); }, 250);
    });
    obs.observe(document.body, { childList: true, subtree: true });
    console.log(LOG, 'loaded');
})();

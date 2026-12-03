# Character Maker

A SillyTavern extension for editing or creating character card fields with an LLM: describe the change, review the result and the highlighted changes in a mini-chat, refine it with follow-up messages, then apply it to the field.

## Features

- A ✨ button next to every card field: Description, Personality, Scenario, First message, Alternate greetings, Examples of dialogue, Creator's notes, Main prompt override, Post-history instructions, Character's note. Also next to Persona description.
- **Edit mode.** Describe what to change. The model returns the full new field text, and the **Changes** tab highlights what was added or removed.
- **Create mode.** If the field is empty, the model writes it from scratch, using the rest of the card as context.
- **Mini-chat refinement.** Send follow-up requests ("keep the height as it was", "add a scar") until the result looks right.
- **Apply** writes the result into the SillyTavern field, which saves it as usual. **Revert last apply** puts the previous text back.
- A built-in system prompt, plus its own instructions for each field (e.g. first messages never write for `{{user}}`, dialogue examples use `<START>` blocks). Both are editable in the settings.
- **Quick prompts:** saved requests (polish English, translate, shorten, more detail…). You can add your own.
- Optional **card context**: the other fields are sent so the edit stays consistent.
- Optional **persona context**: your persona is sent as background (the model is told to keep the focus on {{char}}). When editing the persona, the open character is sent instead.
- Mobile layout (full screen on phones).

### 🌐 AI translation

- A 🌐 button on every **character** message: one tap shows the message translated into your language, a second tap shows the original again. The model always keeps seeing the original.
- **Translate input (AI)** in the wand menu translates what you typed into the model's language.
- **Auto-translate** (optional): character replies → your language, your messages → the model's language, or both.
- Uses an LLM through a connection profile (a fast, cheap model is enough), so it keeps formatting, slang and tone and does not censor. The translation prompt can be edited.
- Do not turn on auto mode in SillyTavern's built-in Chat Translation at the same time.

### 🎨 Avatar generator

- A 🎨 button among the character's buttons (next to Export) and in Persona Management (next to "Change Persona Image").
- The editor model reads the card or persona description and writes an image prompt. The default template asks for a clothed, safe-for-work portrait in an avatar format, with no text on the image.
- **Style:** *Auto* (inferred from the card: furry art for anthros, anime for anime settings, semi-realistic for ordinary humans), or Anime / Furry / Semi-realistic / Realistic photo / Painterly.
- You can edit the prompt yourself or ask the model to change it ("add rain"), then **Generate** through an OpenRouter image model (your OpenRouter key from SillyTavern is used).
- **Regenerate** as often as you like; earlier images stay as thumbnails. **Set as avatar** opens SillyTavern's own crop dialog and saves the image; **Download** saves it as a file.
- Image models on OpenRouter are moderated, so explicit images are not possible. Some models that need OpenRouter's separate images API do not work through SillyTavern; if one fails, pick another model.

## Installation

Extensions → Install extension → paste:

```
https://github.com/notm1sty-commits/sillytavern-character-maker
```

## Setup

Extensions → **✨ Character Maker** → choose a **connection profile**. Pick a profile with a neutral preset (e.g. *Default*), not a roleplay preset: roleplay presets make the model play the character instead of editing it.

If the model reasons before answering, keep **Max response tokens** high (8000 or more), because reasoning uses tokens too.

## Usage

1. Open a character (or Persona Management).
2. Click ✨ next to a field.
3. Write a request or choose a quick prompt, then press **Ctrl+Enter** or the send button.
4. Check the **Result** / **Changes** tabs and refine with follow-up messages if needed.
5. Click **Apply** (or **Use this** on any earlier version).

Requires SillyTavern 1.13+ with the Connection Manager extension enabled (it is built in).

### ✂️ Delete everything below

- A ✂️ button in the message menu (⋯): deletes all messages **below** the chosen one. The chosen message stays. You get a confirmation with the count first.
- Afterwards Summaryception's verbatim window is restored: the newest turns become visible to the model again, and summaries that fall inside that window are dropped. The chat is then reloaded, so CharMemory moves its extraction pointer back. The same repair also runs automatically when you open a chat or delete messages in any other way; it does nothing on healthy chats. Memories CharMemory already extracted stay; remove the newest blocks in its memory manager if they describe the deleted part.

### 🖼️ Scene images (ComfyUI or any Image Generation source)

- A 🖼️ button on every message (and **Illustrate scene** in the wand menu).
- An LLM reads your persona, the character card(s), a few previous messages and the chosen message. It writes a prompt for **that moment** as booru tags (or plain sentences for FLUX-like models), with a rating tag and scene-specific negatives.
- The prompt goes through SillyTavern's own **Image Generation** (`/sd`), so it uses whatever source you set up there (ComfyUI with your workflow, etc.). The picture is attached to the message; press 🖼️ again to add another one to its gallery.
- Options: the image model family (Illustrious/NoobAI, Pony, generic SDXL, natural language), the quality prefix and base negative for it, **Allow NSFW**, **review the prompt before generating**, and how many messages of context to use.
- Hard limits in the default template: all characters are adults, nothing that suggests minors, no sexual content between humans and non-anthropomorphic animals.
- Set up Extensions → Image Generation first: source *ComfyUI*, its URL and a workflow. Leave the free-mode "LLM-extend" option off.

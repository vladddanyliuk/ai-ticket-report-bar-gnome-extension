import St from 'gi://St';
import GObject from 'gi://GObject';
import Soup from 'gi://Soup?version=3.0';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Clutter from 'gi://Clutter';
import Pango from 'gi://Pango';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

const DEFAULT_MODEL = 'gpt-5.2-mini';
const OPENAI_RESPONSES_URL = 'https://api.openai.com/v1/responses';

function _getResponseText(payload) {
    if (typeof payload?.output_text === 'string' && payload.output_text.trim())
        return payload.output_text.trim();

    if (Array.isArray(payload?.output)) {
        const chunks = [];
        for (const item of payload.output) {
            if (!Array.isArray(item?.content))
                continue;
            for (const part of item.content) {
                if (typeof part?.text === 'string' && part.text.trim())
                    chunks.push(part.text.trim());
            }
        }
        if (chunks.length)
            return chunks.join('\n').trim();
    }

    return '';
}

const AiBerichtButton = GObject.registerClass(
class AiBerichtButton extends PanelMenu.Button {
    _init(extension) {
        super._init(0.0, 'AI Ticket Report Bar');
        this._extension = extension;
        this._settings = extension.getSettings();
        this._session = new Soup.Session();
        this._history = [];
        this._interfaceSettings = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
        this._interfaceSettingsChangedId = 0;
        this._themedActors = [];
        const label = new St.Label({
            text: 'AI',
            y_align: Clutter.ActorAlign.CENTER,
        });
        this.add_child(label);

        this._buildMenu();
    }

    _buildMenu() {
        const inputItem = new PopupMenu.PopupBaseMenuItem({
            reactive: false,
            can_focus: false,
        });

        const inputBox = new St.BoxLayout({
            vertical: true,
            style_class: 'ai-bericht-root',
            x_expand: true,
        });

        const title = new St.Label({
            text: 'AI Text Helper',
            style_class: 'ai-bericht-title',
            x_expand: true,
        });
        inputBox.add_child(title);

        const subtitle = new St.Label({
            text: 'Paste rough text. Get corrected text or a short ticket report.',
            style_class: 'ai-bericht-subtitle',
            x_expand: true,
        });
        inputBox.add_child(subtitle);

        this._entry = new St.Entry({
            hint_text: 'Write text here...',
            can_focus: true,
            x_expand: true,
            style_class: 'ai-bericht-entry',
        });
        inputBox.add_child(this._entry);

        const buttonRow = new St.BoxLayout({
            style_class: 'ai-bericht-row',
            x_expand: true,
        });

        this._correctBtn = new St.Button({
            label: 'Correct Text',
            can_focus: true,
            x_expand: true,
            style_class: 'ai-bericht-btn ai-bericht-btn-primary',
        });
        this._berichtBtn = new St.Button({
            label: 'Create/Correct Ticket Report',
            can_focus: true,
            x_expand: true,
            style_class: 'ai-bericht-btn ai-bericht-btn-accent',
        });

        buttonRow.add_child(this._correctBtn);
        buttonRow.add_child(this._berichtBtn);
        inputBox.add_child(buttonRow);

        const utilityRow = new St.BoxLayout({
            style_class: 'ai-bericht-row-small',
            x_expand: true,
        });
        this._clearBtn = new St.Button({
            label: 'Clear',
            can_focus: true,
            style_class: 'ai-bericht-btn ai-bericht-btn-ghost',
        });
        this._copyBtn = new St.Button({
            label: 'Copy Result',
            can_focus: true,
            style_class: 'ai-bericht-btn ai-bericht-btn-ghost',
        });
        utilityRow.add_child(this._clearBtn);
        utilityRow.add_child(this._copyBtn);
        inputBox.add_child(utilityRow);

        this._statusRow = new St.BoxLayout({
            style_class: 'ai-bericht-status-row',
            x_expand: true,
        });
        this._thinkingIndicator = new St.Icon({
            icon_name: 'process-working-symbolic',
            style_class: 'ai-bericht-thinking-indicator',
            visible: false,
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._statusLabel = new St.Label({
            text: 'Ready',
            style_class: 'ai-bericht-status',
            x_expand: true,
        });
        this._statusRow.add_child(this._thinkingIndicator);
        this._statusRow.add_child(this._statusLabel);
        inputBox.add_child(this._statusRow);

        inputItem.add_child(inputBox);
        this.menu.addMenuItem(inputItem);

        const outputItem = new PopupMenu.PopupBaseMenuItem({
            reactive: false,
            can_focus: false,
        });
        this._outputLabel = new St.Label({
            text: 'Result will appear here',
            x_expand: true,
            style_class: 'ai-bericht-output',
        });
        this._outputLabel.clutter_text.set_line_wrap(true);
        this._outputLabel.clutter_text.set_selectable(true);
        outputItem.add_child(this._outputLabel);
        this.menu.addMenuItem(outputItem);

        const historyItem = new PopupMenu.PopupBaseMenuItem({
            reactive: false,
            can_focus: false,
        });
        const historyBox = new St.BoxLayout({
            vertical: true,
            x_expand: true,
            style_class: 'ai-bericht-history',
        });
        const historyTitle = new St.Label({
            text: 'Recent Results',
            x_expand: true,
            style_class: 'ai-bericht-history-title',
        });
        historyBox.add_child(historyTitle);

        this._historyRows = [];
        for (let i = 0; i < 3; i++) {
            const row = new St.BoxLayout({
                x_expand: true,
                style_class: 'ai-bericht-history-row',
            });

            const textLabel = new St.Label({
                text: 'No history',
                x_expand: true,
                style_class: 'ai-bericht-history-text',
            });
            textLabel.clutter_text.set_line_wrap(true);
            textLabel.clutter_text.set_line_wrap_mode(Pango.WrapMode.WORD_CHAR);
            textLabel.clutter_text.set_ellipsize(Pango.EllipsizeMode.NONE);

            const copyIcon = new St.Icon({
                icon_name: 'edit-copy-symbolic',
                style_class: 'popup-menu-icon',
            });
            const copyBtn = new St.Button({
                can_focus: true,
                style_class: 'ai-bericht-history-copy',
                child: copyIcon,
            });
            copyBtn.connect('clicked', () => this._copyHistoryIndex(i));

            row.add_child(textLabel);
            row.add_child(copyBtn);
            historyBox.add_child(row);
            this._historyRows.push({row, textLabel, copyBtn});
        }

        historyItem.add_child(historyBox);
        this.menu.addMenuItem(historyItem);
        this._refreshHistoryUi();
        this._themedActors = [inputBox, this._outputLabel, historyBox];
        this._updateThemeClasses();
        this._interfaceSettingsChangedId = this._interfaceSettings.connect('changed::color-scheme', () => {
            this._updateThemeClasses();
        });

        this._correctBtn.connect('clicked', () => {
            this._runAction('correct');
        });
        this._berichtBtn.connect('clicked', () => {
            this._runAction('bericht');
        });
        this._entry.clutter_text.connect('activate', () => {
            this._runAction('correct');
        });
        this._clearBtn.connect('clicked', () => {
            this._entry.set_text('');
            this._outputLabel.text = 'Result will appear here';
            this._statusLabel.text = 'Cleared';
        });
        this._copyBtn.connect('clicked', () => {
            const text = this._outputLabel.text?.trim();
            if (!text || text === 'Result will appear here') {
                this._statusLabel.text = 'Nothing to copy';
                return;
            }
            St.Clipboard.get_default().set_text(St.ClipboardType.CLIPBOARD, text);
            this._statusLabel.text = 'Copied result';
        });
    }

    _isDarkSystemTheme() {
        try {
            const colorScheme = this._interfaceSettings?.get_string('color-scheme') ?? '';
            return colorScheme.includes('dark');
        } catch {
            return true;
        }
    }

    _updateThemeClasses() {
        const dark = this._isDarkSystemTheme();
        for (const actor of this._themedActors) {
            if (!actor)
                continue;

            actor.remove_style_class_name('ai-bericht-theme-dark');
            actor.remove_style_class_name('ai-bericht-theme-light');
            actor.add_style_class_name(dark ? 'ai-bericht-theme-dark' : 'ai-bericht-theme-light');
        }
    }

    _setBusy(isBusy, message = '') {
        this._correctBtn.reactive = !isBusy;
        this._berichtBtn.reactive = !isBusy;
        this._clearBtn.reactive = !isBusy;
        this._copyBtn.reactive = !isBusy;
        this._correctBtn.can_focus = !isBusy;
        this._berichtBtn.can_focus = !isBusy;
        this._clearBtn.can_focus = !isBusy;
        this._copyBtn.can_focus = !isBusy;
        if (isBusy)
            this._startThinkingAnimation(message || 'Model is thinking');
        else
            this._stopThinkingAnimation(message);
    }

    _startThinkingAnimation(message) {
        this._stopThinkingAnimation();
        this._statusLabel.add_style_class_name('ai-bericht-status-busy');
        this._thinkingIndicator.visible = true;
        this._statusLabel.text = message || 'Model is thinking...';
    }

    _stopThinkingAnimation(message = '') {
        this._thinkingIndicator.visible = false;
        this._statusLabel.remove_style_class_name('ai-bericht-status-busy');
        if (message)
            this._statusLabel.text = message;
    }

    async _runAction(mode) {
        const text = this._entry.get_text().trim();
        if (!text) {
            this._statusLabel.text = 'Input is empty';
            return;
        }

        const apiKey = this._settings.get_string('api-key').trim();
        if (!apiKey) {
            this._statusLabel.text = 'Set API key in extension preferences';
            return;
        }

        const model = this._settings.get_string('model').trim() || DEFAULT_MODEL;
        this._setBusy(true, 'Processing...');
        this._outputLabel.text = '';

        try {
            const result = await this._requestOpenAI({apiKey, model, text, mode});
            this._outputLabel.text = result;
            this._entry.set_text(result);
            St.Clipboard.get_default().set_text(St.ClipboardType.CLIPBOARD, result);
            this._pushHistory(result);
            this._statusLabel.text = 'Done (copied to clipboard)';
        } catch (e) {
            this._statusLabel.text = `Error: ${e.message}`;
            logError(e, 'AI Ticket Report Bar request failed');
        } finally {
            this._setBusy(false, this._statusLabel.text);
        }
    }

    _pushHistory(text) {
        const value = text.trim();
        if (!value)
            return;

        this._history = [value, ...this._history.filter(item => item !== value)].slice(0, 3);
        this._refreshHistoryUi();
    }

    _refreshHistoryUi() {
        for (let i = 0; i < this._historyRows.length; i++) {
            const item = this._history[i];
            const row = this._historyRows[i];
            if (item) {
                row.textLabel.text = item;
                row.copyBtn.visible = true;
                row.copyBtn.reactive = true;
                row.copyBtn.can_focus = true;
            } else {
                row.textLabel.text = 'No history';
                row.copyBtn.visible = false;
            }
        }
    }

    _copyHistoryIndex(index) {
        const text = this._history[index];
        if (!text) {
            this._statusLabel.text = 'Nothing to copy';
            return;
        }

        St.Clipboard.get_default().set_text(St.ClipboardType.CLIPBOARD, text);
        this._outputLabel.text = text;
        this._statusLabel.text = `Copied history #${index + 1}`;
    }

    _buildPrompt(mode, text) {
        if (mode === 'bericht') {
            return [
                'You rewrite or create a short ticket report.',
                'Detect the input language and write the final ticket report in the same language.',
                'Return ONLY the final ticket report text, no intro, no bullets, no quotes.',
                'Keep it professional and concise (1-2 sentences).',
                'If the input is already a ticket report, correct and improve it.',
                `Input: ${text}`,
            ].join('\n');
        }

        return [
            'Correct the user text.',
            'Detect the input language and return the corrected text in the same language.',
            'Return ONLY the corrected text, no explanation, no quotes, no extra formatting.',
            `Input: ${text}`,
        ].join('\n');
    }

    async _requestOpenAI({apiKey, model, text, mode}) {
        const prompt = this._buildPrompt(mode, text);
        const body = JSON.stringify({
            model,
            input: prompt,
        });

        const message = Soup.Message.new('POST', OPENAI_RESPONSES_URL);
        message.request_headers.append('Authorization', `Bearer ${apiKey}`);
        message.request_headers.append('Content-Type', 'application/json');
        message.set_request_body_from_bytes(
            'application/json',
            GLib.Bytes.new(new TextEncoder().encode(body))
        );

        const bytes = await new Promise((resolve, reject) => {
            this._session.send_and_read_async(message, GLib.PRIORITY_DEFAULT, null, (session, res) => {
                try {
                    resolve(session.send_and_read_finish(res));
                } catch (e) {
                    reject(e);
                }
            });
        });

        const status = message.get_status();
        const raw = new TextDecoder().decode(bytes.get_data());

        let payload;
        try {
            payload = JSON.parse(raw);
        } catch {
            throw new Error(`Invalid JSON response (${status})`);
        }

        if (status < 200 || status >= 300) {
            const apiError = payload?.error?.message || `HTTP ${status}`;
            throw new Error(apiError);
        }

        const responseText = _getResponseText(payload);
        if (!responseText)
            throw new Error('No text in API response');

        return responseText;
    }

    destroy() {
        this._stopThinkingAnimation();
        if (this._interfaceSettings && this._interfaceSettingsChangedId) {
            this._interfaceSettings.disconnect(this._interfaceSettingsChangedId);
            this._interfaceSettingsChangedId = 0;
        }
        this._interfaceSettings = null;
        this._themedActors = [];
        this._session?.abort();
        this._session = null;
        super.destroy();
    }
});

export default class AiBerichtExtension extends Extension {
    enable() {
        this._button = new AiBerichtButton(this);
        Main.panel.addToStatusArea(this.uuid, this._button, 0, 'right');
    }

    disable() {
        this._button?.destroy();
        this._button = null;
    }
}

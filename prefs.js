import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

const DEFAULT_MODEL = 'gpt-5.2-mini';

export default class AiBerichtPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();

        const page = new Adw.PreferencesPage({
            title: 'AI Ticket Report Bar',
            icon_name: 'preferences-system-symbolic',
        });

        const group = new Adw.PreferencesGroup({
            title: 'OpenAI',
            description: 'Configure API access for text correction and ticket report generation.',
        });

        const keyRow = new Adw.PasswordEntryRow({
            title: 'API Key',
            text: settings.get_string('api-key'),
        });
        keyRow.connect('notify::text', () => {
            settings.set_string('api-key', keyRow.text.trim());
        });
        group.add(keyRow);

        const modelRow = new Adw.EntryRow({
            title: 'Model',
            text: settings.get_string('model') || DEFAULT_MODEL,
        });
        modelRow.connect('notify::text', () => {
            settings.set_string('model', modelRow.text.trim() || DEFAULT_MODEL);
        });
        group.add(modelRow);

        page.add(group);
        window.add(page);
    }
}

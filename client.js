// OpenMetaTemplate, client: the Notes tab and its editor. Imported by the
// platform's client/product.js.
import { defineProduct } from '/imports/platform/api.js';
import './both.js';
import './ui/notes.css';
import './ui/notes_tab.html';
import './ui/notes_tab.js';
import './ui/notes_edit.html';
import './ui/notes_edit.js';
// UI SPIKE ONLY (branch ui-spike-daisyui): Tailwind 4 + daisyUI 5. The CSS is built by the Tailwind CLI
// (route b: npm run spike:css); the template is not linked from any page. See ui/spike/README.md.
// (spike 6: its CSS is now built by the platform, scripts/build-ui-css.js, from the classes in tpl_spike.html)
import './ui/spike/tpl_spike.html';
import './ui/spike/tpl_spike.js';
// UI SPIKE ONLY (branch ui-spike-alt): Web Awesome 3 (dependency @awesome.me/webawesome, no build step) and the
// mockup's right panel with Bootstrap/Tabler classes. Not linked from any page. See ui/spike/README.md.
import './ui/spike/wa/tpl_wa.html';
import './ui/spike/wa/tpl_wa.js';
import './ui/spike/tabler/tpl_tabler_panel.html';
import './ui/spike/tabler/tpl_tabler_panel.js';
// UI SPIKE ONLY (branch ui-spike-alt), step 7: the same panel under the platform's Bootstrap, restyled by an override
// scoped to .tpl-bs-skin (tokens, --bs-* variables, a few rules). See ui/spike/README.md, spike 4.
import './ui/spike/bs-skin/tpl_bs_skin.css';
// UI SPIKE ONLY (branch ui-spike-alt): the same panel in daisyUI (prefix tpl:). Its CSS is the layered setup of spike
// 2c: it looks right only with the platform's Bootstrap in @layer bootstrap (ui/spike/platform-patches/01).
import './ui/spike/daisy/tpl_daisy_panel.html';
import './ui/spike/daisy/tpl_daisy_panel.js';

export default defineProduct({
    // What the product draws on the platform's project page. Tab titles are
    // i18n keys.
    projectPage: {
        tabs: [{
            id: 'view-notes',
            title: 'tpl_notes_tab_title',
            icon: 'fa fa-sticky-note',
            template: 'TplNotesTab',
            order: 10
        }]
    }
});

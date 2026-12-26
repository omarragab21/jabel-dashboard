// The settings pages in two groups, as in the sidebar: what the website and the app share, then the website's own.
// The app's own pages are the third group (domain/mobileSettings.js). tests/settingsRules.test.js compares them.
export const SETTINGS_GROUPS = Object.freeze([
  { key: 'general', label: ['الإعدادات العامة', 'General settings'], sections: ['general', 'contact', 'location', 'commerce', 'about', 'privacy', 'terms', 'returns', 'faq'] },
  { key: 'website', label: ['إعدادات الموقع', 'Website settings'], sections: ['homepage', 'producttabs', 'branding', 'careers', 'contact-subjects', 'seo', 'status', 'preview'] },
]);

/** [Arabic, English] name of the group a settings page is in. */
export const settingsGroupLabel = (section) => (SETTINGS_GROUPS.find((group) => group.sections.includes(section)) || SETTINGS_GROUPS[0]).label;

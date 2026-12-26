<script setup>
import { ABOUT_PAGE_GROUPS, aboutPageDefaults } from '../domain/aboutPageContent';
import { normalizePreviewUrl, useSitePreview } from '../composables/useSitePreview';
import { localizeMessage } from '../utils/uiMessages';
import { ref, computed, onMounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import SafeImage from '../components/SafeImage.vue';
import { useI18n } from 'vue-i18n';
import api from '../config/axios';
import settingsService, { saveMobileEntries } from '../services/settingsService';
import { mergeMobileRows, mobileSiteEntries } from '../domain/mobileSiteSettings';
import { safeObjectUrl, sanitizeAssetUrl } from '../utils/adminSecurity';
import { useAdminText } from '../composables/useAdminText';
import ImageCropModal from '../components/ImageCropModal.vue';
import SettingsSkeleton from '../components/SettingsSkeleton.vue';
import ImageCropButton from '../components/ImageCropButton.vue';
import { useImageCrop } from '../composables/useImageCrop';
import { useUnsavedChanges } from '../composables/useUnsavedChanges';
import { useDialog } from '../composables/useDialog';
import { cloneForm, sameForm } from '../domain/formSnapshot';
import BilingualField from '../components/BilingualField.vue';
import FieldVisibility from '../components/FieldVisibility.vue';
import PhoneNumberInput from '../components/PhoneNumberInput.vue';
import { isHidden, isRequiredSetting, settingsProblems } from '../domain/settingsRules';
import { settingsGroupLabel } from '../domain/settingsGroups';
// The colours the website ships with (website/src/style.css: --color-brand-primary and --color-surface-dark-elevated).
import { DEFAULT_TAB_TITLES, PRODUCT_TABS_KEY, normalizeTab, parseProductTabs, resolveProductTabs } from '../domain/productTabs';
import { SOCIAL_KEYS, normalizeSocialLink } from '../domain/socialLinks';
import { NEWS_BAR_KEY, newNewsId, normalizeNewsItem, parseNewsItems, seedNewsItems } from '../domain/newsBar';
import { HOME_SECTIONS_KEY, SECTION_LIMITS, newSectionId, normalizeHomeSection, parseHomeSections, seedHomeSections, sectionProblem } from '../domain/homeSections';

// Only what the colour picker shows while no colour is chosen (nothing is saved from it).
const BRAND_DEFAULTS = Object.freeze({ primary_color: '#000000' });

const { t } = useI18n();
const route = useRoute();
const { tx } = useAdminText();
const { setPreviewUrl } = useSitePreview();
const { cropModal, closeCrop, finishCrop, prepareImage, recropImage } = useImageCrop();
const dialog = useDialog();

// Each settings page (sidebar > Settings) edits one group of settings; the route says which one.
const section = computed(() => route.meta.settingsSection || 'general');
// The same pages under Mobile settings save the app's own copy (mobile_ keys).
const mobile = computed(() => Boolean(route.meta.mobile));
const groupLabel = computed(() => settingsGroupLabel(section.value));
const mobileTitles = computed(() => ({
    homepage: [tx('الصفحة الرئيسية', 'Homepage'), tx('قوائم المنتجات وعناوين الأقسام في الشاشة الرئيسية. قبل أول حفظ يعرض التطبيق صفًا لكل فئة', 'Product lists and section titles of the home screen. Until first saved, the app shows one row per category')],
    producttabs: [tx('تفاصيل المنتج', 'Product details'), tx('تبويبات شاشة المنتج في التطبيق: أسماؤها وترتيبها', 'The tabs of the app product screen: names and order')],
    branding: [tx('الهوية البصرية', 'Visual identity'), tx('لون التطبيق الأساسي، وشعاره في «عن التطبيق»', 'The app primary colour, and its logo in «About the app»')],
}));
const sectionMeta = computed(() => ({
    general: { title: tx('بيانات المتجر', 'Store info'), subtitle: tx('اسم المتجر ووصفه في الموقع والتطبيق', 'Store name and description, on the website and in the app') },
    homepage: { title: tx('الصفحة الرئيسية', 'Homepage'), subtitle: tx('الأقسام المميزة وعناوين أقسام الصفحة الرئيسية', 'Featured categories and homepage section titles') },
    producttabs: { title: tx('تفاصيل المنتج', 'Product details'), subtitle: tx('تبويبات صفحة المنتج بالموقع: أسماؤها وترتيبها وبياناتها', 'Website product page tabs: their names, order and data') },
    commerce: { title: tx('الأسعار والشحن', 'Pricing & shipping'), subtitle: tx('حد الشحن المجاني وتكلفة الشحن ونسبة الضريبة، للموقع والتطبيق', 'Free shipping threshold, shipping cost and tax rate, for the website and the app') },
    contact: { title: tx('الهاتف والبريد والتواصل', 'Phone, email & social'), subtitle: tx('رقم وبريد أساسي وآخر ثانوي ومواقع التواصل، للموقع والتطبيق', 'A main and a second phone and email, and social links, for the website and the app') },
    location: { title: tx('العنوان وساعات العمل', 'Address & working hours'), subtitle: tx('عنوان المتجر ومواعيد العمل، للموقع والتطبيق', 'Store address and opening hours, for the website and the app') },
    newsbar: { title: tx('شريط الأخبار', 'News bar'), subtitle: tx('الأخبار التي تظهر في الشريط الأزرق تحت قائمة الموقع، بالعربي والإنجليزي', 'The news shown in the blue bar under the website menu, in Arabic and English') },
    branding: { title: tx('الهوية البصرية', 'Visual identity'), subtitle: tx('الشعارات وأيقونة المتصفح وصورة مشاركة الرابط والألوان الأساسية', 'Logos, browser icon, link-share image and brand colours') },
    seo: { title: tx('تهيئة محركات البحث', 'Search engine optimization'), subtitle: tx('عنوان الموقع ووصفه وكلماته المفتاحية كما تظهر في جوجل ومحركات البحث', 'The site title, description and keywords as Google and other search engines show them') },
    about: { title: tx('من نحن', 'About us'), subtitle: tx('محتوى صفحة «من نحن» في الموقع وشاشة «عن التطبيق»', 'Content of the website About page and the app About screen') },
    status: { title: tx('حالة الموقع والتطبيق', 'Website & app status'), subtitle: tx('عند الإغلاق تظهر صفحة مغلقة بدلاً من الموقع والتطبيق بالكامل، ولا يمكن التصفح أو الطلب', 'When closed, a closed page replaces the whole website and app: no browsing and no orders') },
    preview: { title: tx('معاينة الموقع', 'Site preview'), subtitle: tx('رابط الموقع الحقيقي الذي يفتحه زر «معاينة الموقع» أعلى لوحة التحكم', 'The live website link opened by the «Preview site» button at the top of the dashboard') },
}[section.value]));
const pageMeta = computed(() => {
    const own = mobile.value ? mobileTitles.value[section.value] : null;
    return own ? { title: own[0], subtitle: own[1] } : sectionMeta.value;
});
// True from the first paint: every Site setup page shows a shimmer until the API answers.
const loading = ref(true);
const isSaving = ref(false);
const settings = ref({
    // Nothing here is made up: every field starts empty and is filled only from the settings API.
    site_name: '',
    // Shown in the browser tab: the Arabic name on the Arabic site, the English name on the English site.
    site_name_ar: '',
    site_name_en: '',
    // Shown in the website footer, in the language being shown.
    site_description_ar: '',
    site_description_en: '',
    free_delivery_threshold: '',
    shipping_cost: '',
    tax_rate: '',
    default_shipping_cost: null,
    vat_percentage: null,
    site_contact_phone: '',
    social_links: {},
    enable_city_shipping: '0',
    use_city_specific_rates: '0',
    default_city_shipping_rate: '0',
    support_phone: '',
    support_phone_secondary: '',
    // Optional fields switched off, comma separated (domain/settingsRules.js).
    hidden_settings: '',
    support_email: '',
    email: '',
    address_ar: '',
    address_en: '',
    working_hours_ar: '',
    working_hours_en: '',
    friday_hours_ar: '',
    friday_hours_en: '',
    logo: null,
    favicon: null,
    footer_logo: null,
    // SEO: what Google and link previews show (title, description, keywords per language, one share image).
    seo_title_ar: '',
    seo_title_en: '',
    seo_description_ar: '',
    seo_description_en: '',
    seo_keywords_ar: '',
    seo_keywords_en: '',
    seo_image: null,
    // Brand colours applied on the website (empty = the website's built-in colours). Stored in the site settings API.
    primary_color: '',
    // Social links start empty: no made-up link is ever filled in or saved. An empty field hides the icon.
    whatsapp: '',
    facebook: '',
    instagram: '',
    x_twitter: '',
    linkedin: '',
    youtube: '',
    snapchat: '',
    tiktok: '',
    home_product_sections: null,
    product_tabs: null,
    home_category_1: null,
    home_category_2: null,
    home_section_category_title_ar: '',
    home_section_category_title_en: '',
    home_section_offers_title_ar: '',
    home_section_offers_title_en: '',
    about_title_ar: '',
    about_title_en: '',
    about_content_ar: '',
    about_content_en: '',
    about_section_2_title_ar: '',
    about_section_2_title_en: '',
    about_section_2_content_ar: '',
    about_section_2_content_en: '',
    about_section_3_title_ar: '',
    about_section_3_title_en: '',
    about_section_3_content_ar: '',
    about_section_3_content_en: '',
    ...aboutPageDefaults(),
    site_preview_url: '',
    // Website status: 'live' (normal), 'construction' or 'updating'. Anything else counts as live.
    site_status: 'live',
    site_status_message_ar: '',
    site_status_message_en: '',
    about_hero_image: null,
    about_image_1: null,
    about_image_2: null,
    about_image_3: null,
});

const categories = ref([]);
const logoPreview = ref(null);

const isCityShippingEnabled = computed(() =>
    settings.value.enable_city_shipping === '1' ||
    settings.value.enable_city_shipping === true ||
    settings.value.enable_city_shipping === 1
);
const isCitySpecificRates = computed(() =>
    settings.value.use_city_specific_rates === '1' ||
    settings.value.use_city_specific_rates === true ||
    settings.value.use_city_specific_rates === 1
);
const faviconPreview = ref(null);
const footerLogoPreview = ref(null);
const aboutImagePreviews = ref({});
const aboutHeroField = { key: 'about_hero_image', label: 'Hero image' };
// The About Us page shows three stacked sections, each with an image, a title and a description.
// Section 1 keeps the original about_title / about_content keys so existing content stays in place.
const aboutSections = [
    {
        number: 1,
        image: 'about_image_1',
        titleAr: 'about_title_ar',
        titleEn: 'about_title_en',
        contentAr: 'about_content_ar',
        contentEn: 'about_content_en',
        placeholders: {
            titleAr: 'عن جبل',
            titleEn: 'About Jabel',
            contentAr: 'جبل متجر متخصص في منتجات الصحة والعناية، يقدم لك منتجات أصلية وتجربة تسوق موثوقة...',
            contentEn: 'Jabel is a store specialising in health and care products, bringing you original products and a trusted shopping experience...',
        },
    },
    {
        number: 2,
        image: 'about_image_2',
        titleAr: 'about_section_2_title_ar',
        titleEn: 'about_section_2_title_en',
        contentAr: 'about_section_2_content_ar',
        contentEn: 'about_section_2_content_en',
        placeholders: {
            titleAr: 'خبرة صيدلانية وتقنية حديثة',
            titleEn: 'Pharmaceutical Expertise & Modern Technology',
            contentAr: 'نجمع بين الخبرة الصيدلانية والتقنية لنقدم لك تجربة تسوق صحية موثوقة...',
            contentEn: 'We combine pharmaceutical expertise and technology to give you a trusted health shopping experience...',
        },
    },
    {
        number: 3,
        image: 'about_image_3',
        titleAr: 'about_section_3_title_ar',
        titleEn: 'about_section_3_title_en',
        contentAr: 'about_section_3_content_ar',
        contentEn: 'about_section_3_content_en',
        placeholders: {
            titleAr: 'قريبون من احتياجاتك',
            titleEn: 'Close to Your Needs',
            contentAr: 'نختار منتجاتنا بعناية لتلبي احتياجاتك الصحية اليومية...',
            contentEn: 'We choose our products carefully to meet your everyday health needs...',
        },
    },
];

const resolveSettingAsset = (value) => {
    if (!value || typeof value !== 'string') return '';
    const normalized = value.trim();
    if (!normalized || normalized === '[]') return '';
    if (/^(https?:|blob:|data:|\/(?![/\\]))/i.test(normalized)) {
        return sanitizeAssetUrl(normalized, '');
    }
    if (/^[/\\]{2}/.test(normalized) || /^(?:javascript|vbscript|file):/i.test(normalized)) {
        return '';
    }
    const storagePath = normalized.replace(/^\/?storage\//i, '');
    const apiOrigin = String(api.defaults.baseURL || '').replace(/\/api\/?$/, '');
    return sanitizeAssetUrl(`${apiOrigin}/storage/${storagePath}`, '');
};

// Fetch Data
const fetchSettings = async () => {
    loading.value = true;
    try {
        const response = await settingsService.getAdminSettings();
        const rows = Array.isArray(response)
            ? response
            : (Array.isArray(response?.data) ? response.data : []);
        const data = mobile.value ? mergeMobileRows(rows) : rows;
        const isIrisAsset = (val) => {
            if (!val) return false;
            const str = String(val).toLowerCase();
            return str.includes('iris') || str.includes('t3jcwn2n2rvkxvcva') || str.includes('dobvpg934hatbpm5') || str.includes('yugdc4mk4vmsf6el');
        };
        data.forEach(s => {
            if (Object.hasOwn(settings.value, s.key)) {
                // Sanitize empty arrays stored as string '[]' or actual empty arrays
                if ((s.value === '' || s.value === null) && typeof settings.value[s.key] === 'string') {
                    // An empty value stays empty (never refilled with a default): the website hides that part.
                    settings.value[s.key] = '';
                } else if (s.value === '[]' || (Array.isArray(s.value) && s.value.length === 0)) {
                    settings.value[s.key] = null;
                } else if (isIrisAsset(s.value)) {
                    // A leftover of the old demo brand is treated as not set.
                    settings.value[s.key] = typeof settings.value[s.key] === 'string' ? '' : null;
                } else {
                    settings.value[s.key] = s.value;
                }
            }
        });

        // Social links: what the website shows is the flat key, else the one inside social_links. The form shows exactly
        // that, so a link cleared and saved stays empty after a reload (nothing is filled back in).
        const socialSetting = data.find((setting) => setting.key === 'social_links');
        const socialLinks = typeof socialSetting?.value === 'string'
            ? (() => { try { return JSON.parse(socialSetting.value); } catch { return {}; } })()
            : socialSetting?.value;
        const nestedLinks = socialLinks && typeof socialLinks === 'object' && !Array.isArray(socialLinks) ? socialLinks : {};
        SOCIAL_KEYS.forEach((key) => {
            const flat = data.find((setting) => setting.key === key)?.value;
            // WhatsApp may still be stored under its older key «whatsapp_url» (the website reads both).
            const legacy = key === 'whatsapp' ? data.find((setting) => setting.key === 'whatsapp_url')?.value : '';
            const value = String(flat ?? '').trim() || String(legacy ?? '').trim() || String(nestedLinks[key] ?? '').trim();
            settings.value[key] = /\.\.\.|…/.test(value) ? '' : value;
        });

        // The public Site API uses these canonical commerce/general keys.
        // Keep the existing dashboard fields readable while persisting both
        // contracts through settingsService.bulkUpdate().
        const defaultShipping = data.find((setting) => setting.key === 'default_shipping_cost')?.value;
        const vatPercentage = data.find((setting) => setting.key === 'vat_percentage')?.value;
        const siteContactPhone = data.find((setting) => setting.key === 'site_contact_phone')?.value;
        if (defaultShipping !== undefined && defaultShipping !== null && defaultShipping !== '') {
            settings.value.shipping_cost = defaultShipping;
        }
        if (vatPercentage !== undefined && vatPercentage !== null && vatPercentage !== '') {
            // The backend stores a percentage (14 = 14%): show it as typed.
            const parsedVat = Number(vatPercentage);
            if (Number.isFinite(parsedVat)) settings.value.tax_rate = parsedVat;
        }
        if (!settings.value.support_phone && siteContactPhone) {
            settings.value.support_phone = siteContactPhone;
        }
        homeSectionsSaved.value = parseHomeSections(settings.value[HOME_SECTIONS_KEY]);
        resetHomeSections();
        newsItemsSaved.value = parseNewsItems(data.find((setting) => setting.key === NEWS_BAR_KEY)?.value);
        resetNewsItems();
        savedSiteStatus.value = SITE_STATUSES.includes(settings.value.site_status) ? settings.value.site_status : 'live';
        resetTabs();
        rememberSaved();
    } catch (error) {
        triggerAlert(t('admin.settings.failed'), 'error');
    } finally {
        loading.value = false;
    }
};

const fetchAllCategories = async () => {
    try {
        const response = await api.get('/v1/dashboard/categories');
        const payload = response.data?.data ?? response.data;
        categories.value = Array.isArray(payload) ? payload : (payload?.data || []);
        // Lists seeded from the older two category fields take the category names as titles.
        if (!homeSectionsSaved.value && !loading.value) {
            const untouched = sameForm(homeSections.value, saved.value.homeSections);
            resetHomeSections();
            if (untouched) saved.value.homeSections = cloneForm(homeSections.value);
        }
    } catch (error) {
        console.error('Failed to fetch categories');
    }
};

onMounted(() => {
    fetchSettings();
    fetchAllCategories();
});
// The website and mobile pages share this component: reload when switching between them.
watch(mobile, () => fetchSettings());

// Actions
// Every settings image goes through the crop modal before it is staged.
// Logos keep their own proportions (and PNG transparency); the favicon is square.
const settingsImageCropOptions = (key) => {
    if (key === 'favicon') {
        return { allowIco: true, defaultRatio: '1:1', fileName: 'favicon', title: tx('قص وضبط أيقونة الموقع (Crop & Resize)', 'Crop & resize favicon') };
    }
    if (key === 'logo' || key === 'footer_logo') {
        return { defaultRatio: 'free', fileName: key, title: tx('قص وضبط الشعار (Crop & Resize)', 'Crop & resize logo') };
    }
    if (key === 'seo_image') {
        return { defaultRatio: '2:1', fileName: 'seo_image', title: tx('قص وضبط صورة مشاركة الرابط (Crop & Resize)', 'Crop & resize link-share image') };
    }
    return {
        defaultRatio: key === aboutHeroField.key ? '16:9' : '4:3',
        fileName: key,
        title: tx('قص وضبط صورة صفحة «من نحن» (Crop & Resize)', 'Crop & resize About page image'),
    };
};

const settingsPreviewRefs = { logo: logoPreview, favicon: faviconPreview, footer_logo: footerLogoPreview };

const stageSettingsImage = (key, file) => {
    settings.value[key] = file;
    const previewRef = settingsPreviewRefs[key];
    if (previewRef) previewRef.value = safeObjectUrl(file, previewRef.value);
    else aboutImagePreviews.value[key] = safeObjectUrl(file, aboutImagePreviews.value[key]);
};

const onSettingsImageChange = async (key, e) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;
    const { file, error } = await prepareImage(picked, settingsImageCropOptions(key));
    if (error) {
        triggerAlert(error, 'error');
        return;
    }
    stageSettingsImage(key, file);
};

const onLogoChange = (e) => onSettingsImageChange('logo', e);
const onFaviconChange = (e) => onSettingsImageChange('favicon', e);
const onFooterLogoChange = (e) => onSettingsImageChange('footer_logo', e);
const onAboutImageChange = (key, e) => onSettingsImageChange(key, e);

// The image currently set for a key: a staged File or the saved backend image.
const settingsImageSource = (key) => {
    const value = settings.value[key];
    if (value instanceof File) return value;
    return resolveSettingAsset(value) || null;
};

const recropSettingsImage = async (key) => {
    const { file, error } = await recropImage(settingsImageSource(key), settingsImageCropOptions(key));
    if (error) triggerAlert(error, 'error');
    if (file) stageSettingsImage(key, file);
};

const aboutImagePreview = (key) => aboutImagePreviews.value[key] || resolveSettingAsset(settings.value[key]);

// Mirrors the website (website/src/domain/about/aboutSections.js): a section shows in a language when it has a
// title or a description in that language; with neither it is hidden from the page.
const filled = (value) => typeof value === 'string' && value.trim() !== '';
const aboutSectionStatus = (section) => {
    const ar = filled(settings.value[section.titleAr]) || filled(settings.value[section.contentAr]);
    const en = filled(settings.value[section.titleEn]) || filled(settings.value[section.contentEn]);
    if (ar && en) return { tone: 'shown', label: tx('ظاهر في الموقع', 'Shown on the site') };
    if (ar) return { tone: 'partial', label: tx('ظاهر بالعربية فقط — الإنجليزية فارغة', 'Arabic only — English is empty') };
    if (en) return { tone: 'partial', label: tx('ظاهر بالإنجليزية فقط — العربية فارغة', 'English only — Arabic is empty') };
    return { tone: 'hidden', label: tx('مخفي من الموقع — العنوان والوصف فارغان', 'Hidden — no title or description') };
};
const aboutSectionHasContent = (section) => [section.titleAr, section.titleEn, section.contentAr, section.contentEn]
    .some((key) => filled(settings.value[key])) || Boolean(settingsImageSource(section.image));

// Clears the section's title, description and image in both languages and saves, so it leaves the site right away.
const deleteAboutSection = async (section) => {
    if (isSaving.value) return;
    const ok = await dialog.confirm(
        `سيتم مسح عنوان ووصف القسم ${section.number} (عربي وإنجليزي) وصورته، وحفظ الإعدادات فوراً، ولن يظهر القسم في صفحة «من نحن».`,
        { type: 'error', title: `حذف القسم ${section.number}؟`, confirmText: 'حذف القسم' },
    );
    if (!ok) return;
    [section.titleAr, section.titleEn, section.contentAr, section.contentEn].forEach((key) => { settings.value[key] = ''; });
    settings.value[section.image] = null;
    delete aboutImagePreviews.value[section.image];
    await saveSettings(tx(`تم حذف القسم ${section.number} من صفحة «من نحن»`, `Section ${section.number} was removed from the About page`));
};

// ── Search engine optimization ───────────────────────────────────────────────────────
// Google shows about 60 characters of the title and 160 of the description; link previews cut at similar lengths.
const SEO_TITLE_GOOD = 60;
const SEO_DESCRIPTION_GOOD = 160;
// The uploaded share image; until one is uploaded the website uses the main logo, so the preview shows that.
const seoImageUploaded = computed(() => aboutImagePreviews.value.seo_image || resolveSettingAsset(settings.value.seo_image));
const seoImagePreview = computed(() => seoImageUploaded.value || resolveSettingAsset(settings.value.logo));
const seoLength = (key) => String(settings.value[key] || '').trim().length;

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const colorPickerValue = (key, fallback) => (HEX_COLOR.test(settings.value[key] || '') ? settings.value[key] : fallback);

// ── Product page tabs ────────────────────────────────────────────────────────
// Each tab has a name (Arabic + English) and the product data it shows. The data itself is filled in
// on each product; here you choose which tabs exist, their order and their names.
// A blank name keeps the default.
const tabsList = ref([]);
const resetTabs = () => {
    tabsList.value = resolveProductTabs(settings.value[PRODUCT_TABS_KEY]).map((tab) => ({ ...tab }));
};

// ── News bar ─────────────────────────────────────────────────────────────────
// The website's news bar shows these items in order; each has an Arabic and an English text.
const newsItemsSaved = ref(null);
const newsItems = ref(seedNewsItems());
const resetNewsItems = () => {
    newsItems.value = newsItemsSaved.value ? newsItemsSaved.value.map((item) => ({ ...item })) : seedNewsItems();
};
const addNewsItem = () => {
    newsItems.value.push(normalizeNewsItem({ id: newNewsId() }));
};
const removeNewsItem = async (index) => {
    const item = newsItems.value[index];
    const ok = await dialog.confirm(
        `سيتم حذف الخبر «${item.text_ar || item.text_en || 'بدون نص'}» من شريط الأخبار بعد الحفظ.`,
        { type: 'error', title: 'حذف الخبر؟', confirmText: 'حذف' },
    );
    if (ok) newsItems.value.splice(index, 1);
};
const moveNewsItem = (index, step) => {
    const target = index + step;
    if (target < 0 || target >= newsItems.value.length) return;
    const list = newsItems.value;
    [list[index], list[target]] = [list[target], list[index]];
};

// ── Website status ─────────────────────────────────────
// The website reads site_status from the settings API: 'live' shows the site; 'construction' and 'updating' show a
// full-page notice instead (with the optional message below, in Arabic and English).
const SITE_STATUSES = ['live', 'construction', 'updating'];
const siteStatus = computed(() => (SITE_STATUSES.includes(settings.value.site_status) ? settings.value.site_status : 'live'));
const savedSiteStatus = ref('live');
const siteStatusOptions = computed(() => [
    { value: 'live', title: tx('الموقع يعمل', 'Website is live'), hint: tx('يشاهد الزوار الموقع بشكله المعتاد.', 'Visitors see the website as usual.') },
    { value: 'construction', title: tx('تحت الإنشاء', 'Under construction'), hint: tx('يشاهد الزوار صفحة «الموقع تحت الإنشاء» بدلاً من الموقع.', 'Visitors see an «under construction» page instead of the site.') },
    { value: 'updating', title: tx('قيد التحديث', 'Updating'), hint: tx('يشاهد الزوار صفحة «جارٍ تحديث الموقع» بدلاً من الموقع.', 'Visitors see an «updating the site» page instead of the site.') },
]);

// ── Homepage product lists ───────────────────────────────────────────────────
// Each list on the website homepage («منتجات مميزة», «وصل حديثاً», or a category's
// products) is one entry of the home_product_sections setting, shown in this order.
const homeSectionsSaved = ref(null);
const homeSections = ref([]);
const resetHomeSections = () => {
    homeSections.value = homeSectionsSaved.value
        ? homeSectionsSaved.value.map((section) => ({ ...section }))
        : seedHomeSections([settings.value.home_category_1, settings.value.home_category_2], categories.value);
};
const categoryLabel = (category) => category?.name_ar || category?.name || category?.name_en || `#${category?.id}`;
const sourceOptions = computed(() => [
    { value: 'featured', label: tx('المنتجات المميزة', 'Featured products') },
    { value: 'new_arrivals', label: tx('وصل حديثاً (الأحدث)', 'New arrivals (newest)') },
    { value: 'category', label: tx('منتجات قسم معيّن', 'Products of a category') },
]);
const addHomeSection = () => {
    homeSections.value.push(normalizeHomeSection({ id: newSectionId(), source: 'category', limit: 4 }));
};
const removeHomeSection = async (index) => {
    const section = homeSections.value[index];
    const ok = await dialog.confirm(
        `سيتم حذف قائمة «${section.title_ar || section.title_en || 'بدون عنوان'}» من الصفحة الرئيسية بعد الحفظ.`,
        { type: 'error', title: 'حذف القائمة؟', confirmText: 'حذف' },
    );
    if (ok) homeSections.value.splice(index, 1);
};
const moveHomeSection = (index, step) => {
    const target = index + step;
    if (target < 0 || target >= homeSections.value.length) return;
    const list = homeSections.value;
    [list[index], list[target]] = [list[target], list[index]];
};
const onSectionCategory = (section) => {
    // A new list takes the category's name as its title until one is typed.
    const category = categories.value.find((item) => String(item.id) === String(section.category_id));
    if (category && !section.title_ar) section.title_ar = category.name_ar || category.name || '';
    if (category && !section.title_en && category.name_en) section.title_en = category.name_en;
};

const socialFields = computed(() => [
    { key: 'whatsapp', label: t('admin.settings.whatsapp'), placeholder: 'https://wa.me/...' },
    { key: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/...' },
    { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/...' },
    { key: 'x_twitter', label: 'X / Twitter', placeholder: 'https://x.com/...' },
    { key: 'linkedin', label: 'LinkedIn', placeholder: 'https://linkedin.com/...' },
    { key: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/...' },
    { key: 'snapchat', label: 'Snapchat', placeholder: 'https://snapchat.com/...' },
    { key: 'tiktok', label: 'TikTok', placeholder: 'https://tiktok.com/@...' },
]);

// Required and format problems of this page; shown under the fields after a refused save, and cleared as they are fixed.
const saveRefused = ref(false);
// Under Mobile settings nothing is required: what is left empty there follows the website's own value.
const currentProblems = () => (mobile.value ? {} : settingsProblems(section.value, settings.value));
const problems = computed(() => (saveRefused.value ? currentProblems() : {}));
watch([section, mobile], () => { saveRefused.value = false; });

const saveSettings = async (successMessage = t('admin.settings.success')) => {
    // Never save while the form is still empty and waiting for the API: it would overwrite the real settings.
    if (loading.value) return;
    const badColor = settings.value.primary_color && !HEX_COLOR.test(String(settings.value.primary_color).trim());
    if (badColor) {
        triggerAlert('اللون يجب أن يكون بصيغة #RRGGBB مثل #660033', 'error');
        return;
    }
    const blocking = Object.values(currentProblems());
    saveRefused.value = blocking.length > 0;
    if (blocking.length) {
        triggerAlert(tx(...blocking[0]), 'error');
        return;
    }
    if (section.value === 'contact') {
        // Each link is turned into a web address (a WhatsApp number becomes a wa.me link, "site.com/page" gets
        // https://); a text that cannot be a link stops the save instead of being dropped without a word.
        const names = { whatsapp: 'WhatsApp', facebook: 'Facebook', instagram: 'Instagram', x_twitter: 'X / Twitter', linkedin: 'LinkedIn', youtube: 'YouTube', snapchat: 'Snapchat', tiktok: 'TikTok' };
        for (const key of SOCIAL_KEYS) {
            const result = normalizeSocialLink(key, settings.value[key]);
            if (result.error) {
                triggerAlert(tx(`رابط ${names[key]} غير صحيح. اكتب الرابط كاملاً أو اتركه فارغاً لإخفاء الأيقونة.`, `The ${names[key]} link is not valid. Enter the full link, or leave it empty to hide the icon.`), 'error');
                return;
            }
            settings.value[key] = result.value;
        }
    }
    if (section.value === 'newsbar') {
        if (newsItems.value.some((item) => !item.text_ar.trim() && !item.text_en.trim())) {
            triggerAlert(tx('اكتب نص كل خبر (بالعربي أو الإنجليزي) أو احذف الخبر الفارغ.', 'Write the text of every news item (Arabic or English), or delete the empty one.'), 'error');
            return;
        }
    }
    if (section.value === 'homepage') {
        const broken = homeSections.value.findIndex((item) => sectionProblem(item));
        if (broken !== -1) {
            triggerAlert(`اختر القسم الذي تُعرض منتجاته في القائمة رقم ${broken + 1}.`, 'error');
            return;
        }
        if (homeSections.value.some((item) => !item.title_ar && !item.title_en)) {
            triggerAlert('اكتب عنوانًا لكل قائمة (بالعربي أو الإنجليزي).', 'error');
            return;
        }
    }
    if (section.value === 'status' && siteStatus.value !== 'live' && siteStatus.value !== savedSiteStatus.value) {
        const closing = siteStatus.value === 'construction' ? tx('تحت الإنشاء', 'under construction') : tx('قيد التحديث', 'updating');
        const ok = await dialog.confirm(
            tx(`سيُغلق الموقع والتطبيق بالكامل: لا تصفح ولا طلبات، وتظهر صفحة «${closing}» إلى أن تعيد الحالة إلى «الموقع يعمل».`, `The whole website and app close: no browsing and no orders. Visitors get the «${closing}» page until you set it back to live.`),
            { type: 'warning', title: tx('تغيير حالة الموقع؟', 'Change the website status?'), confirmText: tx('تأكيد', 'Confirm') },
        );
        if (!ok) return;
    }
    const previewRaw = String(settings.value.site_preview_url ?? '').trim();
    if (previewRaw && !normalizePreviewUrl(previewRaw)) {
        triggerAlert(tx('رابط الموقع غير صحيح. اكتبه مثل https://example.com', 'The site link is not valid. Write it like https://example.com'), 'error');
        return;
    }
    settings.value.site_preview_url = normalizePreviewUrl(previewRaw);
    isSaving.value = true;
    try {
        if (section.value === 'producttabs' || parseProductTabs(settings.value[PRODUCT_TABS_KEY])) {
            settings.value[PRODUCT_TABS_KEY] = tabsList.value.map(normalizeTab);
        }
        if (section.value === 'newsbar' || newsItemsSaved.value) {
            settings.value[NEWS_BAR_KEY] = newsItems.value.map(normalizeNewsItem);
        }
        if (section.value === 'homepage' || homeSectionsSaved.value) {
            settings.value[HOME_SECTIONS_KEY] = homeSections.value.map(normalizeHomeSection);
        }
        // The older single site_name stays in step with the new per-language names.
        const siteName = settings.value.site_name_en || settings.value.site_name_ar || settings.value.site_name;
        // primary_color is an ordinary site setting, saved with everything else.
        if (mobile.value) {
            await saveMobileEntries(mobileSiteEntries(section.value, settings.value));
        } else {
            await settingsService.bulkUpdate({ ...settings.value, site_name: siteName });
            setPreviewUrl(settings.value.site_preview_url);
        }
        savedSiteStatus.value = siteStatus.value;
        rememberSaved();
        triggerAlert(successMessage);
        // Refresh to get full URLs
        fetchSettings();
    } catch (error) {
        if (error?.code === 'SETTINGS_ASSET_UPLOAD_UNSUPPORTED') {
            triggerAlert(t('admin.settings.failed'), 'error');
        } else {
            triggerAlert(t('admin.settings.failed'), 'error');
            console.error('Save failed:', error);
        }
    } finally {
        isSaving.value = false;
    }
};

// Alert State
const showAlert = ref(false);
const alertMessage = ref('');
const alertType = ref('success');

const triggerAlert = (message, type = 'success') => {
    alertMessage.value = localizeMessage(message);
    alertType.value = type;
    showAlert.value = true;
    setTimeout(() => showAlert.value = false, 3000);
};

// ── Unsaved changes ──────────────────────────────────────────────────────────
// Everything the page edits, as it was last loaded or saved.
const editable = () => ({ settings: settings.value, tabs: tabsList.value, news: newsItems.value, homeSections: homeSections.value });
const saved = ref(cloneForm(editable()));
const rememberSaved = () => { saved.value = cloneForm(editable()); };
useUnsavedChanges({
    dirty: computed(() => !loading.value && !sameForm(editable(), saved.value)),
    saving: isSaving,
    notify: triggerAlert,
    discard: () => {
        const back = cloneForm(saved.value);
        settings.value = back.settings;
        tabsList.value = back.tabs;
        newsItems.value = back.news;
        homeSections.value = back.homeSections;
        [logoPreview, faviconPreview, footerLogoPreview].forEach((preview) => { preview.value = safeObjectUrl(null, preview.value) || null; });
        Object.values(aboutImagePreviews.value).forEach((url) => safeObjectUrl(null, url));
        aboutImagePreviews.value = {};
        saveRefused.value = false;
    },
});
</script>

<template>
  <div class="settings-page p-6">
    <ImageCropModal v-bind="cropModal" @close="closeCrop" @cropped="finishCrop" />
    <!-- Breadcrumbs -->
    <div class="breadcrumb mb-4">
       <span>{{ t('admin.profile.dashboard') }}</span>
       <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
       <span>{{ mobile ? tx('إعدادات الموبايل', 'Mobile settings') : tx(...groupLabel) }}</span>
       <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
       <span class="active">{{ pageMeta.title }}</span>
    </div>

    <!-- Header -->
    <div class="header-section mb-6">
        <div class="page-title-area">
            <div class="title-with-icon">
                <div class="icon-box">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                </div>
                <div>
                    <h1>{{ pageMeta.title }}</h1>
                    <p>{{ pageMeta.subtitle }}</p>
                </div>
            </div>
        </div>
        <div class="left-actions">
            <button class="save-btn" @click="saveSettings()" :disabled="isSaving || loading">
               <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
               {{ isSaving ? t('admin.settings.saving') : t('admin.settings.save') }}
            </button>
        </div>
    </div>

    <!-- Content Sections -->
    <div class="settings-content shadow-sm" :class="{ 'is-loading': loading }" :aria-busy="loading">
        <SettingsSkeleton v-if="loading" :rows="section === 'about' || section === 'homepage' ? 10 : 6" data-testid="settings-skeleton" />
        <!-- Site settings: name + description -->
        <div v-if="mobile" class="info-alert mobile-note" data-testid="mobile-scope-note">
            {{ ['homepage', 'newsbar'].includes(section)
                ? tx('المعروض هنا يبدأ من إعدادات الموقع، ولا يظهر في التطبيق إلا بعد الحفظ.', 'This starts from the website settings and reaches the app only once saved.')
                : tx('قبل أول حفظ يأخذ التطبيق قيم الموقع. بعد الحفظ تبقى له قيمه حتى لو تغيّر الموقع.', 'Until first saved the app uses the website values. After saving it keeps its own, even if the website changes.') }}
        </div>
        <div v-if="section === 'general'" class="tab-pane fade-in">
            <div class="form-grid">
                <BilingualField class="form-group" required="ar" :invalid-ar="Boolean(problems.site_name)" :ar="settings.site_name_ar" :en="settings.site_name_en" testid="site-name">
                    <template #label><label>{{ tx('اسم المتجر', 'Store name') }} <span v-if="isRequiredSetting('site_name')" class="req">*</span></label></template>
                    <template #default="{ lang }">
                        <input v-show="lang === 'ar'" type="text" v-model="settings.site_name_ar" dir="rtl" placeholder="اسم المتجر بالعربي" data-testid="site-name-ar" />
                        <input v-show="lang === 'en'" type="text" v-model="settings.site_name_en" dir="ltr" placeholder="Store name in English" class="ltr-input" data-testid="site-name-en" />
                        <small class="field-hint">{{ lang === 'ar' ? tx('يظهر في تبويب المتصفح عندما يكون الموقع بالعربي.', 'Shown in the browser tab when the site is in Arabic.') : tx('يظهر في تبويب المتصفح عندما يكون الموقع بالإنجليزي.', 'Shown in the browser tab when the site is in English.') }}</small>
                        <span v-if="problems.site_name" class="field-error" role="alert" data-testid="error-site_name">{{ tx(...problems.site_name) }}</span>
                    </template>
                </BilingualField>
                <BilingualField class="form-group" :ar="settings.site_description_ar" :en="settings.site_description_en" testid="site-description">
                    <template #label><span class="label-row"><label>{{ tx('وصف المتجر', 'Store description') }}</label><FieldVisibility v-model="settings.hidden_settings" field="site_description" :label="tx('وصف المتجر', 'Store description')" /></span></template>
                    <template #default="{ lang }">
                        <textarea v-show="lang === 'ar'" v-model="settings.site_description_ar" rows="3" maxlength="300" dir="rtl" placeholder="نبذة قصيرة تظهر في فوتر الموقع وفي «عن التطبيق»" data-testid="site-description-ar"></textarea>
                        <textarea v-show="lang === 'en'" v-model="settings.site_description_en" rows="3" maxlength="300" dir="ltr" placeholder="A short note shown in the website footer and in About the app" class="ltr-input" data-testid="site-description-en"></textarea>
                    </template>
                </BilingualField>
            </div>
        </div>

        <!-- Site preview link -->
        <div v-if="section === 'preview'" class="tab-pane fade-in">
            <div class="form-grid">
                <div class="form-group full-width">
                    <label>{{ tx('رابط الموقع', 'Website link') }}</label>
                    <div class="preview-url-field">
                        <span class="preview-url-icon"><svg width="16" height="16" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 512"><path fill="currentColor" d="M579.8 267.7c56.5-56.5 56.5-148 0-204.5c-50-50-128.8-56.5-186.3-15.4l-1.6 1.1c-14.4 10.3-17.7 30.3-7.4 44.6s30.3 17.7 44.6 7.4l1.6-1.1c32.1-22.9 76-19.3 103.8 8.6c31.5 31.5 31.5 82.5 0 114L422.3 334.8c-31.5 31.5-82.5 31.5-114 0c-27.9-27.9-31.5-71.8-8.6-103.8l1.1-1.6c10.3-14.4 6.9-34.4-7.4-44.6s-34.4-6.9-44.6 7.4l-1.1 1.6C206.5 251.2 213 330 263 380c56.5 56.5 148 56.5 204.5 0L579.8 267.7zM60.2 244.3c-56.5 56.5-56.5 148 0 204.5c50 50 128.8 56.5 186.3 15.4l1.6-1.1c14.4-10.3 17.7-30.3 7.4-44.6s-30.3-17.7-44.6-7.4l-1.6 1.1c-32.1 22.9-76 19.3-103.8-8.6C74 372 74 321 105.5 289.5L217.7 177.2c31.5-31.5 82.5-31.5 114 0c27.9 27.9 31.5 71.8 8.6 103.9l-1.1 1.6c-10.3 14.4-6.9 34.4 7.4 44.6s34.4 6.9 44.6-7.4l1.1-1.6C433.5 260.8 427 182 377 132c-56.5-56.5-148-56.5-204.5 0L60.2 244.3z"/></svg></span>
                        <input type="url" v-model="settings.site_preview_url" :placeholder="tx('مثال: https://example.com', 'e.g. https://example.com')" dir="ltr" class="url-input" data-testid="site-preview-url" />
                        <a
                            v-if="normalizePreviewUrl(settings.site_preview_url)"
                            class="preview-url-open"
                            :href="normalizePreviewUrl(settings.site_preview_url)"
                            target="_blank"
                            rel="noopener noreferrer"
                            data-testid="site-preview-open"
                        ><svg width="14" height="14" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="currentColor" d="M320 0c-17.7 0-32 14.3-32 32s14.3 32 32 32h82.7L201.4 265.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L448 109.3V192c0 17.7 14.3 32 32 32s32-14.3 32-32V32c0-17.7-14.3-32-32-32H320zM80 32C35.8 32 0 67.8 0 112V432c0 44.2 35.8 80 80 80H400c44.2 0 80-35.8 80-80V320c0-17.7-14.3-32-32-32s-32 14.3-32 32V432c0 8.8-7.2 16-16 16H80c-8.8 0-16-7.2-16-16V112c0-8.8 7.2-16 16-16H192c17.7 0 32-14.3 32-32s-14.3-32-32-32H80z"/></svg><span>{{ tx('فتح', 'Open') }}</span></a>
                    </div>
                    <small class="field-hint">{{ tx('اكتب رابط الموقع الحقيقي واضغط «حفظ». بعدها زر «معاينة الموقع» أعلى لوحة التحكم يفتح الموقع في تبويب جديد.', 'Enter the live website link and press Save. The «Preview site» button at the top of the dashboard then opens the site in a new tab.') }}</small>
                </div>
            </div>
        </div>

        <!-- Pricing & shipping -->
        <div v-if="section === 'commerce'" class="tab-pane fade-in">
            <div class="form-grid">
                <div class="form-group">
                    <label>{{ t('admin.settings.free_delivery') }} ({{ t('admin.dashboard.sar') }}) <span v-if="isRequiredSetting('free_delivery_threshold')" class="req">*</span></label>
                    <input type="text" inputmode="decimal" v-model="settings.free_delivery_threshold" placeholder="0" />
                    <small class="field-hint">{{ tx('اختياري: اتركه فارغًا أو صفرًا فلا يظهر عرض الشحن المجاني.', 'Optional: left empty or zero, no free delivery offer is shown.') }}</small>
                    <span v-if="problems.free_delivery_threshold" class="field-error" role="alert" data-testid="error-free_delivery_threshold">{{ tx(...problems.free_delivery_threshold) }}</span>
                </div>
                <div class="form-group">
                    <label>{{ t('admin.settings.shipping_cost') }} ({{ t('admin.dashboard.sar') }}) <span v-if="isRequiredSetting('shipping_cost')" class="req">*</span></label>
                    <input type="text" inputmode="decimal" v-model="settings.shipping_cost" placeholder="0" />
                    <span v-if="problems.shipping_cost" class="field-error" role="alert" data-testid="error-shipping_cost">{{ tx(...problems.shipping_cost) }}</span>
                </div>
                <div class="form-group">
                    <label>{{ t('admin.settings.tax_rate') }} (%) <span v-if="isRequiredSetting('tax_rate')" class="req">*</span></label>
                    <input type="text" inputmode="decimal" v-model="settings.tax_rate" placeholder="0" />
                    <span v-if="problems.tax_rate" class="field-error" role="alert" data-testid="error-tax_rate">{{ tx(...problems.tax_rate) }}</span>
                </div>
            </div>
        </div>

        <!-- Contact: a main and a second phone and email, then the social links -->
        <div v-if="section === 'contact'" class="tab-pane fade-in">
            <p class="field-hint pane-note">{{ tx('الحقول التي عليها * مطلوبة. الباقي اختياري: إذا تُرك فارغًا أو أُخفي فلا يظهر في الموقع أو التطبيق ولا يترك فراغًا مكانه.', 'Fields marked * are required. The rest are optional: left empty or hidden, they do not show on the website or in the app and leave no gap.') }}</p>
            <h3 class="pane-subheading">{{ tx('أرقام الهاتف', 'Phone numbers') }}</h3>
            <div class="form-grid" data-testid="contact-phones">
                <div class="form-group">
                    <span class="label-row"><label for="setting-support_phone">{{ tx('رقم الهاتف الأساسي', 'Main phone number') }} <span v-if="isRequiredSetting('support_phone')" class="req">*</span></label></span>
                    <PhoneNumberInput
                        v-model="settings.support_phone"
                        input-id="setting-support_phone"
                        class="settings-phone"
                        :error="Boolean(problems.support_phone)"
                        :country-label="tx('الدولة', 'Country')"
                        :plain-label="tx('رقم موحّد أو مجاني (بدون مفتاح دولة)', 'Free or unified number (no country code)')"
                    />
                    <span v-if="problems.support_phone" class="field-error" role="alert" data-testid="error-support_phone">{{ tx(...problems.support_phone) }}</span>
                </div>
                <div class="form-group" :class="{ 'is-hidden-field': isHidden(settings.hidden_settings, 'support_phone_secondary') }">
                    <span class="label-row"><label for="setting-support_phone_secondary">{{ tx('رقم الهاتف الثانوي', 'Second phone number') }} <span v-if="isRequiredSetting('support_phone_secondary')" class="req">*</span></label><FieldVisibility v-model="settings.hidden_settings" field="support_phone_secondary" :label="tx('رقم الهاتف الثانوي', 'Second phone number')" /></span>
                    <PhoneNumberInput
                        v-model="settings.support_phone_secondary"
                        input-id="setting-support_phone_secondary"
                        class="settings-phone"
                        :error="Boolean(problems.support_phone_secondary)"
                        :country-label="tx('الدولة', 'Country')"
                        :plain-label="tx('رقم موحّد أو مجاني (بدون مفتاح دولة)', 'Free or unified number (no country code)')"
                    />
                    <span v-if="problems.support_phone_secondary" class="field-error" role="alert" data-testid="error-support_phone_secondary">{{ tx(...problems.support_phone_secondary) }}</span>
                </div>
            </div>
            <h3 class="pane-subheading">{{ tx('البريد الإلكتروني', 'Email') }}</h3>
            <div class="form-grid" data-testid="contact-emails">
                <div class="form-group">
                    <span class="label-row"><label for="setting-email">{{ tx('البريد الإلكتروني الأساسي', 'Main email') }} <span v-if="isRequiredSetting('email')" class="req">*</span></label></span>
                    <input id="setting-email" type="email" v-model.trim="settings.email" placeholder="name@example.com" class="ltr-input" />
                    <span v-if="problems.email" class="field-error" role="alert" data-testid="error-email">{{ tx(...problems.email) }}</span>
                </div>
                <div class="form-group" :class="{ 'is-hidden-field': isHidden(settings.hidden_settings, 'support_email') }">
                    <span class="label-row"><label for="setting-support_email">{{ tx('البريد الإلكتروني الثانوي', 'Second email') }} <span v-if="isRequiredSetting('support_email')" class="req">*</span></label><FieldVisibility v-model="settings.hidden_settings" field="support_email" :label="tx('البريد الإلكتروني الثانوي', 'Second email')" /></span>
                    <input id="setting-support_email" type="email" v-model.trim="settings.support_email" placeholder="name@example.com" class="ltr-input" />
                    <span v-if="problems.support_email" class="field-error" role="alert" data-testid="error-support_email">{{ tx(...problems.support_email) }}</span>
                </div>
            </div>
            <h3 class="pane-subheading">{{ tx('مواقع التواصل الاجتماعي', 'Social media') }}</h3>
            <div class="form-grid" data-testid="contact-social">
                <div v-for="social in socialFields" :key="social.key" class="form-group" :class="{ 'is-hidden-field': isHidden(settings.hidden_settings, social.key) }">
                    <span class="label-row"><label :for="`setting-${social.key}`">{{ social.label }}</label><FieldVisibility v-model="settings.hidden_settings" :field="social.key" :label="social.label" /></span>
                    <input :id="`setting-${social.key}`" type="text" v-model="settings[social.key]" :placeholder="social.placeholder" class="ltr-input" />
                </div>
            </div>
        </div>

        <!-- Address & working hours -->
        <div v-if="section === 'location'" class="tab-pane fade-in">
            <div class="form-grid">
                <BilingualField class="form-group full-width" required="ar" :invalid-ar="Boolean(problems.address)" :ar="settings.address_ar" :en="settings.address_en" testid="address">
                    <template #label><label>{{ tx('العنوان', 'Address') }} <span v-if="isRequiredSetting('address')" class="req">*</span></label></template>
                    <template #default="{ lang }">
                        <textarea v-show="lang === 'ar'" v-model="settings.address_ar" rows="2" dir="rtl" placeholder="المملكة الأردنية الهاشمية - عمّان" data-testid="address-ar"></textarea>
                        <textarea v-show="lang === 'en'" v-model="settings.address_en" rows="2" dir="ltr" placeholder="Hashemite Kingdom of Jordan - Amman" class="ltr-input" data-testid="address-en"></textarea>
                        <span v-if="problems.address" class="field-error" role="alert" data-testid="error-address">{{ tx(...problems.address) }}</span>
                    </template>
                </BilingualField>

                <div class="form-group full-width">
                    <small class="field-hint">{{ tx('ساعات العمل وساعات الجمعة تظهر في فوتر الموقع وصفحة «تواصل معنا» وشاشة «عن التطبيق». اكتب اليوم والوقت معًا مثل: السبت - الخميس: 9:00 ص - 10:00 م', 'Working hours and Friday hours show in the website footer, the Contact page and the app About screen. Write the day and time together, e.g. Saturday - Thursday: 9:00 AM - 10:00 PM') }}</small>
                </div>
                <BilingualField class="form-group full-width" :ar="settings.working_hours_ar" :en="settings.working_hours_en" testid="working-hours">
                    <template #label><span class="label-row"><label>{{ tx('ساعات العمل', 'Working hours') }}</label><FieldVisibility v-model="settings.hidden_settings" field="working_hours" :label="tx('ساعات العمل', 'Working hours')" /></span></template>
                    <template #default="{ lang }">
                        <input v-show="lang === 'ar'" type="text" v-model="settings.working_hours_ar" dir="rtl" placeholder="السبت - الخميس: 9:00 ص - 10:00 م" data-testid="working-hours-ar" />
                        <input v-show="lang === 'en'" type="text" v-model="settings.working_hours_en" dir="ltr" placeholder="Saturday - Thursday: 9:00 AM - 10:00 PM" class="ltr-input" data-testid="working-hours-en" />
                    </template>
                </BilingualField>
                <BilingualField class="form-group full-width" :ar="settings.friday_hours_ar" :en="settings.friday_hours_en" testid="friday-hours">
                    <template #label><span class="label-row"><label>{{ tx('ساعات يوم الجمعة', 'Friday hours') }}</label><FieldVisibility v-model="settings.hidden_settings" field="friday_hours" :label="tx('ساعات يوم الجمعة', 'Friday hours')" /></span></template>
                    <template #default="{ lang }">
                        <input v-show="lang === 'ar'" type="text" v-model="settings.friday_hours_ar" dir="rtl" placeholder="الجمعة: 4:00 م - 10:00 م" data-testid="friday-hours-ar" />
                        <input v-show="lang === 'en'" type="text" v-model="settings.friday_hours_en" dir="ltr" placeholder="Friday: 4:00 PM - 10:00 PM" class="ltr-input" data-testid="friday-hours-en" />
                    </template>
                </BilingualField>

            </div>
        </div>

        <!-- News bar Tab -->
        <div v-if="section === 'newsbar'" class="tab-pane fade-in">
            <div class="form-grid">
                <div class="form-group full-width">
                    <div class="info-alert">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                        {{ tx('الأخبار تظهر في الشريط الأزرق تحت قائمة الموقع بنفس الترتيب هنا. الزائر يرى النص العربي في الموقع العربي والإنجليزي في الموقع الإنجليزي، وإن نقصت إحدى اللغتين يظهر النص الآخر.', 'News shows in the blue bar under the website menu in this order. Visitors see the Arabic text on the Arabic site and the English text on the English site; if one language is missing the other is shown.') }}
                    </div>
                </div>

                <div class="form-group full-width home-lists" data-testid="news-items">
                    <div v-for="(item, index) in newsItems" :key="item.id" class="home-list-card" :class="{ 'is-off': !item.is_active }" :data-testid="`news-item-${index}`">
                        <div class="home-list-head">
                            <span class="home-list-number">{{ index + 1 }}</span>
                            <strong class="home-list-title">{{ item.text_ar || item.text_en || tx('خبر بدون نص', 'Untitled news item') }}</strong>
                            <label class="home-list-toggle">
                                <input type="checkbox" v-model="item.is_active" />
                                <span>{{ item.is_active ? tx('ظاهر', 'Shown') : tx('مخفي', 'Hidden') }}</span>
                            </label>
                            <div class="home-list-actions">
                                <button type="button" class="icon-btn" :disabled="index === 0" :title="tx('تحريك لأعلى', 'Move up')" @click="moveNewsItem(index, -1)">▲</button>
                                <button type="button" class="icon-btn" :disabled="index === newsItems.length - 1" :title="tx('تحريك لأسفل', 'Move down')" @click="moveNewsItem(index, 1)">▼</button>
                                <button type="button" class="icon-btn danger" :title="tx('حذف الخبر', 'Delete news item')" @click="removeNewsItem(index)">✕</button>
                            </div>
                        </div>
                        <div class="home-list-grid">
                            <BilingualField class="form-group full-width" :ar="item.text_ar" :en="item.text_en" :testid="`news-item-${index}-text`">
                                <template #label><label>{{ tx('النص', 'Text') }}</label></template>
                                <template #default="{ lang }">
                                    <input v-show="lang === 'ar'" type="text" v-model="item.text_ar" dir="rtl" placeholder="نصائح صيدلانية موثوقة..." :data-testid="`news-item-${index}-text-ar`" />
                                    <input v-show="lang === 'en'" type="text" v-model="item.text_en" dir="ltr" placeholder="Trusted pharmacy advice..." class="ltr-input" :data-testid="`news-item-${index}-text-en`" />
                                </template>
                            </BilingualField>
                        </div>
                    </div>
                    <p v-if="!newsItems.length" class="home-lists-empty">{{ tx('لا توجد أخبار: الشريط لن يظهر في الموقع.', 'No news items: the bar will not show on the website.') }}</p>
                    <button type="button" class="add-list-btn" data-testid="news-item-add" @click="addNewsItem">+ {{ tx('إضافة خبر', 'Add a news item') }}</button>
                </div>
            </div>
        </div>

        <!-- Website status Tab -->
        <div v-if="section === 'status'" class="tab-pane fade-in" data-testid="site-status-pane">
            <div class="form-grid">
                <div class="form-group full-width">
                    <label>{{ tx('حالة الموقع', 'Website status') }}</label>
                    <div class="status-options" role="radiogroup" :aria-label="tx('حالة الموقع', 'Website status')">
                        <label v-for="option in siteStatusOptions" :key="option.value" class="status-option" :class="[`is-${option.value}`, { active: siteStatus === option.value }]" :data-testid="`site-status-${option.value}`">
                            <input type="radio" name="site_status" :value="option.value" v-model="settings.site_status" />
                            <span class="status-dot" aria-hidden="true"></span>
                            <span class="status-text"><strong>{{ option.title }}</strong><small>{{ option.hint }}</small></span>
                        </label>
                    </div>
                    <small class="field-hint">{{ tx('اضغط «حفظ» لتطبيق الحالة. تبقى لوحة التحكم تعمل دائماً، ومن كان يتصفح الموقع أو التطبيق وقتها يُغلق عنده خلال نصف دقيقة تقريباً.', 'Press Save to apply. This dashboard always keeps working; anyone browsing the website or the app at that moment is closed out within about half a minute.') }}</small>
                </div>
                <BilingualField v-if="siteStatus !== 'live'" class="form-group full-width" :ar="settings.site_status_message_ar" :en="settings.site_status_message_en" testid="site-status-message">
                    <template #label><label>{{ tx('رسالة للزوار (اختياري)', 'Message for visitors (optional)') }}</label></template>
                    <template #default="{ lang }">
                        <textarea v-show="lang === 'ar'" v-model="settings.site_status_message_ar" rows="3" maxlength="300" dir="rtl" placeholder="مثال: نعمل على تطوير الموقع، وسيعود إلى الخدمة قريباً" data-testid="site-status-message-ar"></textarea>
                        <textarea v-show="lang === 'en'" v-model="settings.site_status_message_en" rows="3" maxlength="300" dir="ltr" placeholder="e.g. We are improving the site and will be back soon" class="ltr-input" data-testid="site-status-message-en"></textarea>
                        <small class="field-hint">{{ tx('تظهر أسفل العنوان في صفحة الزوار. وإذا تُركت فارغة تظهر الرسالة الافتراضية.', 'Shown under the title on the visitors page. Left empty, the default message is shown.') }}</small>
                    </template>
                </BilingualField>
            </div>
        </div>

        <!-- Homepage Sections Tab -->
        <div v-if="section === 'homepage'" class="tab-pane fade-in">
            <div class="form-grid">
                <div class="form-group full-width">
                    <div class="info-alert">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                        {{ tx('قوائم المنتجات في الصفحة الرئيسية تظهر بنفس الترتيب هنا. لكل قائمة عنوان ومصدر للمنتجات، و«عرض الكل» يفتح القسم المختار.', 'Product lists show on the homepage in this order. Each list has a title and a product source; «View all» opens the chosen category.') }}
                    </div>
                </div>

                <div class="form-group full-width home-lists" data-testid="home-lists">
                    <div v-for="(item, index) in homeSections" :key="item.id" class="home-list-card" :class="{ 'is-off': !item.is_active }" :data-testid="`home-list-${index}`">
                        <div class="home-list-head">
                            <span class="home-list-number">{{ index + 1 }}</span>
                            <strong class="home-list-title">{{ item.title_ar || item.title_en || tx('قائمة بدون عنوان', 'Untitled list') }}</strong>
                            <label class="home-list-toggle">
                                <input type="checkbox" v-model="item.is_active" />
                                <span>{{ item.is_active ? tx('ظاهرة', 'Shown') : tx('مخفية', 'Hidden') }}</span>
                            </label>
                            <div class="home-list-actions">
                                <button type="button" class="icon-btn" :disabled="index === 0" :title="tx('تحريك لأعلى', 'Move up')" @click="moveHomeSection(index, -1)">▲</button>
                                <button type="button" class="icon-btn" :disabled="index === homeSections.length - 1" :title="tx('تحريك لأسفل', 'Move down')" @click="moveHomeSection(index, 1)">▼</button>
                                <button type="button" class="icon-btn danger" :title="tx('حذف القائمة', 'Delete list')" @click="removeHomeSection(index)">✕</button>
                            </div>
                        </div>
                        <div class="home-list-grid">
                            <BilingualField class="form-group" :ar="item.title_ar" :en="item.title_en" :testid="`home-section-${index}-title`">
                                <template #label><label>{{ tx('العنوان', 'Title') }}</label></template>
                                <template #default="{ lang }">
                                    <input v-show="lang === 'ar'" type="text" v-model.trim="item.title_ar" dir="rtl" placeholder="منتجات مميزة" :data-testid="`home-section-${index}-title-ar`" />
                                    <input v-show="lang === 'en'" type="text" v-model.trim="item.title_en" dir="ltr" placeholder="Featured Products" class="ltr-input" :data-testid="`home-section-${index}-title-en`" />
                                </template>
                            </BilingualField>
                            <div class="form-group">
                                <label>{{ tx('المنتجات المعروضة', 'Products shown') }}</label>
                                <select v-model="item.source" class="custom-select-v2" @change="item.source !== 'category' && (item.category_id = null)">
                                    <option v-for="option in sourceOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
                                </select>
                            </div>
                            <div v-if="item.source === 'category'" class="form-group">
                                <label>{{ tx('القسم', 'Category') }} <span class="req">*</span></label>
                                <select v-model="item.category_id" class="custom-select-v2" :class="{ 'has-error': !item.category_id }" @change="onSectionCategory(item)">
                                    <option :value="null">{{ tx('اختر القسم', 'Choose a category') }}</option>
                                    <option v-for="cat in categories" :key="cat.id" :value="String(cat.id)">{{ categoryLabel(cat) }}</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label>{{ tx('عدد المنتجات', 'Number of products') }}</label>
                                <select v-model.number="item.limit" class="custom-select-v2">
                                    <option v-for="n in SECTION_LIMITS" :key="n" :value="n">{{ n }}</option>
                                </select>
                            </div>
                        </div>
                    </div>
                    <p v-if="!homeSections.length" class="home-lists-empty">{{ tx('لا توجد قوائم منتجات في الصفحة الرئيسية.', 'No product lists on the homepage.') }}</p>
                    <button type="button" class="add-list-btn" data-testid="home-list-add" @click="addHomeSection">+ {{ tx('إضافة قائمة منتجات', 'Add a product list') }}</button>
                </div>

                <div class="form-group full-width" style="grid-column: span 2; border-top: 1px solid #f3f4f6; padding-top: 30px; margin-top: 10px;">
                    <h3 style="font-size: 1.1rem; font-weight: 800; color: #1f2937; margin: 0 0 20px 0;">{{ t('admin.settings.home_titles') }}</h3>
                </div>
                
                <BilingualField class="form-group" :ar="settings.home_section_category_title_ar" :en="settings.home_section_category_title_en" testid="home-category-title">
                    <template #label><label>{{ tx('عنوان قسم الفئات', 'Category section title') }}</label></template>
                    <template #default="{ lang }">
                        <input v-show="lang === 'ar'" type="text" v-model="settings.home_section_category_title_ar" dir="rtl" placeholder="تسوّق حسب الفئة" data-testid="home-category-title-ar" />
                        <input v-show="lang === 'en'" type="text" v-model="settings.home_section_category_title_en" dir="ltr" placeholder="Shop by Category" class="ltr-input" data-testid="home-category-title-en" />
                    </template>
                </BilingualField>
                
                <BilingualField class="form-group" :ar="settings.home_section_offers_title_ar" :en="settings.home_section_offers_title_en" testid="home-offers-title">
                    <template #label><label>{{ tx('عنوان قسم العروض', 'Offers section title') }}</label></template>
                    <template #default="{ lang }">
                        <input v-show="lang === 'ar'" type="text" v-model="settings.home_section_offers_title_ar" dir="rtl" placeholder="العروض المميزة" data-testid="home-offers-title-ar" />
                        <input v-show="lang === 'en'" type="text" v-model="settings.home_section_offers_title_en" dir="ltr" placeholder="Featured Offers" class="ltr-input" data-testid="home-offers-title-en" />
                    </template>
                </BilingualField>
            </div>
        </div>
        <!-- Product page tabs -->
        <div v-if="section === 'producttabs'" class="tab-pane fade-in">
            <div class="form-grid">
                <div class="form-group full-width">
                    <div class="info-alert">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                        {{ tx('غيّر اسم كل تبويب من تبويبات صفحة المنتج بالعربية والإنجليزية. يعرض كل تبويب بيانات من المنتج نفسه (تُملأ عند تعديل المنتج)، والتبويب الذي لا تتوفر له بيانات لا يظهر. تبويب «التقييمات» ثابت. وتظهر الأسماء أيضًا في خانات إضافة المنتج.', 'Rename each product page tab in Arabic and English. Each tab shows data from the product itself (filled in when editing the product); a tab with no data is hidden. «Reviews» is fixed. The names also label the fields in the product form.') }}
                    </div>
                </div>

                <div class="form-group full-width home-lists" data-testid="product-tabs-list">
                    <div v-for="(tab, index) in tabsList" :key="tab.source" class="home-list-card" :data-testid="`product-tab-${index}`">
                        <div class="home-list-head">
                            <span class="home-list-number">{{ index + 1 }}</span>
                            <strong class="home-list-title">{{ tab.title_ar || tab.title_en || DEFAULT_TAB_TITLES[tab.source].ar }}</strong>
                        </div>
                        <div class="home-list-grid">
                            <BilingualField class="form-group" :ar="tab.title_ar" :en="tab.title_en" :testid="`product-tab-${index}-title`">
                                <template #label><label>{{ tx('الاسم', 'Name') }}</label></template>
                                <template #default="{ lang }">
                                    <input v-show="lang === 'ar'" type="text" v-model="tab.title_ar" dir="rtl" :placeholder="DEFAULT_TAB_TITLES[tab.source].ar" :data-testid="`product-tab-${index}-title-ar`" />
                                    <input v-show="lang === 'en'" type="text" v-model="tab.title_en" dir="ltr" :placeholder="DEFAULT_TAB_TITLES[tab.source].en" class="ltr-input" :data-testid="`product-tab-${index}-title-en`" />
                                </template>
                            </BilingualField>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Visual identity: logos, favicon, colours -->
        <div v-if="section === 'branding'" class="tab-pane fade-in">
            <div class="form-grid">
                <div class="form-group full-width">
                    <label>{{ t('admin.settings.logo') }} <span v-if="!mobile && isRequiredSetting('logo')" class="req">*</span></label>
                    <span v-if="problems.logo" class="field-error" role="alert" data-testid="error-logo">{{ tx(...problems.logo) }}</span>
                    <div class="logo-upload-container">
                        <div class="logo-preview-box">
                            <img v-if="logoPreview" :src="logoPreview" />
                            <img v-else :src="resolveSettingAsset(settings.logo) || '/brand/tijara-logo-full.png'" />
                        </div>
                        <div class="upload-info">
                            <p>{{ t('admin.settings.upload_logo_hint') }}</p>
                            <div class="upload-btn-wrapper">
                                <button class="btn-outline-upload">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                                    {{ t('admin.settings.choose_logo') }}
                                </button>
                                <input type="file" @change="onLogoChange" accept="image/*" />
                            </div>
                            <ImageCropButton v-if="settingsImageSource('logo')" style="margin-top: 0.5rem;" @crop="recropSettingsImage('logo')" />
                            <span>{{ t('admin.settings.main_logo_note') }}</span>
                        </div>
                    </div>
                </div>

                <div v-if="!mobile" class="form-group full-width">
                    <label>{{ t('admin.settings.footer_logo') }}</label>
                    <div class="logo-upload-container">
                        <div class="logo-preview-box dark">
                            <img v-if="footerLogoPreview" :src="footerLogoPreview" />
                            <img v-else :src="resolveSettingAsset(settings.footer_logo) || '/brand/tijara-logo-full.png'" />
                        </div>
                        <div class="upload-info">
                            <p>{{ t('admin.settings.upload_footer_hint') }}</p>
                            <div class="upload-btn-wrapper">
                                <button class="btn-outline-upload">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                                    {{ t('admin.settings.choose_footer_logo') }}
                                </button>
                                <input type="file" @change="onFooterLogoChange" accept="image/*" />
                            </div>
                            <ImageCropButton v-if="settingsImageSource('footer_logo')" style="margin-top: 0.5rem;" @crop="recropSettingsImage('footer_logo')" />
                            <span>{{ t('admin.settings.footer_logo_note') }}</span>
                        </div>
                    </div>
                </div>
                <div v-if="!mobile" class="form-group full-width">
                    <label>{{ t('admin.settings.favicon') }}</label>
                    <div class="logo-upload-container">
                        <div class="logo-preview-box small">
                            <img v-if="faviconPreview" :src="faviconPreview" />
                            <img v-else :src="resolveSettingAsset(settings.favicon) || '/brand/tijara-logo.png'" />
                        </div>
                        <div class="upload-info">
                            <p>{{ t('admin.settings.upload_favicon_hint') }}</p>
                            <div class="upload-btn-wrapper">
                                <button class="btn-outline-upload">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                                    {{ t('admin.settings.choose_favicon') }}
                                </button>
                                <input type="file" @change="onFaviconChange" accept="image/*" />
                            </div>
                            <ImageCropButton v-if="settingsImageSource('favicon')" style="margin-top: 0.5rem;" @crop="recropSettingsImage('favicon')" />
                            <span>{{ t('admin.settings.favicon_note') }}</span>
                        </div>
                    </div>
                </div>

                <div v-if="!mobile" class="form-group full-width" data-testid="branding-seo-image">
                    <label>{{ tx('صورة مشاركة الرابط', 'Link-share image') }}</label>
                    <div class="about-image-card">
                        <div class="about-image-preview-frame">
                            <img v-if="seoImagePreview" :src="seoImagePreview" :alt="tx('صورة مشاركة الرابط', 'Link-share image')" class="seo-image-contain" />
                            <span v-else>{{ tx('لا توجد صورة مرفوعة', 'No image uploaded') }}</span>
                        </div>
                        <div class="about-image-card-actions">
                            <div class="upload-btn-wrapper">
                                <button class="btn-outline-upload" type="button">{{ tx('اختيار صورة', 'Choose image') }}</button>
                                <input type="file" @change="onSettingsImageChange('seo_image', $event)" accept="image/*" data-testid="seo-image-input" />
                            </div>
                            <ImageCropButton v-if="settingsImageSource('seo_image')" @crop="recropSettingsImage('seo_image')" />
                            <span>JPG / PNG · 1200×630</span>
                        </div>
                    </div>
                    <small class="field-hint">{{ tx('الصورة التي تظهر فوق الرسالة عند مشاركة رابط الموقع. إلى أن ترفع صورة يُستخدم الشعار الأساسي أعلاه. يُفضَّل استخدام صورة عريضة (بنسبة 2:1) تتضمن الشعار.', 'The image shown above the message when someone shares the site link. Until you upload one, the main logo above is used. A wide image (2:1) with the logo works best.') }}</small>
                </div>

                <div class="form-group">
                    <label>{{ tx('اللون الأساسي', 'Primary colour') }}</label>
                    <div class="color-field">
                        <input type="color" :value="colorPickerValue('primary_color', BRAND_DEFAULTS.primary_color)" @input="settings.primary_color = $event.target.value" data-testid="primary-color-picker" />
                        <input type="text" v-model="settings.primary_color" placeholder="#660033" maxlength="7" class="ltr-input" data-testid="primary-color" />
                        <button v-if="settings.primary_color" type="button" class="color-reset" @click="settings.primary_color = ''">{{ tx('الافتراضي', 'Default') }}</button>
                    </div>
                    <small class="field-hint">{{ tx('يُستخدم للأزرار والعناصر الرئيسية في الموقع. الافتراضي #000000.', 'Used for buttons and main elements on the website. Default #000000.') }}</small>
                </div>
            </div>
        </div>

        <!-- Search engine optimization: the title, description and keywords search engines show -->
        <div v-if="section === 'seo'" class="tab-pane fade-in" data-testid="seo-pane">
            <div class="form-grid">
                <BilingualField class="form-group full-width" :ar="settings.seo_title_ar" :en="settings.seo_title_en" testid="seo-title">
                    <template #label><label>{{ tx('عنوان الموقع في جوجل ومشاركة الرابط', 'Site title on Google and link sharing') }}</label></template>
                    <template #default="{ lang }">
                        <input v-show="lang === 'ar'" type="text" v-model="settings.seo_title_ar" dir="rtl" maxlength="120" placeholder="مثال: جبل | منتجات الصحة والعناية الأصلية" data-testid="seo-title-ar" />
                        <input v-show="lang === 'en'" type="text" v-model="settings.seo_title_en" dir="ltr" maxlength="120" placeholder="e.g. Jabel | Original health and care products" class="ltr-input" data-testid="seo-title-en" />
                        <small class="field-hint" :class="{ 'seo-over': seoLength(`seo_title_${lang}`) > SEO_TITLE_GOOD }">{{ seoLength(`seo_title_${lang}`) }} / {{ SEO_TITLE_GOOD }} — {{ tx('الأفضل ألا يزيد عن 60 حرفًا حتى لا يُقصّ في جوجل.', 'Best kept under 60 characters so Google does not cut it.') }}</small>
                    </template>
                </BilingualField>

                <BilingualField class="form-group full-width" :ar="settings.seo_description_ar" :en="settings.seo_description_en" testid="seo-description">
                    <template #label><label>{{ tx('الوصف (الرسالة التي تظهر تحت العنوان)', 'Description (the message shown under the title)') }}</label></template>
                    <template #default="{ lang }">
                        <textarea v-show="lang === 'ar'" v-model="settings.seo_description_ar" rows="3" maxlength="300" dir="rtl" placeholder="مثال: متجر جبل لمنتجات الصحة والعناية الأصلية، مع توصيل سريع وخدمة موثوقة." data-testid="seo-description-ar"></textarea>
                        <textarea v-show="lang === 'en'" v-model="settings.seo_description_en" rows="3" maxlength="300" dir="ltr" placeholder="e.g. Jabel, the store for original health and care products, with fast delivery and trusted service." class="ltr-input" data-testid="seo-description-en"></textarea>
                        <small class="field-hint" :class="{ 'seo-over': seoLength(`seo_description_${lang}`) > SEO_DESCRIPTION_GOOD }">{{ seoLength(`seo_description_${lang}`) }} / {{ SEO_DESCRIPTION_GOOD }} — {{ tx('الأفضل ألا يزيد عن 160 حرفًا.', 'Best kept under 160 characters.') }}</small>
                    </template>
                </BilingualField>

                <BilingualField class="form-group full-width" :ar="settings.seo_keywords_ar" :en="settings.seo_keywords_en" testid="seo-keywords">
                    <template #label><label>{{ tx('الكلمات المفتاحية', 'Keywords') }}</label></template>
                    <template #default="{ lang }">
                        <input v-show="lang === 'ar'" type="text" v-model="settings.seo_keywords_ar" dir="rtl" placeholder="جبل, صيدلية, منتجات العناية" data-testid="seo-keywords-ar" />
                        <input v-show="lang === 'en'" type="text" v-model="settings.seo_keywords_en" dir="ltr" placeholder="Jabel, pharmacy, care products" class="ltr-input" data-testid="seo-keywords-en" />
                        <small class="field-hint">{{ tx('افصل بين الكلمات بفاصلة.', 'Separate the words with commas.') }}</small>
                    </template>
                </BilingualField>

            </div>
        </div>

        <!-- About Us Tab -->
        <div v-if="section === 'about'" class="tab-pane fade-in">
            <div class="about-settings-stack">
                <div class="form-group full-width">
                    <div class="info-alert mb-4">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                        {{ t('admin.settings.about_hint') }}
                    </div>
                </div>
                <section class="about-setting-block about-hero-block">
                    <div class="about-setting-heading">
                        <span class="about-setting-step">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                        </span>
                        <div>
                            <h3>{{ tx('صورة الغلاف', 'Cover image') }}</h3>
                            <p>{{ tx('الصورة العريضة التي تظهر أعلى صفحة «من نحن».', 'The wide image shown at the top of the About page.') }}</p>
                        </div>
                    </div>
                    <div class="about-image-card">
                        <div class="about-image-preview-frame">
                            <SafeImage :src="aboutImagePreview(aboutHeroField.key)" :alt="aboutHeroField.label" caption eager />
                        </div>
                        <div class="about-image-card-actions">
                            <div class="upload-btn-wrapper">
                                <button class="btn-outline-upload" type="button">{{ tx('اختيار صورة', 'Choose image') }}</button>
                                <input type="file" @change="onAboutImageChange(aboutHeroField.key, $event)" accept="image/*" />
                            </div>
                            <ImageCropButton v-if="settingsImageSource(aboutHeroField.key)" @crop="recropSettingsImage(aboutHeroField.key)" />
                            <span>JPG / PNG</span>
                        </div>
                    </div>
                </section>

                <section v-for="section in aboutSections" :key="section.number" class="about-setting-block about-section-block">
                    <div class="about-setting-heading">
                        <span class="about-setting-step">0{{ section.number }}</span>
                        <div class="about-setting-heading-text">
                            <h3>{{ tx('القسم', 'Section') }} {{ section.number }}</h3>
                            <p>{{ tx('صورة وعنوان ووصف تظهر معًا في الصفحة (بالعربية والإنجليزية). إذا كان العنوان والوصف فارغين فلن يظهر القسم.', 'An image, title and description shown together on the page (Arabic and English). If the title and description are empty the section does not show.') }}</p>
                            <span :class="['about-section-status', aboutSectionStatus(section).tone]" :data-testid="`about-section-status-${section.number}`">{{ aboutSectionStatus(section).label }}</span>
                        </div>
                        <button
                            v-if="aboutSectionHasContent(section)"
                            type="button"
                            class="about-section-delete"
                            :disabled="isSaving"
                            :aria-label="`${tx('حذف القسم', 'Delete section')} ${section.number}`"
                            :title="`${tx('حذف القسم', 'Delete section')} ${section.number}`"
                            :data-testid="`about-section-delete-${section.number}`"
                            @click="deleteAboutSection(section)"
                        >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                            <span>{{ tx('حذف القسم', 'Delete section') }}</span>
                        </button>
                    </div>

                    <div class="about-image-card">
                        <div class="about-image-card-header">
                            <label>{{ tx('صورة القسم', 'Section image') }} {{ section.number }}</label>
                            
                        </div>
                        <div class="about-image-preview-frame">
                            <SafeImage :src="aboutImagePreview(section.image)" :alt="`Section ${section.number}`" caption />
                        </div>
                        <div class="about-image-card-actions">
                            <div class="upload-btn-wrapper">
                                <button class="btn-outline-upload" type="button">{{ tx('اختيار صورة', 'Choose image') }}</button>
                                <input type="file" @change="onAboutImageChange(section.image, $event)" accept="image/*" />
                            </div>
                            <ImageCropButton v-if="settingsImageSource(section.image)" @crop="recropSettingsImage(section.image)" />
                            <span>JPG / PNG</span>
                        </div>
                    </div>

                    <div class="form-grid about-two-columns about-section-fields">
                        <BilingualField class="form-group" :ar="settings[section.titleAr]" :en="settings[section.titleEn]" :testid="`about-section-${section.number}-title`">
                            <template #label><label>{{ tx('العنوان', 'Title') }}</label></template>
                            <template #default="{ lang }">
                                <input v-show="lang === 'ar'" type="text" v-model="settings[section.titleAr]" dir="rtl" :placeholder="section.placeholders.titleAr" :data-testid="`about-section-${section.number}-title-ar`" />
                                <input v-show="lang === 'en'" type="text" v-model="settings[section.titleEn]" dir="ltr" :placeholder="section.placeholders.titleEn" class="ltr-input" :data-testid="`about-section-${section.number}-title-en`" />
                            </template>
                        </BilingualField>
                        <BilingualField class="form-group" :ar="settings[section.contentAr]" :en="settings[section.contentEn]" :testid="`about-section-${section.number}-content`">
                            <template #label><label>{{ tx('الوصف', 'Description') }}</label></template>
                            <template #default="{ lang }">
                                <textarea v-show="lang === 'ar'" v-model="settings[section.contentAr]" rows="6" dir="rtl" :placeholder="section.placeholders.contentAr" :data-testid="`about-section-${section.number}-content-ar`"></textarea>
                                <textarea v-show="lang === 'en'" v-model="settings[section.contentEn]" rows="6" dir="ltr" :placeholder="section.placeholders.contentEn" class="ltr-input" :data-testid="`about-section-${section.number}-content-en`"></textarea>
                            </template>
                        </BilingualField>
                    </div>
                </section>

                <section v-for="group in ABOUT_PAGE_GROUPS" :key="group.id" class="about-setting-block about-section-block" :data-testid="`about-texts-${group.id}`">
                    <div class="about-setting-heading">
                        <span class="about-setting-step">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="14" y2="18"/></svg>
                        </span>
                        <div class="about-setting-heading-text">
                            <h3>{{ tx(group.title[0], group.title[1]) }}</h3>
                            <p>{{ tx('نصوص صفحة «من نحن» بالعربية والإنجليزية. أي خانة تتركها فارغة وتحفظ، يُحذف الجزء الخاص بها من الصفحة في الموقع.', 'About page texts in Arabic and English. Any field you leave empty and save is removed from the page on the website.') }}</p>
                        </div>
                    </div>
                    <div v-for="item in group.fields" :key="item.key" class="about-section-fields">
                        <BilingualField class="form-group" :ar="settings[`${item.key}_ar`]" :en="settings[`${item.key}_en`]" :testid="`${item.key}-field`">
                            <template #label><label>{{ tx(item.label[0], item.label[1]) }}</label></template>
                            <template #default="{ lang }">
                                <template v-if="item.multiline">
                                    <textarea v-show="lang === 'ar'" v-model="settings[`${item.key}_ar`]" rows="3" dir="rtl" :data-testid="`${item.key}_ar`"></textarea>
                                    <textarea v-show="lang === 'en'" v-model="settings[`${item.key}_en`]" rows="3" dir="ltr" class="ltr-input" :data-testid="`${item.key}_en`"></textarea>
                                </template>
                                <template v-else>
                                    <input v-show="lang === 'ar'" type="text" v-model="settings[`${item.key}_ar`]" dir="rtl" :data-testid="`${item.key}_ar`" />
                                    <input v-show="lang === 'en'" type="text" v-model="settings[`${item.key}_en`]" dir="ltr" class="ltr-input" :data-testid="`${item.key}_en`" />
                                </template>
                            </template>
                        </BilingualField>
                    </div>
                </section>

            </div>
        </div>
    </div>

    <!-- Alert -->
    <div v-if="showAlert" :class="['alert-toast', alertType, 'show']">
       {{ alertMessage }}
    </div>
  </div>
</template>

<style scoped>
.mobile-note { margin-bottom: 20px; }
.settings-page { font-family: 'IBM Plex Sans Arabic', sans-serif; direction: inherit; }

/* Breadcrumbs */
.breadcrumb { display: flex; align-items: center; gap: 8px; font-size: 0.85rem; color: #6b7280; }
.breadcrumb svg { transform: rotate(180deg); color: #d1d5db; }
.breadcrumb .active { color: #660033; font-weight: 700; }

/* Header */
.header-section { display: flex; justify-content: space-between; align-items: center; }
.page-title-area h1 { font-size: 1.4rem; font-weight: 800; color: #1f2937; margin: 0; }
.page-title-area p { color: #6b7280; font-size: 0.85rem; margin: 0; }
.title-with-icon { display: flex; align-items: center; gap: 12px; }
.icon-box { background: #f3f4f6; color: #660033; width: 44px; height: 44px; border-radius: 12px; display: flex; align-items: center; justify-content: center; }

.save-btn { background: #660033; color: white; border: none; padding: 10px 22px; border-radius: 10px; font-weight: 700; cursor: pointer; display: flex; align-items: center; gap: 8px; transition: 0.3s; font-size: 0.9rem; }
.save-btn:hover { background: #4d0026; transform: translateY(-2px); }
.save-btn:disabled { background: #9ca3af; }

/* Tabs */
.tabs-nav { display: flex; gap: 25px; border-bottom: 1px solid #f3f4f6; }
.tab-link { background: none; border: none; padding: 12px 5px; color: #6b7280; font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 8px; font-size: 0.95rem; position: relative; border-bottom: 2px solid transparent; transition: 0.2s; }
.tab-link.active { color: #660033; border-bottom-color: #660033; }
.tab-link:hover { color: #660033; }

.pane-subheading { margin: 36px 0 20px; padding-top: 28px; border-top: 1px solid #f3f4f6; font-size: 1.05rem; font-weight: 800; color: #1f2937; }
.color-field { display: flex; align-items: center; gap: 10px; }
.color-field input[type=color] { width: 52px; height: 48px; padding: 4px; flex-shrink: 0; cursor: pointer; }
.color-field input[type=text] { flex: 1; min-width: 0; }
.color-reset { border: 1px solid #e5e7eb; background: white; color: #374151; padding: 10px 14px; border-radius: 10px; font-family: inherit; font-weight: 700; font-size: 0.8rem; cursor: pointer; white-space: nowrap; }
.color-reset:hover { background: #f9fafb; }

/* Content */
.settings-content { background: white; border-radius: 20px; padding: 40px; border: 1px solid #f3f4f6; }
.settings-content.is-loading > .tab-pane { display: none; }

.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 30px; }
.form-group.full-width { grid-column: span 2; }

.preview-url-field { display: flex; align-items: center; gap: 10px; }
.preview-url-icon { display: inline-flex; color: #660033; flex-shrink: 0; }
.preview-url-field input { flex: 1; min-width: 0; }
/* QA 2026-12-12 (item 12): a link always reads left to right; in Arabic it starts on the right like the other fields
   instead of jumping from one side to the other as soon as something is typed. */
.url-input { direction: ltr; text-align: left; }
[dir="rtl"] .url-input, :global([dir="rtl"]) .url-input { text-align: right; }
.url-input::placeholder { direction: rtl; }
:global([dir="ltr"]) .url-input::placeholder { direction: ltr; }
.preview-url-open { display: inline-flex; align-items: center; gap: 6px; padding: 10px 14px; border-radius: 10px; background: #660033; color: #fff; font-weight: 700; font-size: 0.85rem; text-decoration: none; white-space: nowrap; }
.preview-url-open:hover { background: #4d0026; }
.about-settings-stack { display: flex; flex-direction: column; gap: 22px; }
.about-setting-block { border: 1px solid #e8ebf0; border-radius: 18px; padding: 24px; background: #fff; }
.about-setting-heading { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 20px; }
.about-setting-step { display: inline-flex; align-items: center; justify-content: center; flex: 0 0 34px; width: 34px; height: 34px; border-radius: 10px; background: #111827; color: #fff; font-size: 0.78rem; font-weight: 800; }
.about-setting-heading h3 { margin: 0; color: #111827; font-size: 1.05rem; font-weight: 800; }
.about-setting-heading p { margin: 4px 0 0; color: #6b7280; font-size: 0.82rem; }
.about-setting-heading-text { flex: 1; min-width: 0; }
.about-section-status { display: inline-block; margin-top: 8px; padding: 3px 10px; border-radius: 999px; font-size: 0.72rem; font-weight: 700; }
.about-section-status.shown { background: #dcfce7; color: #15803d; }
.about-section-status.partial { background: #fef3c7; color: #b45309; }
.about-section-status.hidden { background: #f3f4f6; color: #6b7280; }
.about-section-delete { display: inline-flex; align-items: center; gap: 6px; flex-shrink: 0; padding: 8px 12px; border: 1px solid #fecaca; border-radius: 10px; background: #fff; color: #dc2626; font-family: inherit; font-size: 0.8rem; font-weight: 700; cursor: pointer; transition: background 0.2s; }
.about-section-delete:hover:not(:disabled) { background: #fef2f2; }
.about-section-delete:disabled { opacity: 0.5; cursor: not-allowed; }
.about-two-columns { gap: 20px; }
.about-section-block textarea { min-height: 140px; resize: vertical; }
.about-section-fields { margin-top: 20px; }
.about-hero-block .about-image-card .about-image-preview-frame { height: 220px; }
.about-image-card { min-width: 0; border: 1px solid #edf0f4; border-radius: 14px; padding: 14px; background: #fafbfc; }
.about-image-card-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 10px; }
.about-image-card-header label { color: #1f2937; font-size: 0.84rem; font-weight: 800; }
.about-image-card-header span { color: #6b7280; font-size: 0.7rem; direction: ltr; }
.about-image-preview-frame { height: 180px; display: flex; align-items: center; justify-content: center; overflow: hidden; border-radius: 10px; background: #eef1f5; color: #9ca3af; font-size: 0.78rem; }
.about-image-preview-frame img { width: 100%; height: 100%; object-fit: cover; display: block; }
.about-image-card-actions { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 12px; }
.about-image-card-actions > span { color: #6b7280; font-size: 0.72rem; direction: ltr; }

.form-group label { display: block; font-weight: 700; font-size: 0.9rem; color: #374151; margin-bottom: 10px; text-align: right; }
.form-group input, .form-group textarea { width: 100%; padding: 14px 18px; border: 1px solid #f3f4f6; border-radius: 12px; outline: none; transition: 0.3s; font-family: inherit; font-size: 0.95rem; background: #fafafa; color: #1f2937; }
.form-group input:focus, .form-group textarea:focus { border-color: #660033; background: white; box-shadow: 0 0 0 4px rgba(0,0,0, 0.05); }


/* Search engine optimization */
.seo-image-contain { object-fit: contain !important; background: #fff; }
.seo-over { color: #b45309 !important; }

.ltr-input { direction: ltr; text-align: left; }
.req { color: #dc2626; }
.field-error { display: block; margin-top: 6px; color: #dc2626; font-size: 0.8rem; font-weight: 600; }
.label-row { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; margin-bottom: 10px; }
.form-group .label-row label { margin-bottom: 0; }
.is-hidden-field input, .is-hidden-field :deep(.phone-input-wrapper) { opacity: 0.55; }
.settings-phone { --phone-height: 50px; --phone-radius: 12px; --phone-border: #f3f4f6; --phone-font-weight: 400; --phone-font-size: 0.95rem; }

/* Toggle Switch */
.toggle-row { display: flex; align-items: center; justify-content: space-between; background: #f9fafb; padding: 16px 20px; border-radius: 14px; border: 1px solid #f3f4f6; gap: 1rem; }
.toggle-info { display: flex; flex-direction: column; gap: 3px; }
.toggle-title { font-weight: 700; font-size: 0.92rem; color: #1f2937; }
.toggle-hint { font-size: 0.78rem; color: #6b7280; }
.toggle-switch { position: relative; display: inline-block; width: 52px; height: 28px; flex-shrink: 0; }
.toggle-switch input { opacity: 0; width: 0; height: 0; }
.toggle-slider { position: absolute; cursor: pointer; inset: 0; background: #e5e7eb; border-radius: 28px; transition: 0.3s; }
.toggle-slider::before { position: absolute; content: ''; height: 22px; width: 22px; right: 3px; bottom: 3px; background: white; border-radius: 50%; transition: 0.3s; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.2); }
.toggle-switch input:checked + .toggle-slider { background: #660033; }
.toggle-switch input:checked + .toggle-slider::before { transform: translateX(-24px); }

/* Logo Upload */
.logo-upload-container { display: flex; align-items: center; gap: 25px; background: #fafafa; padding: 25px; border-radius: 15px; border: 1px dashed #e5e7eb; }
.logo-preview-box { width: 100px; height: 100px; background: white; border-radius: 12px; display: flex; align-items: center; justify-content: center; border: 1px solid #f3f4f6; overflow: hidden; flex-shrink: 0; }
.logo-preview-box img { max-width: 100%; max-height: 100%; object-fit: contain; }
.logo-preview-box.dark { background: #1f2937; }
.logo-preview-box.small { width: 60px; height: 60px; }
.status-options { display: grid; gap: 12px; margin-top: 8px; }
.status-option { position: relative; display: flex; align-items: center; gap: 14px; padding: 14px 16px; border: 1.5px solid #e5e7eb; border-radius: 14px; background: #fff; cursor: pointer; transition: border-color .15s, background .15s, box-shadow .15s; }
.status-option input { position: absolute; opacity: 0; pointer-events: none; }
.status-option:hover { border-color: #c9c4cf; }
.status-option:focus-within { box-shadow: 0 0 0 3px rgba(102, 0, 51, 0.15); }
.status-option.active { border-color: #660033; background: rgba(102, 0, 51, 0.05); }
.status-dot { width: 14px; height: 14px; border-radius: 50%; flex-shrink: 0; background: #9ca3af; }
.status-option.is-live .status-dot { background: #16a34a; }
.status-option.is-construction .status-dot { background: #f59e0b; }
.status-option.is-updating .status-dot { background: #2563eb; }
.status-text { display: flex; flex-direction: column; gap: 2px; }
.status-text strong { font-size: 0.95rem; color: #1f2937; }
.status-text small { color: #6b7280; font-size: 0.8rem; line-height: 1.5; }
.field-hint { display: block; margin-top: 4px; color: #6b7280; font-size: 0.76rem; line-height: 1.5; }

.upload-info p { margin: 0 0 8px; color: #4b5563; font-size: 0.85rem; font-weight: 600; }
.upload-info span { font-size: 0.75rem; color: #6b7280; }

.upload-btn-wrapper { position: relative; overflow: hidden; display: inline-block; margin: 10px 0; }
.btn-outline-upload { border: 1px solid #e5e7eb; background: white; color: #374151; padding: 8px 18px; border-radius: 8px; font-weight: 700; font-size: 0.85rem; display: flex; align-items: center; gap: 8px; cursor: pointer; }
.upload-btn-wrapper input[type=file] { font-size: 100px; position: absolute; left: 0; top: 0; opacity: 0; cursor: pointer; }

/* Custom Select and Alert */
.custom-select-v2 { width: 100%; padding: 14px 18px; border: 1px solid #f3f4f6; border-radius: 12px; outline: none; background: #fafafa; color: #1f2937; font-family: inherit; font-size: 0.95rem; cursor: pointer; }
.custom-select-v2:focus { border-color: #660033; background: white; }

.home-lists { display: flex; flex-direction: column; gap: 16px; }
.home-list-card { border: 1px solid #e5e7eb; border-radius: 14px; padding: 18px; background: #fff; }
.home-list-card.is-off { opacity: 0.6; }
.home-list-head { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
.home-list-number { width: 28px; height: 28px; border-radius: 50%; background: #660033; color: #fff; display: inline-flex; align-items: center; justify-content: center; font-size: 0.8rem; font-weight: 700; flex-shrink: 0; }
.home-list-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #1f2937; }
.home-list-toggle { display: inline-flex; align-items: center; gap: 6px; font-size: 0.85rem; color: #4b5563; cursor: pointer; }
.home-list-actions { display: inline-flex; gap: 6px; }
.icon-btn { width: 32px; height: 32px; border: 1px solid #e5e7eb; border-radius: 8px; background: #fff; color: #4b5563; cursor: pointer; font-size: 0.75rem; }
.icon-btn:disabled { opacity: 0.35; cursor: not-allowed; }
.icon-btn.danger { color: #dc2626; border-color: #fecaca; }
.home-list-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; }
.custom-select-v2.has-error { border-color: #fca5a5; }
.home-lists-empty { color: #6b7280; margin: 0; }
.add-list-btn { align-self: flex-start; padding: 12px 20px; border: 1px dashed #660033; border-radius: 12px; background: #fdf2f8; color: #660033; font-family: inherit; font-weight: 700; cursor: pointer; }
.dark .home-list-card, .dark .icon-btn { background: #1e293b; border-color: #334155; color: #e2e8f0; }
.dark .home-list-title { color: #e2e8f0; }
.info-alert { background: #eff6ff; color: #1e40af; padding: 15px; border-radius: 12px; display: flex; align-items: center; gap: 12px; font-size: 0.85rem; font-weight: 600; border: 1px solid #dbeafe; }
.mb-4 { margin-bottom: 1rem; }

/* Alert */

.fade-in { animation: fadeIn 0.4s ease-out; }
@keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }

@media (max-width: 768px) {
    .form-grid { grid-template-columns: 1fr; }
    .form-group.full-width { grid-column: span 1; }
    .about-setting-block { padding: 18px; }
    .about-setting-heading { flex-wrap: wrap; }
    .logo-upload-container { flex-direction: column; text-align: center; }
}
</style>

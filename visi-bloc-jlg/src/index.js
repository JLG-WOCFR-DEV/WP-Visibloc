/* global VisiBlocData */
import {
    Fragment,
    cloneElement,
    Children,
    useMemo,
    useState,
    useEffect,
    useRef,
    useCallback,
    RawHTML,
} from '@wordpress/element';
import { addFilter, applyFilters, doAction } from '@wordpress/hooks';
import { createHigherOrderComponent, useInstanceId } from '@wordpress/compose';
import { BlockControls, InspectorControls } from '@wordpress/block-editor';
import {
    ToolbarGroup,
    ToolbarButton,
    PanelBody,
    SelectControl,
    ComboboxControl,
    ToggleGroupControl,
    ToggleGroupControlOption,
    ToggleGroupControlOptionIcon,
    ToggleControl,
    CheckboxControl,
    DateTimePicker,
    Notice,
    Button,
    DropdownMenu,
    MenuGroup,
    MenuItem,
    BaseControl,
    Flex,
    FlexBlock,
    FlexItem,
    TextareaControl,
    TextControl,
    Tooltip,
    TabPanel,
    Modal,
    Card,
    CardHeader,
    CardBody,
    CardFooter,
    Spinner,
    FormTokenField,
    RadioControl,
} from '@wordpress/components';
import { __, sprintf, _n } from '@wordpress/i18n';
import { __experimentalGetSettings, dateI18n, format as formatDate } from '@wordpress/date';
import apiFetch from '@wordpress/api-fetch';
import { subscribe, select, useSelect, useDispatch } from '@wordpress/data';
import autop from '@wordpress/autop';
import debounce from 'lodash/debounce';
import { decodeEntities } from '@wordpress/html-entities';
import { addQueryArgs } from '@wordpress/url';

import './editor-styles.css';
import { OnboardingWizard, useOnboardingWizard } from './onboarding';

const DEFAULT_SUPPORTED_BLOCKS = ['core/group'];

const ToggleGroupOption = ToggleGroupControlOptionIcon || ToggleGroupControlOption;
const HAS_TOGGLE_GROUP_SUPPORT =
    Boolean( ToggleGroupControl ) && Boolean( ToggleGroupOption );
const HAS_FORM_TOKEN_FIELD_SUPPORT = typeof FormTokenField === 'function';

function getEditorCanvasIframe() {
    if (typeof document === 'undefined' || typeof document.querySelector !== 'function') {
        return null;
    }

    return (
        document.querySelector('iframe[name="editor-canvas"]') ||
        document.querySelector('iframe.editor-canvas__iframe')
    );
}

function getEditorDocuments() {
    const documents = [];

    if (typeof document !== 'undefined') {
        documents.push(document);
    }

    try {
        const iframe = getEditorCanvasIframe();
        const canvasDocument = iframe && iframe.contentDocument;

        if (canvasDocument && canvasDocument !== document) {
            documents.push(canvasDocument);
        }
    } catch (error) {
        // The canvas iframe may not be ready yet.
    }

    return documents;
}

function toggleEditorBodyClass(className, enabled) {
    getEditorDocuments().forEach((doc) => {
        if (doc && doc.body && doc.body.classList) {
            doc.body.classList.toggle(className, Boolean(enabled));
        }
    });
}

function removeEditorBodyClass(className) {
    getEditorDocuments().forEach((doc) => {
        if (doc && doc.body && doc.body.classList) {
            doc.body.classList.remove(className);
        }
    });
}

function subscribeEditorCanvasDocuments(onChange) {
    if (typeof document === 'undefined') {
        return () => {};
    }

    const iframe = getEditorCanvasIframe();

    if (!iframe) {
        return () => {};
    }

    iframe.addEventListener('load', onChange);

    return () => {
        iframe.removeEventListener('load', onChange);
    };
}

const DeviceOrientationPortraitIcon = () => (
    <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        role="presentation"
        focusable="false"
        aria-hidden="true"
    >
        <rect
            x="7"
            y="3"
            width="10"
            height="18"
            rx="2"
            ry="2"
            fill="currentColor"
            opacity="0.2"
        />
        <rect
            x="9"
            y="5"
            width="6"
            height="14"
            rx="1.2"
            ry="1.2"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
        />
        <circle cx="12" cy="17.5" r="0.9" fill="currentColor" />
    </svg>
);

const DeviceOrientationLandscapeIcon = () => (
    <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        role="presentation"
        focusable="false"
        aria-hidden="true"
    >
        <rect
            x="3"
            y="7"
            width="18"
            height="10"
            rx="2"
            ry="2"
            fill="currentColor"
            opacity="0.2"
        />
        <rect
            x="5"
            y="9"
            width="14"
            height="6"
            rx="1.2"
            ry="1.2"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
        />
        <circle cx="17.5" cy="12" r="0.9" fill="currentColor" />
    </svg>
);

const HiddenBadgeIcon = () => (
    <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        role="presentation"
        focusable="false"
        aria-hidden="true"
    >
        <path
            d="M2 12c2.8-5.3 6.5-8 10-8s7.2 2.7 10 8c-2.8 5.3-6.5 8-10 8s-7.2-2.7-10-8z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
        />
        <circle cx="12" cy="12" r="3" fill="currentColor" opacity="0.2" />
        <path
            d="M12 9a3 3 0 0 1 3 3m6.5 6.5-17-17"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
        />
    </svg>
);

const ClockBadgeIcon = () => (
    <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        role="presentation"
        focusable="false"
        aria-hidden="true"
    >
        <circle
            cx="12"
            cy="12"
            r="7.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
        />
        <path
            d="M12 8.5v4l2.5 2"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

const ClockAlertBadgeIcon = () => (
    <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        role="presentation"
        focusable="false"
        aria-hidden="true"
    >
        <circle
            cx="11"
            cy="11"
            r="7"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
        />
        <path
            d="M11 7.5v3.7l2.1 1.6"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
        <path
            d="M17.5 13.5v3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
        />
        <circle cx="17.5" cy="18.5" r="0.8" fill="currentColor" />
    </svg>
);

const SimpleModeIcon = () => (
    <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        role="presentation"
        focusable="false"
        aria-hidden="true"
    >
        <rect
            x="4"
            y="5"
            width="16"
            height="14"
            rx="2.4"
            fill="currentColor"
            opacity="0.18"
        />
        <path
            d="M7 9.5h10M7 12h6M7 14.5h4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

const ExpertModeIcon = () => (
    <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        role="presentation"
        focusable="false"
        aria-hidden="true"
    >
        <rect
            x="3"
            y="4"
            width="18"
            height="16"
            rx="2.6"
            fill="currentColor"
            opacity="0.18"
        />
        <path
            d="M7 9.5h6l2-2.5 2 6 2-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
        <circle cx="9" cy="15" r="1.3" fill="currentColor" />
        <circle cx="15" cy="15" r="1.3" fill="currentColor" />
    </svg>
);

const LayersBadgeIcon = () => (
    <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        role="presentation"
        focusable="false"
        aria-hidden="true"
    >
        <path
            d="M5.5 9.5 12 6l6.5 3.5L12 13z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
        />
        <path
            d="M5.5 14.5 12 18l6.5-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
        />
    </svg>
);

const SlidersBadgeIcon = () => (
    <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        role="presentation"
        focusable="false"
        aria-hidden="true"
    >
        <path
            d="M7 5v14M17 5v14"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
        />
        <circle
            cx="7"
            cy="10"
            r="2.5"
            fill="currentColor"
            opacity="0.2"
            stroke="currentColor"
            strokeWidth="1.2"
        />
        <circle
            cx="17"
            cy="14"
            r="2.5"
            fill="currentColor"
            opacity="0.2"
            stroke="currentColor"
            strokeWidth="1.2"
        />
    </svg>
);

const InfoBadgeIcon = () => (
    <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        role="presentation"
        focusable="false"
        aria-hidden="true"
    >
        <circle
            cx="12"
            cy="12"
            r="8"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
        />
        <circle cx="12" cy="8.5" r="1" fill="currentColor" />
        <path
            d="M11 11.5h2v6"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
        />
    </svg>
);

const WarningBadgeIcon = () => (
    <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        role="presentation"
        focusable="false"
        aria-hidden="true"
    >
        <path
            d="m12 4 8 14H4z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
        />
        <path
            d="M12 10v4"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
        <circle cx="12" cy="17" r="1" fill="currentColor" />
    </svg>
);

const CriticalBadgeIcon = () => (
    <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        role="presentation"
        focusable="false"
        aria-hidden="true"
    >
        <circle
            cx="12"
            cy="12"
            r="7.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
        />
        <path
            d="M9.6 9.6 14.4 14.4m0-4.8L9.6 14.4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
        />
    </svg>
);

const SuccessBadgeIcon = () => (
    <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        role="presentation"
        focusable="false"
        aria-hidden="true"
    >
        <circle
            cx="12"
            cy="12"
            r="7.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
        />
        <path
            d="m8.8 12.4 2.3 2.3 4-4.7"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

const STATUS_BADGE_ICONS = {
    hidden: HiddenBadgeIcon,
    schedule: ClockBadgeIcon,
    'schedule-error': ClockAlertBadgeIcon,
    fallback: LayersBadgeIcon,
    advanced: SlidersBadgeIcon,
    conditional: WarningBadgeIcon,
    warning: WarningBadgeIcon,
    critical: CriticalBadgeIcon,
    success: SuccessBadgeIcon,
    default: InfoBadgeIcon,
};

const SCREEN_READER_SEVERITY_LABELS = {
    success: __('Gravité : réussite', 'visi-bloc-jlg'),
    info: __('Gravité : information', 'visi-bloc-jlg'),
    warning: __('Gravité : avertissement', 'visi-bloc-jlg'),
    critical: __('Gravité : critique', 'visi-bloc-jlg'),
};

const StatusBadge = ({ label, variant = '', screenReaderText = '', description = '' }) => {
    const classNames = ['visibloc-status-badge'];
    const hasDescription = typeof description === 'string' && description.trim().length > 0;
    const normalizedVariant = typeof variant === 'string' ? variant.trim() : '';

    if (normalizedVariant) {
        classNames.push(`visibloc-status-badge--${normalizedVariant}`);
    }

    const IconComponent = STATUS_BADGE_ICONS[normalizedVariant] || STATUS_BADGE_ICONS.default;

    const content = (
        <span className={classNames.join(' ')}>
            {IconComponent ? (
                <span className="visibloc-status-badge__icon" aria-hidden="true">
                    <IconComponent />
                </span>
            ) : null}
            <span className="visibloc-status-badge__label">{label}</span>
            {hasDescription ? (
                <span className="visibloc-status-badge__description">{description}</span>
            ) : null}
            {screenReaderText ? (
                <span className="screen-reader-text">{screenReaderText}</span>
            ) : null}
        </span>
    );

    if (!hasDescription) {
        return content;
    }

    return (
        <Tooltip text={description}>
            {content}
        </Tooltip>
    );
};

const HOUR_IN_MS = 60 * 60 * 1000;
const RELIABILITY_WARNING_THRESHOLD_HOURS = 48;
const RELIABILITY_CRITICAL_THRESHOLD_HOURS = 12;

const normalizeSupportedBlocks = (blocks) => {
    if (!Array.isArray(blocks)) {
        return [];
    }

    return Array.from(
        new Set(
            blocks
                .map((blockName) => (typeof blockName === 'string' ? blockName.trim() : ''))
                .filter(Boolean),
        ),
    );
};

const rawLocalizedSupportedBlocks =
    typeof VisiBlocData === 'object' &&
    VisiBlocData !== null &&
    Array.isArray(VisiBlocData.supportedBlocks)
        ? VisiBlocData.supportedBlocks
        : DEFAULT_SUPPORTED_BLOCKS;

const localizedSupportedBlocks = normalizeSupportedBlocks(rawLocalizedSupportedBlocks);
const baseSupportedBlocks =
    localizedSupportedBlocks.length > 0
        ? localizedSupportedBlocks
        : DEFAULT_SUPPORTED_BLOCKS;
const supportedBlocksFilterResult = applyFilters(
    'visiblocSupportedBlocks',
    baseSupportedBlocks,
);
const normalizedSupportedBlocks = normalizeSupportedBlocks(supportedBlocksFilterResult);
const supportedBlocks =
    normalizedSupportedBlocks.length > 0 ? normalizedSupportedBlocks : baseSupportedBlocks;
const isSupportedBlockName = (blockName) => supportedBlocks.includes(blockName);

const DATE_SETTINGS =
    typeof __experimentalGetSettings === 'function' ? __experimentalGetSettings() : {};
const { formats: DATE_FORMATS = {} } = DATE_SETTINGS || {};
const DEFAULT_DATE_FORMAT = 'F j, Y';
const DEFAULT_TIME_FORMAT = 'H:i';
const WP_DATE_FORMAT =
    typeof DATE_FORMATS.date === 'string' && DATE_FORMATS.date.trim()
        ? DATE_FORMATS.date
        : DEFAULT_DATE_FORMAT;
const WP_TIME_FORMAT =
    typeof DATE_FORMATS.time === 'string' && DATE_FORMATS.time.trim()
        ? DATE_FORMATS.time
        : DEFAULT_TIME_FORMAT;
const WP_DATETIME_FORMAT =
    typeof DATE_FORMATS.datetime === 'string' && DATE_FORMATS.datetime.trim()
        ? DATE_FORMATS.datetime
        : `${WP_DATE_FORMAT} ${WP_TIME_FORMAT}`.trim();

const getIs12HourFormat = (settings) => {
    if (!settings || typeof settings !== 'object') {
        return false;
    }

    if (typeof settings.twelveHourTime === 'boolean') {
        return settings.twelveHourTime;
    }

    const { formats } = settings;

    if (formats && typeof formats === 'object') {
        const { time } = formats;

        if (typeof time === 'string' && time.trim()) {
            return /a(?!\\)/i.test(time);
        }
    }

    return false;
};

const is12Hour = getIs12HourFormat(DATE_SETTINGS);

const formatGmtOffset = (offset) => {
    if (typeof offset !== 'number' || Number.isNaN(offset)) {
        return '';
    }

    if (offset === 0) {
        return 'UTC';
    }

    const sign = offset > 0 ? '+' : '-';
    const absoluteOffset = Math.abs(offset);
    const totalMinutes = Math.round(absoluteOffset * 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    const paddedHours = String(hours).padStart(2, '0');
    const paddedMinutes = String(minutes).padStart(2, '0');

    return `UTC${sign}${paddedHours}:${paddedMinutes}`;
};

const TIMEZONE_LABEL = (() => {
    if (!DATE_SETTINGS || typeof DATE_SETTINGS !== 'object') {
        return 'UTC';
    }

    const { timezone, timezoneAbbr, gmt_offset: gmtOffset } = DATE_SETTINGS;

    if (timezone && typeof timezone === 'object') {
        if (typeof timezone.string === 'string' && timezone.string.trim()) {
            return timezone.string.trim();
        }

        if (typeof timezone.abbr === 'string' && timezone.abbr.trim()) {
            return timezone.abbr.trim();
        }
    }

    if (typeof timezone === 'string' && timezone.trim()) {
        return timezone.trim();
    }

    if (typeof timezoneAbbr === 'string' && timezoneAbbr.trim()) {
        return timezoneAbbr.trim();
    }

    const offsetLabel = formatGmtOffset(gmtOffset);

    if (offsetLabel) {
        return offsetLabel;
    }

    return 'UTC';
})();

const formatScheduleDate = (value) => {
    if (!value) {
        return null;
    }

    if (typeof dateI18n === 'function') {
        return dateI18n(WP_DATETIME_FORMAT, value);
    }

    return formatDate(WP_DATETIME_FORMAT, value);
};

const getCurrentSiteIsoDate = () => formatDate('Y-m-d\\TH:i:s', new Date());

const parseDateValue = (value) => {
    if (!value) {
        return null;
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return null;
    }

    return date;
};

const DEVICE_VISIBILITY_DEFAULT_OPTION = {
    id: 'all',
    label: __('Visible sur tous les appareils', 'visi-bloc-jlg'),
};

const DEVICE_VISIBILITY_OPTIONS = [
    {
        id: 'show-only',
        label: __('Afficher uniquement', 'visi-bloc-jlg'),
        options: [
            {
                id: 'desktop-only',
                label: __('Desktop', 'visi-bloc-jlg'),
                icon: 'desktop',
            },
            {
                id: 'tablet-only',
                label: __('Tablette', 'visi-bloc-jlg'),
                icon: 'tablet',
            },
            {
                id: 'mobile-only',
                label: __('Mobile', 'visi-bloc-jlg'),
                icon: 'smartphone',
            },
        ],
    },
    {
        id: 'hide-on',
        label: __('Masquer sur', 'visi-bloc-jlg'),
        options: [
            {
                id: 'hide-on-desktop',
                label: __('Desktop', 'visi-bloc-jlg'),
                icon: 'desktop',
            },
            {
                id: 'hide-on-tablet',
                label: __('Tablette', 'visi-bloc-jlg'),
                icon: 'tablet',
            },
            {
                id: 'hide-on-mobile',
                label: __('Mobile', 'visi-bloc-jlg'),
                icon: 'smartphone',
            },
        ],
    },
    {
        id: 'orientation-show',
        label: __('Orientation ciblée', 'visi-bloc-jlg'),
        options: [
            {
                id: 'portrait-only',
                label: __('Portrait', 'visi-bloc-jlg'),
                icon: DeviceOrientationPortraitIcon,
            },
            {
                id: 'landscape-only',
                label: __('Paysage', 'visi-bloc-jlg'),
                icon: DeviceOrientationLandscapeIcon,
            },
        ],
    },
    {
        id: 'orientation-hide',
        label: __('Masquer en orientation', 'visi-bloc-jlg'),
        options: [
            {
                id: 'hide-on-portrait',
                label: __('Portrait', 'visi-bloc-jlg'),
                icon: DeviceOrientationPortraitIcon,
            },
            {
                id: 'hide-on-landscape',
                label: __('Paysage', 'visi-bloc-jlg'),
                icon: DeviceOrientationLandscapeIcon,
            },
        ],
    },
];

const DEVICE_VISIBILITY_FLAT_OPTIONS = DEVICE_VISIBILITY_OPTIONS.reduce(
    (accumulator, group) => {
        if (group && Array.isArray(group.options)) {
            return accumulator.concat(group.options);
        }

        return accumulator;
    },
    [],
);

const DEVICE_VISIBILITY_SELECT_OPTIONS = [
    {
        label: __('Visible sur tous les appareils', 'visi-bloc-jlg'),
        value: DEVICE_VISIBILITY_DEFAULT_OPTION.id,
    },
    ...DEVICE_VISIBILITY_FLAT_OPTIONS.map((option) => ({
        label: option.label,
        value: option.id,
    })),
];

const SUPPORTED_ADVANCED_RULE_TYPES = [
    'post_type',
    'taxonomy',
    'template',
    'recurring_schedule',
    'logged_in_status',
    'user_role_group',
    'user_segment',
    'woocommerce_cart',
    'query_param',
    'cookie',
    'visit_count',
    'geolocation',
];

const ADVANCED_RULE_TYPE_OPTIONS = [
    { value: 'post_type', label: __('Type de contenu', 'visi-bloc-jlg') },
    { value: 'taxonomy', label: __('Taxonomie', 'visi-bloc-jlg') },
    { value: 'template', label: __('Modèle de page', 'visi-bloc-jlg') },
    { value: 'recurring_schedule', label: __('Horaire récurrent', 'visi-bloc-jlg') },
    { value: 'logged_in_status', label: __('État de connexion', 'visi-bloc-jlg') },
    { value: 'user_role_group', label: __('Groupe de rôles', 'visi-bloc-jlg') },
    { value: 'user_segment', label: __('Segment marketing', 'visi-bloc-jlg') },
    { value: 'woocommerce_cart', label: __('Panier WooCommerce', 'visi-bloc-jlg') },
    { value: 'query_param', label: __('Paramètre d’URL', 'visi-bloc-jlg') },
    { value: 'cookie', label: __('Cookie', 'visi-bloc-jlg') },
    { value: 'visit_count', label: __('Compteur de visites', 'visi-bloc-jlg') },
    { value: 'geolocation', label: __('Pays (géolocalisation)', 'visi-bloc-jlg') },
];

const DEFAULT_ADVANCED_VISIBILITY = Object.freeze({
    logic: 'AND',
    rules: [],
    savedGroups: [],
});

const DEFAULT_RECURRING_SCHEDULE = Object.freeze({
    frequency: 'daily',
    days: [],
    startTime: '08:00',
    endTime: '17:00',
});

const SITE_TIMEZONE_VALUE = 'site';
const FALLBACK_BLOCKS_PER_PAGE = 20;

const EDITOR_MODE_SIMPLE = 'simple';
const EDITOR_MODE_EXPERT = 'expert';
const DEFAULT_EDITOR_MODE = EDITOR_MODE_SIMPLE;
const SIMPLE_MODE_STEP_IDS = ['device', 'schedule', 'roles', 'fallback'];

const sanitizeEditorMode = (value) => {
    if (typeof value !== 'string') {
        return DEFAULT_EDITOR_MODE;
    }

    const normalized = value.trim().toLowerCase();

    return normalized === EDITOR_MODE_EXPERT ? EDITOR_MODE_EXPERT : EDITOR_MODE_SIMPLE;
};

const sanitizeHighVisibilityPreference = (value) => {
    if (typeof value === 'boolean') {
        return value;
    }

    if (typeof value === 'number') {
        return value !== 0;
    }

    if (typeof value === 'string') {
        const normalized = value.trim().toLowerCase();

        if (!normalized) {
            return false;
        }

        if (['1', 'true', 'yes', 'on', 'enabled', 'haute', 'actif'].includes(normalized)) {
            return true;
        }

        if (['0', 'false', 'no', 'off', 'disabled', 'inactive'].includes(normalized)) {
            return false;
        }

        return normalized !== '0';
    }

    return false;
};

const getVisiBlocArray = (key) => {
    if (typeof VisiBlocData !== 'object' || VisiBlocData === null) {
        return [];
    }

    const value = VisiBlocData[key];

    return Array.isArray(value) ? value : [];
};

const getVisiBlocObject = (key) => {
    if (typeof VisiBlocData !== 'object' || VisiBlocData === null) {
        return null;
    }

    const value = VisiBlocData[key];

    if (!value || typeof value !== 'object') {
        return null;
    }

    return value;
};

const getVisiBlocString = (key) => {
    if (typeof VisiBlocData !== 'object' || VisiBlocData === null) {
        return '';
    }

    const value = VisiBlocData[key];

    return typeof value === 'string' ? value : '';
};

const FALLBACK_PREVIEW_UNSAFE_SELECTORS =
    'script, iframe, frame, frameset, object, embed, link, meta, style, noscript, form, input, button, textarea, select';

const sanitizeFallbackPreviewHtml = (html) => {
    if (typeof html !== 'string') {
        return '';
    }

    const trimmed = html.trim();

    if (!trimmed) {
        return '';
    }

    if (typeof document === 'undefined') {
        return trimmed;
    }

    const template = document.createElement('template');
    template.innerHTML = trimmed;

    template.content.querySelectorAll(FALLBACK_PREVIEW_UNSAFE_SELECTORS).forEach((node) => {
        node.remove();
    });

    template.content.querySelectorAll('*').forEach((element) => {
        Array.from(element.attributes).forEach((attribute) => {
            const attributeName = attribute.name.toLowerCase();

            if (attributeName.startsWith('on')) {
                element.removeAttribute(attribute.name);

                return;
            }

            if (['src', 'href', 'xlink:href'].includes(attributeName)) {
                const value = attribute.value.trim().toLowerCase();

                if (value.startsWith('javascript:') || value.startsWith('data:')) {
                    element.removeAttribute(attribute.name);
                }
            }
        });
    });

    return template.innerHTML.trim();
};

const normalizeFallbackBlockOption = (item) => {
    if (!item || typeof item !== 'object') {
        return null;
    }

    const rawValue = typeof item.value === 'number' ? item.value : parseInt(item.value, 10);
    const numericValue = Number.isNaN(rawValue) ? 0 : rawValue;

    if (numericValue <= 0) {
        return null;
    }

    const label = typeof item.label === 'string' && item.label.trim() ? item.label.trim() : `#${numericValue}`;

    return {
        value: String(numericValue),
        label,
    };
};

const createFallbackOptionFromRestRecord = (record) => {
    if (!record || typeof record !== 'object') {
        return null;
    }

    const idCandidate = typeof record.id === 'number' ? record.id : parseInt(record.id, 10);

    if (Number.isNaN(idCandidate) || idCandidate <= 0) {
        return null;
    }

    const label = record.title && typeof record.title.rendered === 'string'
        ? decodeEntities(record.title.rendered).trim()
        : '';

    return normalizeFallbackBlockOption({
        value: idCandidate,
        label,
    });
};

const normalizeRestPath = (url) => {
    if (typeof url !== 'string') {
        return '';
    }

    const trimmed = url.trim();

    if (!trimmed) {
        return '';
    }

    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
        const match = trimmed.match(/^https?:\/\/[^/]+(.*)$/);

        if (match && match[1]) {
            return match[1] || '/';
        }
    }

    return trimmed;
};

const FallbackBlockSelect = ({
    value,
    onChange,
    disabled,
    endpoint,
    initialOptions,
    onOptionsLoaded,
}) => {
    const normalizedInitialOptions = useMemo(() => {
        if (!Array.isArray(initialOptions)) {
            return [];
        }

        return initialOptions
            .map((option) => normalizeFallbackBlockOption(option))
            .filter(Boolean);
    }, [initialOptions]);
    const [options, setOptions] = useState(normalizedInitialOptions);
    const [searchValue, setSearchValue] = useState('');
    const [page, setPage] = useState(1);
    const [isLoading, setIsLoading] = useState(false);
    const [isEnsuringSelection, setIsEnsuringSelection] = useState(false);
    const [hasMore, setHasMore] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const [errorDetails, setErrorDetails] = useState(null);
    const [reloadToken, setReloadToken] = useState(0);

    useEffect(() => {
        setOptions(normalizedInitialOptions);

        if (typeof onOptionsLoaded === 'function' && normalizedInitialOptions.length) {
            onOptionsLoaded(normalizedInitialOptions);
        }
    }, [normalizedInitialOptions, onOptionsLoaded]);

    useEffect(() => {
        if (!endpoint) {
            setHasMore(false);
            setIsLoading(false);

            return undefined;
        }

        let isMounted = true;
        const controller = new AbortController();

        setIsLoading(true);
        setErrorMessage('');
        setErrorDetails(null);

        const fetchBlocks = async () => {
            try {
                const query = {
                    page,
                    per_page: FALLBACK_BLOCKS_PER_PAGE,
                };

                if (searchValue && searchValue.trim()) {
                    query.search = searchValue.trim();
                }

                const requestPath = addQueryArgs(endpoint, query);
                const response = await apiFetch({
                    path: requestPath,
                    signal: controller.signal,
                    parse: false,
                });
                const payload = await response.json();

                if (!response.ok) {
                    const httpError = new Error(
                        (payload && typeof payload.message === 'string'
                            ? payload.message
                            : __('La requête REST a échoué.', 'visi-bloc-jlg')) ||
                            __('La requête REST a échoué.', 'visi-bloc-jlg'),
                    );

                    httpError.status = response.status;
                    httpError.statusText = response.statusText;

                    if (payload && typeof payload.code === 'string') {
                        httpError.code = payload.code;
                    }

                    httpError.responseJson = payload;

                    throw httpError;
                }

                if (!isMounted) {
                    return;
                }

                const items = Array.isArray(payload?.items) ? payload.items : [];
                const nextOptions = items
                    .map((item) => normalizeFallbackBlockOption(item) || createFallbackOptionFromRestRecord(item))
                    .filter(Boolean);
                const pagination = payload && payload.pagination ? payload.pagination : {};
                const totalPages = pagination && typeof pagination.totalPages !== 'undefined'
                    ? parseInt(pagination.totalPages, 10)
                    : null;
                const effectiveTotalPages = Number.isNaN(totalPages) ? null : totalPages;

                setHasMore(
                    effectiveTotalPages
                        ? page < effectiveTotalPages
                        : nextOptions.length === FALLBACK_BLOCKS_PER_PAGE,
                );

                setOptions((currentOptions) => {
                    if (page === 1) {
                        return nextOptions;
                    }

                    const merged = [...currentOptions];

                    nextOptions.forEach((option) => {
                        const existingIndex = merged.findIndex((item) => item.value === option.value);

                        if (existingIndex === -1) {
                            merged.push(option);
                        } else {
                            merged[existingIndex] = option;
                        }
                    });

                    return merged;
                });

                if (typeof onOptionsLoaded === 'function' && nextOptions.length) {
                    onOptionsLoaded(nextOptions);
                }

                setErrorMessage('');
                setErrorDetails(null);
            } catch (error) {
                if (!isMounted || (error && error.name === 'AbortError')) {
                    return;
                }

                const restPayload = error && typeof error === 'object' ? error.responseJson : null;
                const httpStatus = error && typeof error.status === 'number' ? error.status : null;
                const httpStatusText =
                    error && typeof error.statusText === 'string' ? error.statusText : '';
                const restCode =
                    restPayload && typeof restPayload.code === 'string' ? restPayload.code : '';
                const restMessage =
                    restPayload && typeof restPayload.message === 'string'
                        ? restPayload.message
                        : '';

                const summaryMessage = httpStatus
                    ? sprintf(
                          __('Erreur %s lors du chargement des blocs de repli.', 'visi-bloc-jlg'),
                          httpStatus,
                      )
                    : __('Impossible de charger la liste des blocs de repli.', 'visi-bloc-jlg');

                setErrorMessage(summaryMessage);
                setErrorDetails({
                    status: httpStatus,
                    statusText: httpStatusText,
                    code: restCode,
                    message: restMessage,
                });
                setHasMore(false);

                if (typeof console !== 'undefined' && typeof console.error === 'function') {
                    console.error('VisiBloc – fallback blocks request failed', error);
                }

                if (typeof doAction === 'function') {
                    doAction('visibloc_jlg.fallback_blocks_error', {
                        error,
                        endpoint,
                        page,
                        search: searchValue,
                        status: httpStatus,
                        code: restCode,
                    });
                }
            } finally {
                if (isMounted) {
                    setIsLoading(false);
                }
            }
        };

        fetchBlocks();

        return () => {
            isMounted = false;
            controller.abort();
        };
    }, [endpoint, page, searchValue, onOptionsLoaded, reloadToken]);

    useEffect(() => {
        if (!value) {
            return;
        }

        const optionValue = String(value);

        if (options.some((option) => option.value === optionValue)) {
            return;
        }

        let isMounted = true;
        setIsEnsuringSelection(true);

        apiFetch({
            path: addQueryArgs(`/wp/v2/blocks/${value}`, {
                context: 'edit',
                _fields: 'id,title.rendered',
            }),
        })
            .then((record) => {
                if (!isMounted) {
                    return;
                }

                const option = createFallbackOptionFromRestRecord(record);

                if (!option) {
                    return;
                }

                setOptions((currentOptions) => {
                    if (currentOptions.some((item) => item.value === option.value)) {
                        return currentOptions;
                    }

                    return [...currentOptions, option];
                });

                if (typeof onOptionsLoaded === 'function') {
                    onOptionsLoaded([option]);
                }
            })
            .catch(() => {})
            .finally(() => {
                if (isMounted) {
                    setIsEnsuringSelection(false);
                }
            });

        return () => {
            isMounted = false;
        };
    }, [value, options, onOptionsLoaded]);

    const handleFilterValueChange = useCallback((inputValue) => {
        setSearchValue(inputValue || '');
        setPage(1);
    }, []);

    const handleChange = useCallback(
        (nextValue) => {
            if (typeof onChange !== 'function') {
                return;
            }

            if (typeof nextValue !== 'string') {
                onChange(undefined);

                return;
            }

            const parsedValue = parseInt(nextValue, 10);

            if (Number.isNaN(parsedValue) || parsedValue <= 0) {
                onChange(undefined);

                return;
            }

            onChange(parsedValue);
        },
        [onChange],
    );

    const currentValue = value ? String(value) : '';
    const showEmptyNotice = !isLoading && !isEnsuringSelection && !errorMessage && !options.length;

    const handleRetry = useCallback(() => {
        setErrorMessage('');
        setErrorDetails(null);
        setPage(1);
        setReloadToken((token) => token + 1);
    }, []);

    const errorMetaParts = [];

    if (errorDetails) {
        if (errorDetails.status) {
            errorMetaParts.push(
                sprintf(__('Statut HTTP : %s', 'visi-bloc-jlg'), errorDetails.status),
            );
        }

        if (errorDetails.statusText) {
            errorMetaParts.push(errorDetails.statusText);
        }

        if (errorDetails.code) {
            errorMetaParts.push(sprintf(__('Code : %s', 'visi-bloc-jlg'), errorDetails.code));
        }
    }

    return (
        <div className="visibloc-fallback-selector">
            <ComboboxControl
                label={__('Bloc réutilisable', 'visi-bloc-jlg')}
                value={currentValue}
                options={options}
                onChange={handleChange}
                onFilterValueChange={handleFilterValueChange}
                __nextHasNoMarginBottom
                placeholder={__('Rechercher un bloc réutilisable…', 'visi-bloc-jlg')}
                disabled={disabled}
            />
            {(isLoading || isEnsuringSelection) && (
                <div className="visibloc-fallback-selector__status" role="status">
                    <Spinner />
                    <span>{__('Chargement des blocs…', 'visi-bloc-jlg')}</span>
                </div>
            )}
            {!isLoading && !isEnsuringSelection && errorMessage && (
                <Notice status="error" isDismissible={false}>
                    <div className="visibloc-fallback-selector__error">
                        <p className="visibloc-fallback-selector__error-summary">{errorMessage}</p>
                        {errorMetaParts.length > 0 ? (
                            <p className="visibloc-fallback-selector__error-meta">
                                {errorMetaParts.join(' · ')}
                            </p>
                        ) : null}
                        {errorDetails && errorDetails.message ? (
                            <p className="visibloc-fallback-selector__error-message">
                                {errorDetails.message}
                            </p>
                        ) : null}
                        <div className="visibloc-fallback-selector__error-actions">
                            <Button
                                variant="secondary"
                                onClick={handleRetry}
                                disabled={isLoading || isEnsuringSelection}
                            >
                                {__('Réessayer', 'visi-bloc-jlg')}
                            </Button>
                        </div>
                    </div>
                </Notice>
            )}
            {showEmptyNotice && !searchValue.trim() && (
                <Notice status="warning" isDismissible={false}>
                    {__('Aucun bloc réutilisable publié n’est disponible.', 'visi-bloc-jlg')}
                </Notice>
            )}
            {showEmptyNotice && searchValue.trim() && (
                <p className="visibloc-fallback-selector__message">
                    {__('Aucun bloc ne correspond à votre recherche.', 'visi-bloc-jlg')}
                </p>
            )}
            {hasMore && !errorMessage && endpoint && (
                <div className="visibloc-fallback-selector__actions">
                    <Button
                        variant="secondary"
                        onClick={() => setPage((currentPage) => currentPage + 1)}
                        disabled={isLoading || isEnsuringSelection}
                    >
                        {isLoading
                            ? __('Chargement…', 'visi-bloc-jlg')
                            : __('Charger plus de blocs', 'visi-bloc-jlg')}
                    </Button>
                </div>
            )}
        </div>
    );
};

const getTextFallbackPreviewHtml = (text) => {
    if (typeof text !== 'string') {
        return '';
    }

    const trimmed = text.trim();

    if (!trimmed) {
        return '';
    }

    let html = trimmed;

    if (typeof autop === 'function') {
        html = autop(trimmed);
    }

    return sanitizeFallbackPreviewHtml(html);
};

const getBlockHasFallback = (attrs) => {
    if (!attrs || typeof attrs !== 'object') {
        return false;
    }

    const fallbackEnabled = typeof attrs.fallbackEnabled === 'undefined' ? true : Boolean(attrs.fallbackEnabled);
    const fallbackBehavior = typeof attrs.fallbackBehavior === 'string' ? attrs.fallbackBehavior : 'inherit';

    if (!fallbackEnabled) {
        return false;
    }

    if (fallbackBehavior === 'text') {
        const fallbackCustomText = typeof attrs.fallbackCustomText === 'string' ? attrs.fallbackCustomText : '';

        return fallbackCustomText.trim().length > 0;
    }

    if (fallbackBehavior === 'block') {
        return Boolean(attrs.fallbackBlockId);
    }

    const fallbackSettings = getVisiBlocObject('fallbackSettings') || {};

    return Boolean(fallbackSettings && fallbackSettings.hasContent);
};

const DAY_OF_WEEK_LOOKUP = (() => {
    const entries = getVisiBlocArray('daysOfWeek');

    const map = new Map();

    entries.forEach((item) => {
        if (item && typeof item === 'object' && typeof item.value === 'string') {
            map.set(item.value, item.label || item.value);
        }
    });

    return map;
})();

const getDefaultAdvancedVisibility = () => ({
    logic: DEFAULT_ADVANCED_VISIBILITY.logic,
    rules: [...DEFAULT_ADVANCED_VISIBILITY.rules],
    savedGroups: [...DEFAULT_ADVANCED_VISIBILITY.savedGroups],
});

const createRuleId = () => `rule-${Math.random().toString(36).slice(2)}-${Date.now()}`;

const getFirstOptionValue = (options) => {
    if (!Array.isArray(options) || !options.length) {
        return '';
    }

    const first = options.find((option) => option && typeof option.value !== 'undefined');

    if (!first) {
        return '';
    }

    const firstValue = typeof first.value === 'undefined' || first.value === null ? '' : first.value;

    return String(firstValue);
};

const normalizeCountryCode = (value) => {
    if (typeof value !== 'string') {
        return '';
    }

    const sanitized = value.replace(/[^a-z0-9]/gi, '').toUpperCase();

    return sanitized.length === 2 ? sanitized : '';
};

const parseCountryTokensFromString = (input) => {
    if (typeof input !== 'string') {
        return [];
    }

    return Array.from(
        new Set(
            input
                .split(/[,\s]+/)
                .map((token) => normalizeCountryCode(token))
                .filter(Boolean),
        ),
    );
};

const CountryTokensTextControl = ({ value, onChange, label, placeholder }) => {
    const sanitizedTokens = useMemo(() => {
        if (!Array.isArray(value)) {
            return [];
        }

        return value
            .map((token) => normalizeCountryCode(token))
            .filter(Boolean);
    }, [value]);
    const [inputValue, setInputValue] = useState(sanitizedTokens.join(', '));

    useEffect(() => {
        setInputValue(sanitizedTokens.join(', '));
    }, [sanitizedTokens]);

    const handleChange = useCallback(
        (nextValue) => {
            setInputValue(nextValue);

            if (typeof onChange === 'function') {
                onChange(parseCountryTokensFromString(nextValue));
            }
        },
        [onChange],
    );

    return (
        <TextControl
            label={label}
            value={inputValue}
            onChange={handleChange}
            placeholder={placeholder}
            help={__(
                'Séparez les codes pays par des virgules ou des espaces (ex. FR, CA, US).',
                'visi-bloc-jlg',
            )}
        />
    );
};

const getDefaultPostTypeRule = () => {
    const options = getVisiBlocArray('postTypes');

    return {
        id: createRuleId(),
        type: 'post_type',
        operator: 'is',
        value: getFirstOptionValue(options),
    };
};

const getDefaultTaxonomyRule = () => {
    const taxonomies = getVisiBlocArray('taxonomies');
    const firstTaxonomy = taxonomies.find((item) => item && typeof item.slug === 'string');

    return {
        id: createRuleId(),
        type: 'taxonomy',
        operator: 'in',
        taxonomy: firstTaxonomy ? firstTaxonomy.slug : '',
        terms: [],
        savedGroups: [],
    };
};

const getDefaultTemplateRule = () => {
    const templates = getVisiBlocArray('templates');

    return {
        id: createRuleId(),
        type: 'template',
        operator: 'is',
        value: getFirstOptionValue(templates),
    };
};

const getDefaultRecurringRule = () => ({
    id: createRuleId(),
    type: 'recurring_schedule',
    operator: 'matches',
    ...DEFAULT_RECURRING_SCHEDULE,
});

const getDefaultLoggedInStatusRule = () => {
    const statuses = getVisiBlocArray('loginStatuses');

    return {
        id: createRuleId(),
        type: 'logged_in_status',
        operator: 'is',
        value: getFirstOptionValue(statuses),
    };
};

const getDefaultRoleGroupRule = () => {
    const groups = getVisiBlocArray('roleGroups');

    return {
        id: createRuleId(),
        type: 'user_role_group',
        operator: 'matches',
        group: getFirstOptionValue(groups),
    };
};

const getDefaultUserSegmentRule = () => {
    const segments = getVisiBlocArray('userSegments');

    return {
        id: createRuleId(),
        type: 'user_segment',
        operator: 'matches',
        segment: getFirstOptionValue(segments),
    };
};

const getDefaultWooCommerceCartRule = () => {
    const sources = getVisiBlocArray('woocommerceTaxonomies');
    const firstTaxonomy = sources.find((item) => item && typeof item.slug === 'string');

    return {
        id: createRuleId(),
        type: 'woocommerce_cart',
        operator: 'contains',
        taxonomy: firstTaxonomy ? firstTaxonomy.slug : '',
        terms: [],
    };
};

const getDefaultQueryParamRule = () => {
    const params = getVisiBlocArray('commonQueryParams');

    return {
        id: createRuleId(),
        type: 'query_param',
        operator: 'equals',
        param: getFirstOptionValue(params),
        value: '',
    };
};

const getDefaultCookieRule = () => {
    const cookies = getVisiBlocArray('commonCookies');

    return {
        id: createRuleId(),
        type: 'cookie',
        operator: 'equals',
        name: getFirstOptionValue(cookies),
        value: '',
    };
};

const getDefaultVisitCountRule = () => ({
    id: createRuleId(),
    type: 'visit_count',
    operator: 'at_least',
    threshold: 3,
});

const getDefaultGeolocationRule = () => {
    const countries = getVisiBlocArray('geolocationCountries');
    const firstCountry = countries.find(
        (item) => item && typeof item.value === 'string' && normalizeCountryCode(item.value),
    );
    const defaultCountry = firstCountry ? normalizeCountryCode(firstCountry.value) : '';

    return {
        id: createRuleId(),
        type: 'geolocation',
        operator: 'in',
        countries: defaultCountry ? [defaultCountry] : [],
    };
};

const createDefaultRuleForType = (type) => {
    switch (type) {
        case 'taxonomy':
            return getDefaultTaxonomyRule();
        case 'template':
            return getDefaultTemplateRule();
        case 'recurring_schedule':
            return getDefaultRecurringRule();
        case 'logged_in_status':
            return getDefaultLoggedInStatusRule();
        case 'user_role_group':
            return getDefaultRoleGroupRule();
        case 'user_segment':
            return getDefaultUserSegmentRule();
        case 'woocommerce_cart':
            return getDefaultWooCommerceCartRule();
        case 'query_param':
            return getDefaultQueryParamRule();
        case 'cookie':
            return getDefaultCookieRule();
        case 'visit_count':
            return getDefaultVisitCountRule();
        case 'geolocation':
            return getDefaultGeolocationRule();
        case 'post_type':
        default:
            return getDefaultPostTypeRule();
    }
};

const normalizeRule = (rule) => {
    if (!rule || typeof rule !== 'object') {
        return null;
    }

    const { type } = rule;

    if (!SUPPORTED_ADVANCED_RULE_TYPES.includes(type)) {
        return null;
    }

    const normalized = {
        id: typeof rule.id === 'string' && rule.id ? rule.id : createRuleId(),
        type,
    };

    if (type === 'post_type') {
        normalized.operator = rule.operator === 'is_not' ? 'is_not' : 'is';
        normalized.value = typeof rule.value === 'string' ? rule.value : '';

        return normalized;
    }

    if (type === 'taxonomy') {
        normalized.operator = rule.operator === 'not_in' ? 'not_in' : 'in';
        normalized.taxonomy = typeof rule.taxonomy === 'string' ? rule.taxonomy : '';
        normalized.terms = Array.isArray(rule.terms)
            ? rule.terms
                  .map((term) => (typeof term === 'string' || typeof term === 'number' ? String(term) : ''))
                  .filter(Boolean)
            : [];
        normalized.savedGroups = Array.isArray(rule.savedGroups)
            ? rule.savedGroups
                  .map((group) => {
                      if (!group || typeof group !== 'object') {
                          return null;
                      }

                      const terms = Array.isArray(group.terms)
                          ? group.terms
                                .map((term) =>
                                    typeof term === 'string' || typeof term === 'number' ? String(term) : '',
                                )
                                .filter(Boolean)
                          : [];

                      if (!terms.length) {
                          return null;
                      }

                      const rawId = typeof group.id === 'string' ? group.id.trim() : '';
                      const id = rawId || `group-${terms.join('-')}`;
                      const label = typeof group.label === 'string' ? group.label.trim() : '';

                      return {
                          id,
                          label: label || __('Sélection enregistrée', 'visi-bloc-jlg'),
                          terms,
                      };
                  })
                  .filter(Boolean)
            : [];

        return normalized;
    }

    if (type === 'template') {
        normalized.operator = rule.operator === 'is_not' ? 'is_not' : 'is';
        normalized.value = typeof rule.value === 'string' ? rule.value : '';

        return normalized;
    }

    if (type === 'logged_in_status') {
        normalized.operator = rule.operator === 'is_not' ? 'is_not' : 'is';
        normalized.value = typeof rule.value === 'string' ? rule.value : '';

        return normalized;
    }

    if (type === 'user_role_group') {
        normalized.operator = rule.operator === 'does_not_match' ? 'does_not_match' : 'matches';
        normalized.group = typeof rule.group === 'string' ? rule.group : '';

        return normalized;
    }

    if (type === 'user_segment') {
        normalized.operator = rule.operator === 'does_not_match' ? 'does_not_match' : 'matches';
        normalized.segment = typeof rule.segment === 'string' ? rule.segment : '';

        return normalized;
    }

    if (type === 'woocommerce_cart') {
        normalized.operator = rule.operator === 'not_contains' ? 'not_contains' : 'contains';
        normalized.taxonomy = typeof rule.taxonomy === 'string' ? rule.taxonomy : '';
        normalized.terms = Array.isArray(rule.terms)
            ? rule.terms
                  .map((term) => (typeof term === 'string' || typeof term === 'number' ? String(term) : ''))
                  .filter(Boolean)
            : [];

        return normalized;
    }

    if (type === 'query_param') {
        const allowedOperators = [
            'equals',
            'not_equals',
            'contains',
            'not_contains',
            'exists',
            'not_exists',
        ];

        normalized.operator = allowedOperators.includes(rule.operator)
            ? rule.operator
            : 'equals';
        normalized.param = typeof rule.param === 'string' ? rule.param : '';
        normalized.value = typeof rule.value === 'string' ? rule.value : '';

        return normalized;
    }

    if (type === 'cookie') {
        const allowedOperators = [
            'equals',
            'not_equals',
            'contains',
            'not_contains',
            'exists',
            'not_exists',
        ];

        normalized.operator = allowedOperators.includes(rule.operator)
            ? rule.operator
            : 'equals';
        normalized.name = typeof rule.name === 'string' ? rule.name : '';
        normalized.value = typeof rule.value === 'string' ? rule.value : '';

        return normalized;
    }

    if (type === 'geolocation') {
        const operator = rule.operator === 'not_in' ? 'not_in' : 'in';
        const countries = Array.isArray(rule.countries)
            ? Array.from(
                  new Set(
                      rule.countries
                          .map(normalizeCountryCode)
                          .filter(Boolean),
                  ),
              )
            : [];

        normalized.operator = operator;
        normalized.countries = countries;

        return normalized;
    }

    if (type === 'visit_count') {
        const allowedOperators = ['at_least', 'at_most', 'equals', 'not_equals'];
        const parsedThreshold = Number.parseInt(rule.threshold, 10);
        const threshold = Number.isFinite(parsedThreshold) && parsedThreshold >= 0 ? parsedThreshold : 0;

        normalized.operator = allowedOperators.includes(rule.operator) ? rule.operator : 'at_least';
        normalized.threshold = threshold;

        return normalized;
    }

    // Recurring schedule
    normalized.operator = 'matches';
    normalized.frequency = rule.frequency === 'weekly' ? 'weekly' : 'daily';
    normalized.days = Array.isArray(rule.days)
        ? rule.days
              .map((day) => (typeof day === 'string' ? day : ''))
              .filter((day) => DAY_OF_WEEK_LOOKUP.has(day))
        : [];
    normalized.startTime = typeof rule.startTime === 'string' ? rule.startTime : DEFAULT_RECURRING_SCHEDULE.startTime;
    normalized.endTime = typeof rule.endTime === 'string' ? rule.endTime : DEFAULT_RECURRING_SCHEDULE.endTime;

    return normalized;
};

const normalizeAdvancedVisibility = (value) => {
    if (!value || typeof value !== 'object') {
        return getDefaultAdvancedVisibility();
    }

    const logic = value.logic === 'OR' ? 'OR' : 'AND';
    const rules = Array.isArray(value.rules)
        ? value.rules
              .map(normalizeRule)
              .filter(Boolean)
        : [];

    const savedGroups = Array.isArray(value.savedGroups)
        ? value.savedGroups.filter((group) => group && typeof group === 'object')
        : [];

    return {
        logic,
        rules,
        savedGroups,
    };
};

const getDeviceVisibilitySummaryFromAttributes = (attrs) => {
    if (!attrs || typeof attrs !== 'object') {
        return '';
    }

    const deviceVisibility =
        typeof attrs.deviceVisibility === 'string'
            ? attrs.deviceVisibility
            : DEVICE_VISIBILITY_DEFAULT_OPTION.id;

    if (!deviceVisibility || deviceVisibility === DEVICE_VISIBILITY_DEFAULT_OPTION.id) {
        return '';
    }

    const group = DEVICE_VISIBILITY_OPTIONS.find(
        (item) =>
            item &&
            Array.isArray(item.options) &&
            item.options.some((option) => option.id === deviceVisibility),
    );
    const option = DEVICE_VISIBILITY_FLAT_OPTIONS.find((item) => item.id === deviceVisibility);

    if (!option) {
        return '';
    }

    return group ? `${group.label} – ${option.label}` : option.label;
};

const getSchedulingSummaryFromAttributes = (attrs) => {
    const siteTimezoneLabel = sprintf(__('Fuseau du site (%s)', 'visi-bloc-jlg'), TIMEZONE_LABEL);

    if (!attrs || typeof attrs !== 'object') {
        return {
            isSchedulingEnabled: false,
            scheduleSummary: __('Aucune programmation.', 'visi-bloc-jlg'),
            timezoneDisplayLabel: siteTimezoneLabel,
            hasScheduleRangeError: false,
            hasCustomScheduleTimezone: false,
        };
    }

    const isSchedulingEnabled = Boolean(attrs.isSchedulingEnabled);
    const publishStartDate = typeof attrs.publishStartDate === 'string' ? attrs.publishStartDate : '';
    const publishEndDate = typeof attrs.publishEndDate === 'string' ? attrs.publishEndDate : '';
    const publishTimezone = typeof attrs.publishTimezone === 'string' ? attrs.publishTimezone : '';

    const timezoneEntries = getVisiBlocArray('timezones');
    const timezoneOptions = timezoneEntries
        .map((item) => {
            if (!item || typeof item !== 'object') {
                return null;
            }

            const value = typeof item.value === 'string' ? item.value.trim() : '';

            if (!value) {
                return null;
            }

            const label =
                typeof item.label === 'string' && item.label.trim() ? item.label : value;

            return {
                value,
                label,
            };
        })
        .filter(Boolean);

    const timezoneControlOptions = [
        { value: SITE_TIMEZONE_VALUE, label: siteTimezoneLabel },
        ...timezoneOptions,
    ];

    const normalizedPublishTimezone = timezoneControlOptions.some(
        (option) => option.value === publishTimezone,
    )
        ? publishTimezone
        : SITE_TIMEZONE_VALUE;
    const timezoneDisplayLabel =
        (timezoneControlOptions.find((option) => option.value === normalizedPublishTimezone) || {})
            .label || siteTimezoneLabel;
    const hasCustomScheduleTimezone =
        isSchedulingEnabled && normalizedPublishTimezone !== SITE_TIMEZONE_VALUE;

    let scheduleSummary = __('Aucune programmation.', 'visi-bloc-jlg');

    const startDateObj = parseDateValue(publishStartDate);
    const endDateObj = parseDateValue(publishEndDate);
    const hasScheduleRangeError =
        isSchedulingEnabled &&
        !!startDateObj &&
        !!endDateObj &&
        endDateObj.getTime() < startDateObj.getTime();

    if (isSchedulingEnabled) {
        const startDate = formatScheduleDate(publishStartDate);
        const endDate = formatScheduleDate(publishEndDate);

        if (startDate && endDate) {
            /* translators: 1: Start date, 2: end date. */
            scheduleSummary = sprintf(__('Du %s au %s.', 'visi-bloc-jlg'), startDate, endDate);
        } else if (startDate) {
            /* translators: %s: Start date. */
            scheduleSummary = sprintf(__('À partir du %s.', 'visi-bloc-jlg'), startDate);
        } else if (endDate) {
            /* translators: %s: End date. */
            scheduleSummary = sprintf(__('Jusqu\'au %s.', 'visi-bloc-jlg'), endDate);
        } else {
            scheduleSummary = __('Activée, mais sans date définie.', 'visi-bloc-jlg');
        }

        if (hasScheduleRangeError) {
            scheduleSummary = __('Dates de programmation invalides.', 'visi-bloc-jlg');
        }
    }

    return {
        isSchedulingEnabled,
        scheduleSummary,
        timezoneDisplayLabel,
        hasScheduleRangeError,
        hasCustomScheduleTimezone,
    };
};

const getRolesSummary = (roles) => {
    const normalizedRoles = Array.isArray(roles)
        ? roles
              .map((role) => (typeof role === 'string' ? role : ''))
              .filter(Boolean)
        : [];
    const uniqueRoles = Array.from(new Set(normalizedRoles));
    const count = uniqueRoles.length;

    if (!count) {
        return {
            summary: '',
            count: 0,
        };
    }

    return {
        summary: sprintf(_n('%d rôle', '%d rôles', count, 'visi-bloc-jlg'), count),
        count,
    };
};

const getAdvancedRulesSummary = (advancedVisibility) => {
    if (!advancedVisibility || typeof advancedVisibility !== 'object') {
        return {
            summary: '',
            count: 0,
        };
    }

    const rulesCount = Array.isArray(advancedVisibility.rules)
        ? advancedVisibility.rules.length
        : 0;

    if (!rulesCount) {
        return {
            summary: '',
            count: 0,
        };
    }

    const logicLabel =
        advancedVisibility.logic === 'OR'
            ? __('OU', 'visi-bloc-jlg')
            : __('ET', 'visi-bloc-jlg');

    return {
        summary: sprintf(
            _n('%1$d règle %2$s', '%1$d règles %2$s', rulesCount, 'visi-bloc-jlg'),
            rulesCount,
            logicLabel,
        ),
        count: rulesCount,
    };
};

const getConditionalDescriptionFromSummaries = ({
    deviceVisibilitySummary,
    isSchedulingEnabled,
    scheduleSummary,
    timezoneDisplayLabel,
    rolesSummary,
    advancedRulesSummary,
}) => {
    const parts = [];

    if (deviceVisibilitySummary) {
        parts.push(sprintf(__('Appareils : %s', 'visi-bloc-jlg'), deviceVisibilitySummary));
    }

    if (isSchedulingEnabled) {
        parts.push(sprintf(__('Programmation : %s', 'visi-bloc-jlg'), scheduleSummary));
        parts.push(sprintf(__('Fuseau horaire : %s', 'visi-bloc-jlg'), timezoneDisplayLabel));
    }

    if (rolesSummary) {
        parts.push(sprintf(__('Rôles ciblés : %s', 'visi-bloc-jlg'), rolesSummary));
    }

    if (advancedRulesSummary) {
        parts.push(sprintf(__('Règles avancées : %s', 'visi-bloc-jlg'), advancedRulesSummary));
    }

    const description = parts.join('\n').trim();

    return {
        description,
        hasConditions: parts.length > 0,
    };
};

const getVisibilitySummariesForAttributes = (attrs, advancedVisibility = null) => {
    const deviceVisibilitySummary = getDeviceVisibilitySummaryFromAttributes(attrs);
    const scheduling = getSchedulingSummaryFromAttributes(attrs);
    const rolesSummaryResult = getRolesSummary(attrs ? attrs.visibilityRoles : []);
    const normalizedAdvanced =
        advancedVisibility || normalizeAdvancedVisibility(attrs ? attrs.advancedVisibility : undefined);
    const advancedSummaryResult = getAdvancedRulesSummary(normalizedAdvanced);
    const { description: conditionalDescription, hasConditions } =
        getConditionalDescriptionFromSummaries({
            deviceVisibilitySummary,
            isSchedulingEnabled: scheduling.isSchedulingEnabled,
            scheduleSummary: scheduling.scheduleSummary,
            timezoneDisplayLabel: scheduling.timezoneDisplayLabel,
            rolesSummary: rolesSummaryResult.summary,
            advancedRulesSummary: advancedSummaryResult.summary,
        });

    return {
        deviceVisibilitySummary,
        scheduling,
        rolesSummary: rolesSummaryResult.summary,
        rolesCount: rolesSummaryResult.count,
        advancedRulesSummary: advancedSummaryResult.summary,
        advancedRulesCount: advancedSummaryResult.count,
        conditionalDescription,
        hasConditionalVisibility: hasConditions,
        normalizedAdvancedVisibility: normalizedAdvanced,
    };
};

const formatRelativeHours = (date, now = Date.now()) => {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
        return '';
    }

    const diffMs = date.getTime() - now;
    const absMs = Math.abs(diffMs);

    if (absMs < HOUR_IN_MS) {
        return diffMs >= 0
            ? __('dans moins d’une heure', 'visi-bloc-jlg')
            : __('depuis moins d’une heure', 'visi-bloc-jlg');
    }

    const hours = Math.round(absMs / HOUR_IN_MS);

    if (hours >= 48) {
        const days = Math.max(1, Math.round(hours / 24));

        return diffMs >= 0
            ? sprintf(_n('dans %d jour', 'dans %d jours', days, 'visi-bloc-jlg'), days)
            : sprintf(_n('depuis %d jour', 'depuis %d jours', days, 'visi-bloc-jlg'), days);
    }

    return diffMs >= 0
        ? sprintf(_n('dans %d heure', 'dans %d heures', hours, 'visi-bloc-jlg'), hours)
        : sprintf(_n('depuis %d heure', 'depuis %d heures', hours, 'visi-bloc-jlg'), hours);
};

const getVisibilityDiagnostics = (context) => {
    const defaultResult = {
        level: 'good',
        score: 100,
        headline: __('Parcours de visibilité prêt', 'visi-bloc-jlg'),
        summary: __('Les réglages respectent les standards UI/UX des solutions professionnelles.', 'visi-bloc-jlg'),
        subline: sprintf(__('Score de fiabilité : %d/100.', 'visi-bloc-jlg'), 100),
        notices: [],
    };

    if (!context || typeof context !== 'object') {
        return defaultResult;
    }

    const severityPenalties = {
        info: 6,
        warning: 18,
        critical: 35,
    };
    const severityWeights = {
        success: 0,
        info: 1,
        warning: 2,
        critical: 3,
    };

    let computedScore = 100;
    let highestSeverityWeight = 0;
    const notices = [];
    const actions = [];

    const pushAction = (action, normalizedSeverity, fallbackId) => {
        if (!action || typeof action !== 'object') {
            return;
        }

        const { label } = action;

        if (!label) {
            return;
        }

        const normalizedAction = {
            id: action.id || fallbackId,
            label,
            description: action.description || '',
            type: action.type || 'step',
            targetStep: action.targetStep || '',
            command: action.command || '',
            severity: action.severity || normalizedSeverity,
        };

        if (!normalizedAction.id) {
            normalizedAction.id = `${fallbackId}-action`;
        }

        if (actions.some((existing) => existing.id === normalizedAction.id)) {
            return;
        }

        actions.push(normalizedAction);
    };

    const pushNotice = ({ id, label, description = '', variant = 'default', severity = 'info', action = null }) => {
        if (!label) {
            return;
        }

        const normalizedSeverity = severityWeights.hasOwnProperty(severity) ? severity : 'info';
        const weight = severityWeights[normalizedSeverity] || 0;
        const penalty = severityPenalties[normalizedSeverity] || 0;

        computedScore -= penalty;
        highestSeverityWeight = Math.max(highestSeverityWeight, weight);

        notices.push({
            id: id || `notice-${notices.length + 1}`,
            label,
            description,
            variant,
            severity: normalizedSeverity,
            screenReaderText: SCREEN_READER_SEVERITY_LABELS[normalizedSeverity] || '',
        });

        if (action) {
            pushAction(action, normalizedSeverity, id || `notice-${notices.length}`);
        }
    };

    if (context.isHidden) {
        pushNotice({
            id: 'manual-hidden',
            label: __('Masquage manuel actif', 'visi-bloc-jlg'),
            description: __('Ce bloc restera invisible sur le front tant que le masquage manuel sera activé.', 'visi-bloc-jlg'),
            variant: 'hidden',
            severity: 'info',
            action: {
                id: 'action-reveal-block',
                type: 'command',
                command: 'reveal-block',
                label: __('Afficher ce bloc', 'visi-bloc-jlg'),
                description: __('Désactivez le masquage manuel pour rendre le contenu immédiatement visible.', 'visi-bloc-jlg'),
            },
        });
    } else if (context.hasConditionalVisibility) {
        pushNotice({
            id: 'conditional-filtering',
            label: __('Règles conditionnelles actives', 'visi-bloc-jlg'),
            description:
                context.conditionalDescription ||
                __('Plusieurs conditions filtrent l’affichage. Vérifiez les chevauchements éventuels.', 'visi-bloc-jlg'),
            variant: 'conditional',
            severity: 'info',
        });

        if (context.hasDeviceRestrictions) {
            pushAction(
                {
                    id: 'action-review-device-visibility',
                    type: 'step',
                    targetStep: 'device',
                    label: __('Ajuster les appareils ciblés', 'visi-bloc-jlg'),
                    description: __('Ouvrez l’onglet Appareils pour confirmer les restrictions par type d’appareil.', 'visi-bloc-jlg'),
                },
                'info',
                'conditional-filtering',
            );
        }

        if (context.scheduling && context.scheduling.isSchedulingEnabled) {
            pushAction(
                {
                    id: 'action-review-schedule-basics',
                    type: 'step',
                    targetStep: 'schedule',
                    label: __('Vérifier le calendrier', 'visi-bloc-jlg'),
                    description: __('Rejoignez l’onglet Calendrier pour ajuster la fenêtre de diffusion.', 'visi-bloc-jlg'),
                },
                'info',
                'conditional-filtering',
            );
        }

        if (context.rolesCount > 0) {
            pushAction(
                {
                    id: 'action-review-roles-targeting',
                    type: 'step',
                    targetStep: 'roles',
                    label: __('Examiner les rôles ciblés', 'visi-bloc-jlg'),
                    description: __('Accédez à l’onglet Rôles pour valider l’audience sélectionnée.', 'visi-bloc-jlg'),
                },
                'info',
                'conditional-filtering',
            );
        }

        if (context.hasAdvancedRules) {
            pushAction(
                {
                    id: 'action-review-advanced-filtering',
                    type: 'step',
                    targetStep: 'advanced',
                    label: __('Réviser les règles avancées', 'visi-bloc-jlg'),
                    description: __('Ouvrez l’onglet Règles avancées pour inspecter les conditions appliquées.', 'visi-bloc-jlg'),
                },
                'info',
                'conditional-filtering',
            );
        }
    }

    const scheduling = context.scheduling || {};
    let hasScheduleAlert = false;

    const pushScheduleNotice = (notice) => {
        if (!notice) {
            return;
        }

        if (notice.severity !== 'success') {
            hasScheduleAlert = true;
        }

        pushNotice(notice);
    };

        if (scheduling.isSchedulingEnabled) {
            if (scheduling.hasScheduleRangeError) {
                pushScheduleNotice({
                    id: 'schedule-invalid',
                    label: __('Programmation incohérente', 'visi-bloc-jlg'),
                    description: __('La date de fin doit être postérieure à la date de début pour éviter une coupure prématurée.', 'visi-bloc-jlg'),
                    variant: 'critical',
                    severity: 'critical',
                    action: {
                        id: 'action-fix-schedule-range',
                        type: 'step',
                        targetStep: 'schedule',
                        label: __('Corriger les dates de programmation', 'visi-bloc-jlg'),
                        description: __('Ajustez les dates de début et de fin dans l’onglet Calendrier.', 'visi-bloc-jlg'),
                    },
                });
            }

            const now = Date.now();
            const startDate = parseDateValue(scheduling.publishStartDate);
        const endDate = parseDateValue(scheduling.publishEndDate);

            if (endDate && endDate.getTime() < now) {
                pushScheduleNotice({
                    id: 'schedule-expired',
                    label: __('Programmation expirée', 'visi-bloc-jlg'),
                    description: sprintf(__('Le bloc est masqué depuis %s.', 'visi-bloc-jlg'), formatRelativeHours(endDate, now)),
                    variant: 'critical',
                    severity: 'critical',
                    action: {
                        id: 'action-refresh-schedule',
                        type: 'step',
                        targetStep: 'schedule',
                        label: __('Mettre à jour le calendrier', 'visi-bloc-jlg'),
                        description: __('Définissez une nouvelle période de diffusion pour réactiver le bloc.', 'visi-bloc-jlg'),
                    },
                });
            } else if (endDate) {
                const diffMs = endDate.getTime() - now;

                if (diffMs <= RELIABILITY_CRITICAL_THRESHOLD_HOURS * HOUR_IN_MS) {
                    pushScheduleNotice({
                        id: 'schedule-end-critical',
                        label: __('Expiration imminente', 'visi-bloc-jlg'),
                        description: sprintf(__('Le bloc sera masqué %s.', 'visi-bloc-jlg'), formatRelativeHours(endDate, now)),
                        variant: 'schedule',
                        severity: 'critical',
                        action: {
                            id: 'action-prepare-expiration',
                            type: 'step',
                            targetStep: 'schedule',
                            label: __('Planifier la suite', 'visi-bloc-jlg'),
                            description: __('Confirmez ou modifiez la date de fin pour éviter une coupure inattendue.', 'visi-bloc-jlg'),
                        },
                    });
                } else if (diffMs <= RELIABILITY_WARNING_THRESHOLD_HOURS * HOUR_IN_MS) {
                    pushScheduleNotice({
                        id: 'schedule-end-warning',
                        label: __('Expiration prochaine', 'visi-bloc-jlg'),
                        description: sprintf(__('Préparez une alternative : expiration %s.', 'visi-bloc-jlg'), formatRelativeHours(endDate, now)),
                        variant: 'schedule',
                        severity: 'warning',
                        action: {
                            id: 'action-review-schedule-end',
                            type: 'step',
                            targetStep: 'schedule',
                            label: __('Réviser la date de fin', 'visi-bloc-jlg'),
                            description: __('Vérifiez si le bloc doit rester actif plus longtemps.', 'visi-bloc-jlg'),
                        },
                    });
                }
            }

            if (startDate && startDate.getTime() > now) {
            const diffMs = startDate.getTime() - now;

                if (diffMs <= RELIABILITY_CRITICAL_THRESHOLD_HOURS * HOUR_IN_MS) {
                    pushScheduleNotice({
                        id: 'schedule-start-critical',
                        label: __('Activation imminente', 'visi-bloc-jlg'),
                        description: sprintf(__('Le bloc deviendra visible %s.', 'visi-bloc-jlg'), formatRelativeHours(startDate, now)),
                        variant: 'schedule',
                        severity: 'warning',
                        action: {
                            id: 'action-confirm-start-date',
                            type: 'step',
                            targetStep: 'schedule',
                            label: __('Confirmer la date de publication', 'visi-bloc-jlg'),
                            description: __('Vérifiez que la date d’activation correspond bien à votre campagne.', 'visi-bloc-jlg'),
                        },
                    });
                } else if (diffMs <= RELIABILITY_WARNING_THRESHOLD_HOURS * HOUR_IN_MS) {
                    pushScheduleNotice({
                        id: 'schedule-start-warning',
                        label: __('Activation programmée', 'visi-bloc-jlg'),
                        description: sprintf(__('Le bloc sera publié %s.', 'visi-bloc-jlg'), formatRelativeHours(startDate, now)),
                        variant: 'schedule',
                        severity: 'info',
                        action: {
                            id: 'action-review-start-window',
                            type: 'step',
                            targetStep: 'schedule',
                            label: __('Vérifier la date de début', 'visi-bloc-jlg'),
                            description: __('Assurez-vous que la fenêtre d’activation est alignée avec vos objectifs.', 'visi-bloc-jlg'),
                        },
                    });
                }
            }

            if (!startDate && !endDate) {
                pushScheduleNotice({
                    id: 'schedule-open',
                    label: __('Programmation sans date', 'visi-bloc-jlg'),
                    description: __('Aucune date n’est définie malgré la programmation activée. Les solutions pro recommandent une fenêtre claire.', 'visi-bloc-jlg'),
                    variant: 'schedule',
                    severity: 'info',
                    action: {
                        id: 'action-define-schedule-window',
                        type: 'step',
                        targetStep: 'schedule',
                        label: __('Définir une fenêtre de diffusion', 'visi-bloc-jlg'),
                        description: __('Ajoutez une date de début ou de fin pour clarifier l’affichage.', 'visi-bloc-jlg'),
                    },
                });
            }

            if (!hasScheduleAlert) {
                pushScheduleNotice({
                id: 'schedule-ready',
                label: __('Programmation opérationnelle', 'visi-bloc-jlg'),
                description:
                    scheduling.scheduleSummary ||
                    __('La fenêtre de publication est cohérente et conforme aux pratiques professionnelles.', 'visi-bloc-jlg'),
                variant: 'schedule',
                severity: 'success',
            });
        }
    }

    const fallbackBehavior = context.fallbackBehavior || 'inherit';
    const fallbackCustomText = typeof context.fallbackCustomText === 'string' ? context.fallbackCustomText.trim() : '';

    if (!context.fallbackEnabled) {
        pushNotice({
            id: 'fallback-disabled',
            label: __('Pas de repli prévu', 'visi-bloc-jlg'),
            description: __('Désactiver le contenu de substitution peut générer une expérience vide. Les extensions pro affichent toujours un repli.', 'visi-bloc-jlg'),
            variant: 'warning',
            severity: 'warning',
            action: {
                id: 'action-enable-fallback',
                type: 'step',
                targetStep: 'fallback',
                label: __('Activer un repli', 'visi-bloc-jlg'),
                description: __('Choisissez un contenu de substitution pour garantir une expérience complète.', 'visi-bloc-jlg'),
            },
        });
    } else if (fallbackBehavior === 'text' && !fallbackCustomText) {
        pushNotice({
            id: 'fallback-text-missing',
            label: __('Texte de repli manquant', 'visi-bloc-jlg'),
            description: __('Ajoutez un message de substitution pour éviter une rupture de parcours.', 'visi-bloc-jlg'),
            variant: 'critical',
            severity: 'critical',
            action: {
                id: 'action-write-fallback-text',
                type: 'step',
                targetStep: 'fallback',
                label: __('Rédiger le texte de repli', 'visi-bloc-jlg'),
                description: __('Complétez le champ de repli pour informer les visiteurs exclus.', 'visi-bloc-jlg'),
            },
        });
    } else if (fallbackBehavior === 'block' && !context.fallbackBlockId) {
        pushNotice({
            id: 'fallback-block-missing',
            label: __('Bloc de repli à sélectionner', 'visi-bloc-jlg'),
            description: __('Choisissez un bloc réutilisable afin de sécuriser le parcours utilisateur.', 'visi-bloc-jlg'),
            variant: 'critical',
            severity: 'critical',
            action: {
                id: 'action-select-fallback-block',
                type: 'step',
                targetStep: 'fallback',
                label: __('Sélectionner un bloc de repli', 'visi-bloc-jlg'),
                description: __('Associez un bloc réutilisable pour couvrir les cas d’exclusion.', 'visi-bloc-jlg'),
            },
        });
    } else if (fallbackBehavior === 'inherit' && !context.hasGlobalFallback) {
        pushNotice({
            id: 'fallback-global-missing',
            label: __('Repli global manquant', 'visi-bloc-jlg'),
            description: __('Définissez un repli global dans les options pour éviter une impasse de contenu.', 'visi-bloc-jlg'),
            variant: 'warning',
            severity: 'warning',
            action: {
                id: 'action-open-global-fallback-settings',
                type: 'step',
                targetStep: 'fallback',
                label: __('Configurer le repli global', 'visi-bloc-jlg'),
                description: __('Ouvrez l’onglet Repli pour choisir ou créer un repli global.', 'visi-bloc-jlg'),
            },
        });
    } else {
        pushNotice({
            id: 'fallback-ready',
            label: __('Repli opérationnel', 'visi-bloc-jlg'),
            description:
                context.fallbackSummary ||
                __('Un contenu alternatif sera affiché en cas d’exclusion, comme dans les extensions professionnelles.', 'visi-bloc-jlg'),
            variant: 'fallback',
            severity: 'success',
        });
    }

    if (context.hasAdvancedRules) {
        if (context.hasAdvancedWarnings) {
            pushNotice({
                id: 'advanced-incomplete',
                label: __('Règles avancées à compléter', 'visi-bloc-jlg'),
                description: __('Certaines règles sont incomplètes (taxonomie sans termes, segment non sélectionné).', 'visi-bloc-jlg'),
                variant: 'warning',
                severity: 'warning',
                action: {
                    id: 'action-review-advanced-rules',
                    type: 'step',
                    targetStep: 'advanced',
                    label: __('Compléter les règles avancées', 'visi-bloc-jlg'),
                    description: __('Ouvrez l’onglet Règles avancées pour finaliser les conditions incomplètes.', 'visi-bloc-jlg'),
                },
            });
        } else {
            pushNotice({
                id: 'advanced-ready',
                label: __('Filtrage avancé prêt', 'visi-bloc-jlg'),
                description:
                    context.advancedRulesSummary ||
                    __('Les conditions avancées sont structurées comme dans les offres professionnelles.', 'visi-bloc-jlg'),
                variant: 'advanced',
                severity: 'success',
            });
        }
    }

    if (context.rolesCount > 0) {
        pushNotice({
            id: 'roles-targeted',
            label: __('Audience ciblée', 'visi-bloc-jlg'),
            description:
                context.rolesSummary ||
                __('Des rôles précis reçoivent ce contenu, ce qui s’aligne sur les bonnes pratiques UX.', 'visi-bloc-jlg'),
            variant: 'success',
            severity: 'success',
        });
    }

    const finalScore = Math.min(100, Math.max(0, computedScore));
    const level =
        highestSeverityWeight >= severityWeights.critical
            ? 'critical'
            : highestSeverityWeight >= severityWeights.warning
            ? 'warning'
            : 'good';

    const headlineMap = {
        good: __('Parcours de visibilité prêt', 'visi-bloc-jlg'),
        warning: __('Contrôles à optimiser', 'visi-bloc-jlg'),
        critical: __('Plan d’affichage à sécuriser', 'visi-bloc-jlg'),
    };
    const summaryMap = {
        good: __('Les réglages respectent les standards UI/UX des solutions professionnelles.', 'visi-bloc-jlg'),
        warning: __('Ajustez les éléments signalés pour atteindre la robustesse des offres professionnelles.', 'visi-bloc-jlg'),
        critical: __('Des anomalies critiques peuvent dégrader l’expérience par rapport aux extensions pro.', 'visi-bloc-jlg'),
    };

    return {
        level,
        score: finalScore,
        headline: headlineMap[level] || headlineMap.good,
        summary: summaryMap[level] || summaryMap.good,
        subline: sprintf(__('Score de fiabilité : %d/100.', 'visi-bloc-jlg'), Math.round(finalScore)),
        notices,
        actions,
    };
};

const getVisibilityAttributeSignature = (attrs) => {
    if (!attrs || typeof attrs !== 'object') {
        return '';
    }

    const isHidden = attrs.isHidden ? '1' : '0';
    const fallbackEnabled = typeof attrs.fallbackEnabled === 'undefined' ? true : Boolean(attrs.fallbackEnabled);
    const fallbackBehavior = typeof attrs.fallbackBehavior === 'string' ? attrs.fallbackBehavior : 'inherit';
    const fallbackBlockId = attrs.fallbackBlockId ? String(attrs.fallbackBlockId) : '';
    const fallbackCustomText = typeof attrs.fallbackCustomText === 'string' ? attrs.fallbackCustomText.trim() : '';
    const deviceVisibility =
        typeof attrs.deviceVisibility === 'string'
            ? attrs.deviceVisibility
            : DEVICE_VISIBILITY_DEFAULT_OPTION.id;
    const isSchedulingEnabled = attrs.isSchedulingEnabled ? '1' : '0';
    const publishStartDate = typeof attrs.publishStartDate === 'string' ? attrs.publishStartDate : '';
    const publishEndDate = typeof attrs.publishEndDate === 'string' ? attrs.publishEndDate : '';
    const publishTimezone = typeof attrs.publishTimezone === 'string' ? attrs.publishTimezone : '';
    const rolesSignature = Array.isArray(attrs.visibilityRoles)
        ? attrs.visibilityRoles
              .map((role) => (typeof role === 'string' ? role : ''))
              .filter(Boolean)
              .sort()
              .join(',')
        : '';

    const normalizedAdvanced = normalizeAdvancedVisibility(attrs.advancedVisibility);
    const advancedRulesSignature = JSON.stringify(
        normalizedAdvanced.rules.map((rule) => {
            if (!rule || typeof rule !== 'object') {
                return null;
            }

            const { id, ...rest } = rule;

            return rest;
        }),
    );
    const advancedGroupsSignature = JSON.stringify(
        normalizedAdvanced.savedGroups.map((group) => {
            if (!group || typeof group !== 'object') {
                return null;
            }

            const { id, ...rest } = group;

            return rest;
        }),
    );

    return [
        isHidden,
        fallbackEnabled ? '1' : '0',
        fallbackBehavior,
        fallbackBlockId,
        fallbackCustomText,
        deviceVisibility,
        isSchedulingEnabled,
        publishStartDate,
        publishEndDate,
        publishTimezone,
        rolesSignature,
        normalizedAdvanced.logic || 'AND',
        advancedRulesSignature,
        advancedGroupsSignature,
    ].join('|');
};

const blockVisibilityState = new Map();
const pendingListViewUpdates = new Map();
const listViewRowCache = new Map();
const registeredSupportedClientIds = new Set();
const blockAttributeHashes = new Map();
const dirtyClientIds = new Set();
let lastClientIdsSignature = '';
let lastRootBlocksReference = null;
let lastKnownClientIds = [];
let listViewRafHandle = null;
let listViewDensityObserver = null;
let observedListViewElement = null;
let compactBadgeModeEnabled = false;

const getSiteIsoDateWithOffset = (days = 0) => {
    const offset = Number.isFinite(days) ? Number(days) : 0;
    const base = new Date();
    base.setDate(base.getDate() + offset);

    return formatDate('Y-m-d\\TH:i:s', base);
};

const pickPreferredValues = (preferred, available) => {
    const availableSet = Array.isArray(available) ? available.filter(Boolean) : [];

    if (!availableSet.length) {
        return [];
    }

    const preferredArray = Array.isArray(preferred) ? preferred : [];
    const selected = preferredArray
        .map((value) => (typeof value === 'string' ? value : ''))
        .filter((value) => value && availableSet.includes(value));

    if (selected.length) {
        return Array.from(new Set(selected));
    }

    return [availableSet[0]];
};

const ensureNumericId = (value) => {
    if (typeof value === 'number') {
        return value;
    }

    if (typeof value === 'string' && value) {
        const parsed = parseInt(value, 10);

        if (!Number.isNaN(parsed)) {
            return parsed;
        }
    }

    return undefined;
};

const buildRestPath = (namespace, base) => {
    const normalizedNamespace = (typeof namespace === 'string' ? namespace : 'wp/v2')
        .replace(/^\/+/, '')
        .replace(/\/+$/, '');
    const normalizedBase = (typeof base === 'string' ? base : '')
        .replace(/^\/+/, '')
        .replace(/\/+$/, '');

    if (!normalizedBase) {
        return `/${normalizedNamespace}`;
    }

    return `/${normalizedNamespace}/${normalizedBase}`;
};

const resolveRecipeRule = (rule, context) => {
    if (!rule || typeof rule !== 'object') {
        return null;
    }

    const baseRule = { ...rule };

    if (baseRule.type === 'taxonomy') {
        const availableTaxonomies = Array.isArray(context.taxonomies)
            ? context.taxonomies
                  .map((item) => (item && typeof item.slug === 'string' ? item.slug : ''))
                  .filter(Boolean)
            : [];

        baseRule.taxonomy = typeof baseRule.taxonomy === 'string' && baseRule.taxonomy
            ? baseRule.taxonomy
            : availableTaxonomies[0] || '';
    }

    if (baseRule.type === 'user_segment') {
        const availableSegments = Array.isArray(context.userSegments)
            ? context.userSegments
                  .map((segment) => (segment && typeof segment.value === 'string' ? segment.value : ''))
                  .filter(Boolean)
            : [];
        const preferred = baseRule.segment ? [baseRule.segment] : [];
        const [selectedSegment] = pickPreferredValues(preferred, availableSegments);
        baseRule.segment = selectedSegment || '';
    }

    if (baseRule.type === 'woocommerce_cart') {
        const sources = Array.isArray(context.woocommerceTaxonomies)
            ? context.woocommerceTaxonomies
                  .map((taxonomy) => (taxonomy && typeof taxonomy.slug === 'string' ? taxonomy.slug : ''))
                  .filter(Boolean)
            : [];
        baseRule.taxonomy = typeof baseRule.taxonomy === 'string' && baseRule.taxonomy
            ? baseRule.taxonomy
            : sources[0] || '';
    }

    if (!baseRule.id) {
        baseRule.id = createRuleId();
    }

    return normalizeRule(baseRule);
};

const buildRecipeAttributes = (recipe, context = {}) => {
    if (!recipe || typeof recipe !== 'object') {
        return null;
    }

    const { attributes = {}, id } = recipe;
    const updates = {};

    if (typeof id === 'string') {
        updates.scenarioPreset = id;
    }

    if (typeof attributes.deviceVisibility === 'string') {
        updates.deviceVisibility = attributes.deviceVisibility;
    }

    if (typeof attributes.isSchedulingEnabled === 'boolean') {
        updates.isSchedulingEnabled = attributes.isSchedulingEnabled;

        if (attributes.isSchedulingEnabled) {
            updates.publishStartDate = getCurrentSiteIsoDate();
            const duration = Number.isFinite(attributes.scheduleWindowDays)
                ? Number(attributes.scheduleWindowDays)
                : null;
            updates.publishEndDate = Number.isFinite(duration)
                ? getSiteIsoDateWithOffset(duration)
                : '';
        } else {
            updates.publishStartDate = '';
            updates.publishEndDate = '';
        }
    }

    if (attributes.roles) {
        const availableRoles = Array.isArray(context.availableRoles)
            ? context.availableRoles
            : [];
        updates.visibilityRoles = pickPreferredValues(attributes.roles, availableRoles);
    }

    if (attributes.fallback) {
        updates.fallbackEnabled = true;
        const behavior = attributes.fallback.behavior;

        if (behavior === 'text') {
            updates.fallbackBehavior = 'text';
            updates.fallbackCustomText = attributes.fallback.message || '';
        } else if (behavior === 'block') {
            updates.fallbackBehavior = 'block';
            const blocks = Array.isArray(context.fallbackBlocks) ? context.fallbackBlocks : [];
            const preferredBlockId = ensureNumericId(attributes.fallback.blockId);
            const fallbackBlock = preferredBlockId
                ? preferredBlockId
                : (() => {
                      const first = blocks.find((block) => typeof block.value !== 'undefined');
                      if (!first) {
                          return undefined;
                      }

                      return ensureNumericId(first.value);
                  })();

            if (typeof fallbackBlock === 'number') {
                updates.fallbackBlockId = fallbackBlock;
            }
        } else {
            updates.fallbackBehavior = 'inherit';
        }
    }

    if (Array.isArray(attributes.advancedRules) && attributes.advancedRules.length > 0) {
        const rules = attributes.advancedRules
            .map((rule) => resolveRecipeRule(rule, context))
            .filter(Boolean);

        if (rules.length > 0) {
            updates.advancedVisibility = normalizeAdvancedVisibility({
                logic: attributes.advancedLogic === 'OR' ? 'OR' : 'AND',
                rules,
            });
        }
    }

    return updates;
};

const buildScenarioPresets = (recipes, context) => {
    if (!Array.isArray(recipes)) {
        return [];
    }

    return recipes
        .map((recipe) => {
            if (!recipe || typeof recipe !== 'object') {
                return null;
            }

            const attributes = buildRecipeAttributes(recipe, context);

            if (!attributes) {
                return null;
            }

            return {
                id: recipe.id,
                label: recipe.title || recipe.id,
                description: recipe.description || '',
                severity: recipe.severity || 'medium',
                attributes,
            };
        })
        .filter(Boolean);
};

const TaxonomyRuleEditor = ({
    rule,
    taxonomies,
    onUpdateRule,
    commonHeader,
}) => {
    const taxonomyItems = useMemo(() => Array.isArray(taxonomies) ? taxonomies : [], [taxonomies]);
    const currentTaxonomy = useMemo(
        () => taxonomyItems.find((item) => item && item.slug === rule.taxonomy) || null,
        [taxonomyItems, rule.taxonomy],
    );
    const initialTerms = useMemo(() => {
        if (!currentTaxonomy || !Array.isArray(currentTaxonomy.terms)) {
            return [];
        }

        return currentTaxonomy.terms
            .map((term) =>
                term && typeof term === 'object'
                    ? {
                          value: typeof term.value === 'string' ? term.value : String(term.value || ''),
                          label: typeof term.label === 'string' ? term.label : String(term.value || ''),
                      }
                    : null,
            )
            .filter((term) => term && term.value);
    }, [currentTaxonomy]);

    const [searchTerm, setSearchTerm] = useState('');
    const [termOptions, setTermOptions] = useState(initialTerms);
    const [isSearching, setSearching] = useState(false);
    const [searchError, setSearchError] = useState('');
    const activeRequestRef = useRef(null);
    const termLabelMapRef = useRef(new Map());

    useEffect(() => {
        setTermOptions(initialTerms);
        setSearchTerm('');
        setSearchError('');
    }, [initialTerms, rule.taxonomy]);

    useEffect(() => {
        const map = termLabelMapRef.current;
        initialTerms.forEach((term) => {
            map.set(term.value, term.label);
        });
    }, [initialTerms]);

    useEffect(() => {
        const map = termLabelMapRef.current;
        termOptions.forEach((term) => {
            map.set(term.value, term.label);
        });
    }, [termOptions]);

    useEffect(() => {
        if (!searchTerm) {
            if (activeRequestRef.current) {
                activeRequestRef.current.abort();
                activeRequestRef.current = null;
            }

            setSearching(false);
            setSearchError('');
            setTermOptions(initialTerms);

            return;
        }

        const namespace = currentTaxonomy ? currentTaxonomy.rest_namespace : 'wp/v2';
        const base = currentTaxonomy ? currentTaxonomy.rest_base : rule.taxonomy;
        const path = buildRestPath(namespace, base);
        const controller = new AbortController();
        activeRequestRef.current = controller;
        setSearching(true);
        setSearchError('');

        apiFetch({
            path: `${path}?per_page=20&search=${encodeURIComponent(searchTerm)}`,
            signal: controller.signal,
        })
            .then((results) => {
                if (controller.signal.aborted) {
                    return;
                }

                const nextOptions = Array.isArray(results)
                    ? results
                          .map((item) => {
                              if (!item || typeof item !== 'object') {
                                  return null;
                              }

                              const value = typeof item.slug === 'string' && item.slug
                                  ? item.slug
                                  : typeof item.id !== 'undefined'
                                      ? String(item.id)
                                      : '';

                              const label = typeof item.name === 'string' && item.name
                                  ? item.name
                                  : value;

                              if (!value) {
                                  return null;
                              }

                              return { value, label };
                          })
                          .filter(Boolean)
                    : [];

                setTermOptions(nextOptions.length ? nextOptions : initialTerms);
            })
            .catch((error) => {
                if (controller.signal.aborted) {
                    return;
                }

                if (error && error.name === 'AbortError') {
                    return;
                }

                setSearchError(__('Impossible de charger les termes. Réessayez plus tard.', 'visi-bloc-jlg'));
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setSearching(false);
                }
            });

        return () => {
            controller.abort();
        };
    }, [searchTerm, currentTaxonomy, initialTerms, rule.taxonomy]);

    const taxonomyOptions = useMemo(
        () =>
            taxonomyItems.map((item) => ({
                value: item.slug,
                label: item.label,
            })),
        [taxonomyItems],
    );

    const getTermLabel = useCallback((value) => {
        const map = termLabelMapRef.current;

        if (map.has(value)) {
            return map.get(value);
        }

        return value;
    }, []);

    const onSelectTerm = useCallback(
        (value) => {
            if (!value) {
                return;
            }

            const stringValue = String(value);

            if (rule.terms.includes(stringValue)) {
                return;
            }

            onUpdateRule({ terms: [...rule.terms, stringValue] });
        },
        [onUpdateRule, rule.terms],
    );

    const onRemoveTerm = useCallback(
        (value) => {
            onUpdateRule({ terms: rule.terms.filter((term) => term !== value) });
        },
        [onUpdateRule, rule.terms],
    );

    const onSaveGroup = useCallback(
        (name) => {
            const sanitizedName = typeof name === 'string' ? name.trim() : '';

            if (!rule.terms.length) {
                return;
            }

            const nextGroup = {
                id: `group-${createRuleId()}`,
                label: sanitizedName || sprintf(__('Groupe %d', 'visi-bloc-jlg'), (rule.savedGroups || []).length + 1),
                terms: [...rule.terms],
            };

            const groups = Array.isArray(rule.savedGroups) ? rule.savedGroups : [];

            onUpdateRule({ savedGroups: [...groups, nextGroup] });
        },
        [onUpdateRule, rule.savedGroups, rule.terms],
    );

    const onApplyGroup = useCallback(
        (group) => {
            if (!group || !Array.isArray(group.terms)) {
                return;
            }

            onUpdateRule({ terms: group.terms.filter(Boolean) });
        },
        [onUpdateRule],
    );

    const onDeleteGroup = useCallback(
        (groupId) => {
            const groups = Array.isArray(rule.savedGroups) ? rule.savedGroups : [];
            onUpdateRule({ savedGroups: groups.filter((group) => group && group.id !== groupId) });
        },
        [onUpdateRule, rule.savedGroups],
    );

    const [isSavingGroup, setSavingGroup] = useState(false);
    const [groupName, setGroupName] = useState('');

    useEffect(() => {
        if (!isSavingGroup) {
            setGroupName('');
        }
    }, [isSavingGroup]);

    const selectedCountLabel = useMemo(() => {
        const count = rule.terms.length;

        if (count === 0) {
            return __('Aucun terme sélectionné.', 'visi-bloc-jlg');
        }

        return _n('%d terme sélectionné.', '%d termes sélectionnés.', count, 'visi-bloc-jlg');
    }, [rule.terms.length]);

    return (
        <div className="visibloc-advanced-rule">
            {commonHeader}
            <SelectControl
                label={__('Taxonomie', 'visi-bloc-jlg')}
                value={rule.taxonomy}
                options={taxonomyOptions}
                onChange={(newTaxonomy) =>
                    onUpdateRule({ taxonomy: newTaxonomy, terms: [], savedGroups: [] })
                }
            />
            <SelectControl
                label={__('Condition', 'visi-bloc-jlg')}
                value={rule.operator}
                options={[
                    { value: 'in', label: __('Inclut au moins un terme', 'visi-bloc-jlg') },
                    { value: 'not_in', label: __('Exclut tous les termes', 'visi-bloc-jlg') },
                ]}
                onChange={(newOperator) => onUpdateRule({ operator: newOperator })}
            />
            <ComboboxControl
                __nextHasNoMarginBottom
                label={__('Ajouter un terme', 'visi-bloc-jlg')}
                value=""
                options={termOptions}
                onChange={(optionValue) => {
                    onSelectTerm(optionValue);
                }}
                onFilterValueChange={(value) => setSearchTerm(value)}
                allowReset={false}
                placeholder={__('Rechercher…', 'visi-bloc-jlg')}
            />
            {isSearching ? (
                <div className="visibloc-term-search-status">
                    <Spinner />
                    <span>{__('Recherche des termes…', 'visi-bloc-jlg')}</span>
                </div>
            ) : null}
            {searchError ? (
                <Notice status="error" isDismissible={false}>
                    {searchError}
                </Notice>
            ) : null}
            <div className="visibloc-term-selection">
                <p className="visibloc-term-selection__count">
                    {sprintf(selectedCountLabel, rule.terms.length)}
                </p>
                <div className="visibloc-term-chips" role="list">
                    {rule.terms.map((term) => (
                        <span key={term} role="listitem" className="visibloc-term-chip">
                            <span className="visibloc-term-chip__label">{getTermLabel(term)}</span>
                            <Button
                                onClick={() => onRemoveTerm(term)}
                                icon="no-alt"
                                label={__('Retirer ce terme', 'visi-bloc-jlg')}
                                variant="tertiary"
                                size="small"
                            />
                        </span>
                    ))}
                    {rule.terms.length === 0 && (
                        <span className="visibloc-term-chip visibloc-term-chip--placeholder">
                            {__('Aucun terme encore ajouté.', 'visi-bloc-jlg')}
                        </span>
                    )}
                </div>
            </div>
            <div className="visibloc-term-groups">
                {rule.terms.length > 0 ? (
                    <div className="visibloc-term-groups__actions">
                        {isSavingGroup ? (
                            <Flex align="center" gap={8} justify="flex-start">
                                <FlexBlock>
                                    <TextControl
                                        label={__('Nom du groupe', 'visi-bloc-jlg')}
                                        value={groupName}
                                        onChange={setGroupName}
                                        placeholder={__('Audience prioritaire', 'visi-bloc-jlg')}
                                    />
                                </FlexBlock>
                                <FlexItem>
                                    <Button
                                        variant="primary"
                                        onClick={() => {
                                            onSaveGroup(groupName);
                                            setSavingGroup(false);
                                        }}
                                    >
                                        {__('Enregistrer', 'visi-bloc-jlg')}
                                    </Button>
                                </FlexItem>
                                <FlexItem>
                                    <Button variant="tertiary" onClick={() => setSavingGroup(false)}>
                                        {__('Annuler', 'visi-bloc-jlg')}
                                    </Button>
                                </FlexItem>
                            </Flex>
                        ) : (
                            <Button variant="tertiary" onClick={() => setSavingGroup(true)}>
                                {__('Enregistrer cette sélection', 'visi-bloc-jlg')}
                            </Button>
                        )}
                    </div>
                ) : null}
                {Array.isArray(rule.savedGroups) && rule.savedGroups.length > 0 ? (
                    <div className="visibloc-term-groups__list">
                        <p className="visibloc-term-groups__title">
                            {__('Groupes enregistrés', 'visi-bloc-jlg')}
                        </p>
                        {rule.savedGroups.map((group) => (
                            <div key={group.id} className="visibloc-term-group">
                                <Button
                                    variant="secondary"
                                    onClick={() => onApplyGroup(group)}
                                    className="visibloc-term-group__apply"
                                >
                                    <span className="visibloc-term-group__label">{group.label}</span>
                                    <span className="visibloc-term-group__count">{group.terms.length}</span>
                                </Button>
                                <Button
                                    icon="trash"
                                    label={__('Supprimer ce groupe', 'visi-bloc-jlg')}
                                    onClick={() => onDeleteGroup(group.id)}
                                    variant="tertiary"
                                />
                            </div>
                        ))}
                    </div>
                ) : null}
            </div>
        </div>
    );
};

function addVisibilityAttributesToGroup(settings, name) {
    if (!isSupportedBlockName(name)) {
        return settings;
    }

    settings.attributes = {
        ...settings.attributes,
        isHidden: {
            type: 'boolean',
            default: false,
        },
        deviceVisibility: {
            type: 'string',
            default: 'all',
        },
        isSchedulingEnabled: {
            type: 'boolean',
            default: false,
        },
        publishStartDate: {
            type: 'string',
        },
        publishEndDate: {
            type: 'string',
        },
        publishTimezone: {
            type: 'string',
            default: SITE_TIMEZONE_VALUE,
        },
        visibilityRoles: {
            type: 'array',
            default: [],
        },
        advancedVisibility: {
            type: 'object',
            default: DEFAULT_ADVANCED_VISIBILITY,
        },
        fallbackEnabled: {
            type: 'boolean',
            default: true,
        },
        fallbackBehavior: {
            type: 'string',
            default: 'inherit',
        },
        fallbackCustomText: {
            type: 'string',
            default: '',
        },
        fallbackBlockId: {
            type: 'number',
        },
        scenarioPreset: {
            type: 'string',
            default: '',
        },
    };

    return settings;
}

function getBlockVisibilityRules(attributes) {
    if (!attributes) {
        return [];
    }

    if (attributes.isHidden) {
        return [__('Bloc masqué manuellement.', 'visi-bloc-jlg')];
    }

    const details = getVisibilitySummariesForAttributes(attributes);
    return details.conditionalDescription.split('\n').filter(Boolean);
}

function BlockVisibilitySummary({ clientId, attributes, onEditHiddenRule }) {
    const ancestors = useSelect((selectStore) => {
        const editor = selectStore('core/block-editor');
        return editor.getBlockParents(clientId)
            .map((id) => editor.getBlock(id))
            .filter((block) => block && isSupportedBlockName(block.name));
    }, [clientId]);
    const { selectBlock } = useDispatch('core/block-editor');

    const ownRules = getBlockVisibilityRules(attributes);
    const parentRules = ancestors
        .map((block) => ({ block, rules: getBlockVisibilityRules(block.attributes) }))
        .filter(({ rules }) => rules.length > 0);

    if (!attributes && !parentRules.length) {
        return null;
    }

    const renderRules = (rules) => (
        <ul className="visibloc-visibility-summary__rules">
            {rules.map((label) => <li key={label}>{label}</li>)}
        </ul>
    );

    return (
        <PanelBody title={__('Qui verra ce bloc ?', 'visi-bloc-jlg')} initialOpen={true}>
            {ownRules.length > 0 && (
                <div>
                    {renderRules(ownRules)}
                    {attributes.isHidden && (
                        <Button variant="secondary" onClick={onEditHiddenRule}>
                            {__('Modifier cette règle', 'visi-bloc-jlg')}
                        </Button>
                    )}
                </div>
            )}
            {parentRules.map(({ block, rules }) => {
                const title = block.attributes.metadata?.name
                    || select('core/blocks').getBlockType(block.name)?.title
                    || block.name;
                return (
                    <div className="visibloc-visibility-summary__parent" key={block.clientId}>
                        <strong>{sprintf(__('Bloc parent « %s »', 'visi-bloc-jlg'), title)}</strong>
                        {renderRules(rules)}
                        <Button variant="secondary" onClick={() => selectBlock(block.clientId)}>
                            {sprintf(__('Sélectionner le parent « %s »', 'visi-bloc-jlg'), title)}
                        </Button>
                    </div>
                );
            })}
            {!ownRules.length && !parentRules.length && (
                <p>{__('Aucune restriction de visibilité Visibloc pour ce bloc.', 'visi-bloc-jlg')}</p>
            )}
        </PanelBody>
    );
}

const withVisibilityControls = createHigherOrderComponent((BlockEdit) => {
    return (props) => {
        if (!isSupportedBlockName(props.name)) {
            return (
                <Fragment>
                    <BlockEdit {...props} />
                    {props.isSelected && (
                        <InspectorControls>
                            <BlockVisibilitySummary clientId={props.clientId} />
                        </InspectorControls>
                    )}
                </Fragment>
            );
        }

        const { attributes, setAttributes, isSelected, clientId } = props;
        const {
            isHidden,
            deviceVisibility,
            isSchedulingEnabled,
            publishStartDate,
            publishEndDate,
            publishTimezone = SITE_TIMEZONE_VALUE,
            visibilityRoles,
            advancedVisibility: rawAdvancedVisibility,
            fallbackEnabled = true,
            fallbackBehavior = 'inherit',
            fallbackCustomText = '',
            fallbackBlockId,
            scenarioPreset = '',
        } = attributes;

        const advancedVisibility = normalizeAdvancedVisibility(rawAdvancedVisibility);
        const hasDeviceRestrictions =
            typeof deviceVisibility === 'string' && deviceVisibility !== DEVICE_VISIBILITY_DEFAULT_OPTION.id;
        const fallbackSettings = useMemo(
            () => getVisiBlocObject('fallbackSettings') || {},
            [],
        );
        const fallbackBlockBootstrapOptions = useMemo(
            () =>
                getVisiBlocArray('fallbackBlocks')
                    .map((item) => normalizeFallbackBlockOption(item))
                    .filter(Boolean),
            [],
        );
        const fallbackBlocksEndpoint = useMemo(
            () => normalizeRestPath(getVisiBlocString('fallbackBlocksEndpoint')),
            [],
        );
        const fallbackBlockLabelsRef = useRef(new Map());
        const [fallbackBlockLabelsVersion, setFallbackBlockLabelsVersion] = useState(0);
        const registerFallbackOptions = useCallback((optionsToRegister) => {
            if (!Array.isArray(optionsToRegister) || !optionsToRegister.length) {
                return;
            }

            const labelsMap = fallbackBlockLabelsRef.current;
            let hasChanges = false;

            optionsToRegister.forEach((option) => {
                if (!option || typeof option !== 'object') {
                    return;
                }

                const key = typeof option.value === 'string' ? option.value : String(option.value || '');

                if (!key) {
                    return;
                }

                const label = typeof option.label === 'string' ? option.label : '';

                if (!labelsMap.has(key) || labelsMap.get(key) !== label) {
                    labelsMap.set(key, label);
                    hasChanges = true;
                }
            });

            if (hasChanges) {
                setFallbackBlockLabelsVersion((current) => current + 1);
            }
        }, []);
        useEffect(() => {
            if (fallbackBlockBootstrapOptions.length) {
                registerFallbackOptions(fallbackBlockBootstrapOptions);
            }
        }, [fallbackBlockBootstrapOptions, registerFallbackOptions]);
        const rolesMap = useMemo(() => getVisiBlocObject('roles') || {}, []);
        const availableRoleKeys = useMemo(() => Object.keys(rolesMap), [rolesMap]);
        const guidedRecipes = useMemo(() => getVisiBlocArray('guidedRecipes'), []);
        const userSegments = useMemo(() => getVisiBlocArray('userSegments'), []);
        const woocommerceTaxonomies = useMemo(
            () => getVisiBlocArray('woocommerceTaxonomies'),
            [],
        );
        const editorTaxonomies = useMemo(() => getVisiBlocArray('taxonomies'), []);
        const geolocationCountries = useMemo(
            () => getVisiBlocArray('geolocationCountries'),
            [],
        );
        const scenarioContext = useMemo(
            () => ({
                availableRoles: availableRoleKeys,
                fallbackBlocks: fallbackBlockBootstrapOptions,
                fallbackSettings,
                userSegments,
                woocommerceTaxonomies,
                taxonomies: editorTaxonomies,
                geolocationCountries,
            }),
            [
                availableRoleKeys,
                fallbackBlockBootstrapOptions,
                fallbackSettings,
                userSegments,
                woocommerceTaxonomies,
                editorTaxonomies,
                geolocationCountries,
            ],
        );
        const scenarioPresets = useMemo(
            () => buildScenarioPresets(guidedRecipes, scenarioContext),
            [guidedRecipes, scenarioContext],
        );
        const editorPreferences = useMemo(
            () => getVisiBlocObject('editorPreferences') || {},
            [],
        );
        const editorPreferencesEndpoint = useMemo(
            () => normalizeRestPath(getVisiBlocString('editorPreferencesEndpoint')),
            [],
        );
        const initialEditorMode = useMemo(
            () => sanitizeEditorMode(editorPreferences ? editorPreferences.mode : undefined),
            [editorPreferences],
        );
        const initialHighVisibility = useMemo(
            () =>
                sanitizeHighVisibilityPreference(
                    editorPreferences ? editorPreferences.highVisibility : false,
                ),
            [editorPreferences],
        );
        const [editorMode, setEditorMode] = useState(initialEditorMode);
        const [isHighVisibilityEnabled, setHighVisibilityEnabled] = useState(
            initialHighVisibility,
        );
        const [isSavingPreferences, setSavingPreferences] = useState(false);
        const [editorPreferencesError, setEditorPreferencesError] = useState('');
        const [editorPreferencesSuccess, setEditorPreferencesSuccess] = useState('');
        const editorModeStatusRegionId = useInstanceId(
            withVisibilityControls,
            'visibloc-editor-mode-status',
        );
        const editorModeControlId = useInstanceId(
            withVisibilityControls,
            'visibloc-editor-mode',
        );
        const [isFallbackPreviewVisible, setFallbackPreviewVisible] = useState(false);
        const [activeInspectorStep, setActiveInspectorStep] = useState('device');
        const [ruleEditRequest, setRuleEditRequest] = useState(0);
        const [isVisibilityPanelOpen, setVisibilityPanelOpen] = useState(true);
        const hiddenRuleControl = useRef(null);

        useEffect(() => {
            if (ruleEditRequest > 0) {
                hiddenRuleControl.current?.querySelector('input, button')?.focus();
            }
        }, [ruleEditRequest]);
        const [isRecipeModalOpen, setRecipeModalOpen] = useState(false);
        const [reliabilityAnnouncement, setReliabilityAnnouncement] = useState('');
        const reliabilityAnnouncementRef = useRef({ level: '', score: 0 });
        const scenarioSeverityLabels = useMemo(
            () => ({
                critical: __('Critique', 'visi-bloc-jlg'),
                high: __('Prioritaire', 'visi-bloc-jlg'),
                medium: __('Standard', 'visi-bloc-jlg'),
                low: __('Suggestion', 'visi-bloc-jlg'),
            }),
            [],
        );
        const reliabilityLevelLabels = useMemo(
            () => ({
                good: __('niveau optimal', 'visi-bloc-jlg'),
                warning: __('niveau à surveiller', 'visi-bloc-jlg'),
                critical: __('niveau critique', 'visi-bloc-jlg'),
            }),
            [],
        );
        const isSimpleMode = editorMode !== EDITOR_MODE_EXPERT;
        const editorModeDescription = isSimpleMode
            ? __('Le mode Simple affiche les étapes essentielles : appareils, calendrier, rôles et repli.', 'visi-bloc-jlg')
            : __('Le mode Expert ajoute les règles avancées et les diagnostics détaillés.', 'visi-bloc-jlg');
        const highVisibilityDescription = __(
            'Renforce le contraste, réduit les animations et agrandit les contrôles clés de Visibloc.',
            'visi-bloc-jlg',
        );
        const persistEditorPreferences = useCallback(
            (modeValue, highVisibilityValue, { onError } = {}) => {
                if (!editorPreferencesEndpoint) {
                    return;
                }

                const payload = {
                    mode: sanitizeEditorMode(modeValue),
                    highVisibility: sanitizeHighVisibilityPreference(highVisibilityValue),
                };

                setSavingPreferences(true);

                apiFetch({
                    path: editorPreferencesEndpoint,
                    method: 'POST',
                    data: payload,
                })
                    .then(() => {
                        setEditorPreferencesSuccess(__('Préférence enregistrée.', 'visi-bloc-jlg'));
                    })
                    .catch(() => {
                        if (typeof onError === 'function') {
                            onError();
                        }

                        setEditorPreferencesError(
                            __('Impossible d’enregistrer la préférence. Réessayez.', 'visi-bloc-jlg'),
                        );
                    })
                    .finally(() => {
                        setSavingPreferences(false);
                    });
            },
            [editorPreferencesEndpoint],
        );
        const handleEditorModeChange = useCallback(
            (nextMode) => {
                const sanitized = sanitizeEditorMode(nextMode);

                if (sanitized === editorMode) {
                    return;
                }

                const previousMode = editorMode;

                setEditorMode(sanitized);
                setEditorPreferencesError('');
                setEditorPreferencesSuccess('');

                if (!editorPreferencesEndpoint) {
                    return;
                }

                persistEditorPreferences(sanitized, isHighVisibilityEnabled, {
                    onError: () => setEditorMode(previousMode),
                });
            },
            [
                editorMode,
                editorPreferencesEndpoint,
                isHighVisibilityEnabled,
                persistEditorPreferences,
            ],
        );
        const handleHighVisibilityChange = useCallback(
            (nextValue) => {
                const normalized = sanitizeHighVisibilityPreference(nextValue);

                if (normalized === isHighVisibilityEnabled) {
                    return;
                }

                const previousValue = isHighVisibilityEnabled;

                setHighVisibilityEnabled(normalized);
                setEditorPreferencesError('');
                setEditorPreferencesSuccess('');

                if (!editorPreferencesEndpoint) {
                    return;
                }

                persistEditorPreferences(editorMode, normalized, {
                    onError: () => setHighVisibilityEnabled(previousValue),
                });
            },
            [
                editorMode,
                editorPreferencesEndpoint,
                isHighVisibilityEnabled,
                persistEditorPreferences,
            ],
        );
        useEffect(() => {
            if (!editorPreferencesSuccess) {
                return undefined;
            }

            const timeout = setTimeout(() => setEditorPreferencesSuccess(''), 4000);

            return () => clearTimeout(timeout);
        }, [editorPreferencesSuccess]);
        useEffect(() => {
            if (typeof window !== 'undefined' && window.localStorage) {
                try {
                    window.localStorage.setItem(
                        'visiblocHighVisibility',
                        isHighVisibilityEnabled ? '1' : '0',
                    );
                } catch (error) {
                    // Fail silently if localStorage is unavailable.
                }
            }

            const applyHighVisibilityClass = () => {
                toggleEditorBodyClass(
                    'visibloc-high-visibility',
                    Boolean(isHighVisibilityEnabled),
                );
            };

            applyHighVisibilityClass();
            const unsubscribeCanvas = subscribeEditorCanvasDocuments(applyHighVisibilityClass);

            return () => {
                if (typeof unsubscribeCanvas === 'function') {
                    unsubscribeCanvas();
                }

                removeEditorBodyClass('visibloc-high-visibility');
            };
        }, [isHighVisibilityEnabled]);
        const fallbackBlockLabel = useMemo(() => {
            if (!fallbackBlockId) {
                return '';
            }

            const key = String(fallbackBlockId);
            const storedLabel = fallbackBlockLabelsRef.current.get(key);

            if (storedLabel && storedLabel.trim()) {
                return storedLabel.trim();
            }

            return `#${fallbackBlockId}`;
        }, [fallbackBlockId, fallbackBlockLabelsVersion]);
        const normalizeSeverity = useCallback((value) => {
            const allowed = ['critical', 'high', 'medium', 'low'];

            if (allowed.includes(value)) {
                return value;
            }

            return 'medium';
        }, []);
        const handleApplyScenario = useCallback(
            (preset) => {
                if (!preset || !preset.attributes) {
                    return;
                }

                setAttributes(preset.attributes);

                if (preset.attributes.isSchedulingEnabled) {
                    setActiveInspectorStep('schedule');
                } else if (
                    preset.attributes.fallbackEnabled &&
                    preset.attributes.fallbackBehavior &&
                    preset.attributes.fallbackBehavior !== 'inherit'
                ) {
                    setActiveInspectorStep('fallback');
                } else if (
                    preset.attributes.advancedVisibility &&
                    Array.isArray(preset.attributes.advancedVisibility.rules) &&
                    preset.attributes.advancedVisibility.rules.length > 0
                ) {
                    setActiveInspectorStep('advanced');
                } else if (
                    Array.isArray(preset.attributes.visibilityRoles) &&
                    preset.attributes.visibilityRoles.length > 0
                ) {
                    setActiveInspectorStep('roles');
                } else {
                    setActiveInspectorStep('device');
                }
            },
            [setAttributes, setActiveInspectorStep],
        );
        const handleApplyRecipe = useCallback(
            (recipe) => {
                const attributesPatch = buildRecipeAttributes(recipe, scenarioContext);

                if (!attributesPatch) {
                    return;
                }

                setAttributes(attributesPatch);

                if (attributesPatch.isSchedulingEnabled) {
                    setActiveInspectorStep('schedule');
                } else if (
                    attributesPatch.advancedVisibility &&
                    Array.isArray(attributesPatch.advancedVisibility.rules) &&
                    attributesPatch.advancedVisibility.rules.length > 0
                ) {
                    setActiveInspectorStep('advanced');
                } else if (
                    Array.isArray(attributesPatch.visibilityRoles) &&
                    attributesPatch.visibilityRoles.length > 0
                ) {
                    setActiveInspectorStep('roles');
                } else if (
                    attributesPatch.fallbackEnabled &&
                    attributesPatch.fallbackBehavior &&
                    attributesPatch.fallbackBehavior !== 'inherit'
                ) {
                    setActiveInspectorStep('fallback');
                } else {
                    setActiveInspectorStep('device');
                }

                setRecipeModalOpen(false);
            },
            [scenarioContext, setAttributes, setActiveInspectorStep],
        );
        const hasFallback = getBlockHasFallback(attributes);
        const hasGlobalFallback = Boolean(fallbackSettings && fallbackSettings.hasContent);
        const globalFallbackSummary = fallbackSettings && typeof fallbackSettings.summary === 'string'
            ? fallbackSettings.summary
            : '';
        const localizedFallbackPreview =
            fallbackSettings && typeof fallbackSettings.previewHtml === 'string'
                ? fallbackSettings.previewHtml
                : '';
        const fallbackBehaviorOptions = [
            { value: 'inherit', label: __('Utiliser le repli global', 'visi-bloc-jlg') },
            { value: 'text', label: __('Texte personnalisé', 'visi-bloc-jlg') },
            { value: 'block', label: __('Bloc réutilisable', 'visi-bloc-jlg') },
        ];

        const globalFallbackPreviewHtml = useMemo(
            () => sanitizeFallbackPreviewHtml(localizedFallbackPreview),
            [localizedFallbackPreview],
        );

        const customFallbackPreviewHtml = useMemo(
            () => (fallbackBehavior === 'text' ? getTextFallbackPreviewHtml(fallbackCustomText) : ''),
            [fallbackBehavior, fallbackCustomText],
        );
        const visibilitySignature = useMemo(
            () => getVisibilityAttributeSignature(attributes),
            [attributes],
        );

        useEffect(() => {
            markClientIdAsDirty(clientId);
        }, [clientId, visibilitySignature]);

        const { blockPreviewHtml, isBlockPreviewResolving } = useSelect(
            (selectFn) => {
                if (fallbackBehavior !== 'block' || !fallbackBlockId) {
                    return {
                        blockPreviewHtml: '',
                        isBlockPreviewResolving: false,
                    };
                }

                const coreStore = selectFn('core');
                const dataStore = selectFn('core/data');
                const record = coreStore
                    ? coreStore.getEntityRecord('postType', 'wp_block', fallbackBlockId)
                    : undefined;
                const isResolving = dataStore
                    ? dataStore.isResolving('core', 'getEntityRecord', [
                          'postType',
                          'wp_block',
                          fallbackBlockId,
                      ])
                    : false;

                const html =
                    record && record.content && typeof record.content.rendered === 'string'
                        ? record.content.rendered
                        : '';

                return {
                    blockPreviewHtml: html,
                    isBlockPreviewResolving: isResolving || typeof record === 'undefined',
                };
            },
            [fallbackBehavior, fallbackBlockId],
        );

        const blockFallbackPreviewHtml = useMemo(
            () => (fallbackBehavior === 'block' ? sanitizeFallbackPreviewHtml(blockPreviewHtml) : ''),
            [fallbackBehavior, blockPreviewHtml],
        );

        const fallbackPreviewDetails = useMemo(() => {
            if (!fallbackEnabled) {
                return {
                    status: 'info',
                    message: __('Le repli est désactivé pour ce bloc.', 'visi-bloc-jlg'),
                    html: '',
                };
            }

            if (fallbackBehavior === 'text') {
                const trimmedText = typeof fallbackCustomText === 'string' ? fallbackCustomText.trim() : '';

                if (!trimmedText) {
                    return {
                        status: 'warning',
                        message: __('Aucun texte de repli défini.', 'visi-bloc-jlg'),
                        html: '',
                    };
                }

                if (!customFallbackPreviewHtml) {
                    return {
                        status: 'warning',
                        message: __('Prévisualisation indisponible pour ce texte.', 'visi-bloc-jlg'),
                        html: '',
                    };
                }

                return {
                    status: 'ready',
                    message: '',
                    html: customFallbackPreviewHtml,
                };
            }

            if (fallbackBehavior === 'block') {
                if (!fallbackBlockId) {
                    return {
                        status: 'warning',
                        message: __('Aucun bloc réutilisable sélectionné.', 'visi-bloc-jlg'),
                        html: '',
                    };
                }

                if (isBlockPreviewResolving) {
                    return {
                        status: 'info',
                        message: __('Chargement de l’aperçu du bloc de repli…', 'visi-bloc-jlg'),
                        html: '',
                    };
                }

                if (!blockFallbackPreviewHtml) {
                    return {
                        status: 'warning',
                        message: __('Impossible d’afficher l’aperçu du bloc sélectionné.', 'visi-bloc-jlg'),
                        html: '',
                    };
                }

                return {
                    status: 'ready',
                    message: '',
                    html: blockFallbackPreviewHtml,
                };
            }

            if (!hasGlobalFallback) {
                return {
                    status: 'warning',
                    message: __('Aucun repli global n’est configuré.', 'visi-bloc-jlg'),
                    html: '',
                };
            }

            if (!globalFallbackPreviewHtml) {
                return {
                    status: 'warning',
                    message: __('Aucun aperçu disponible pour le repli global.', 'visi-bloc-jlg'),
                    html: '',
                };
            }

            return {
                status: 'ready',
                message: '',
                html: globalFallbackPreviewHtml,
            };
        }, [
            fallbackEnabled,
            fallbackBehavior,
            fallbackCustomText,
            customFallbackPreviewHtml,
            fallbackBlockId,
            isBlockPreviewResolving,
            blockFallbackPreviewHtml,
            hasGlobalFallback,
            globalFallbackPreviewHtml,
        ]);

        const fallbackPreviewHtmlContent = fallbackPreviewDetails.html;
        const fallbackPreviewNoticeStatus = fallbackPreviewDetails.status;
        const fallbackPreviewNoticeMessage = fallbackPreviewDetails.message;
        const fallbackPreviewRegionRef = useRef(null);
        const fallbackPreviewRegionId = useInstanceId(
            withVisibilityControls,
            'visibloc-fallback-preview',
        );
        const fallbackPreviewRegionLabelId = `${fallbackPreviewRegionId}__label`;

        useEffect(() => {
            if (
                isFallbackPreviewVisible &&
                fallbackEnabled &&
                fallbackPreviewRegionRef.current
            ) {
                fallbackPreviewRegionRef.current.focus({ preventScroll: true });
            }
        }, [
            isFallbackPreviewVisible,
            fallbackEnabled,
            fallbackPreviewHtmlContent,
            fallbackPreviewNoticeStatus,
        ]);

        useEffect(
            () => () => {
                if (!clientId) {
                    return;
                }

                blockVisibilityState.delete(clientId);
                pendingListViewUpdates.delete(clientId);
                listViewRowCache.delete(clientId);
                registeredSupportedClientIds.delete(clientId);
            },
            [clientId],
        );


        const updateAdvancedVisibility = (updater) => {
            const current = normalizeAdvancedVisibility({ ...advancedVisibility });
            const next = updater(current) || current;

            setAttributes({
                advancedVisibility: normalizeAdvancedVisibility(next),
            });
        };

        const onRoleChange = (isChecked, roleSlug) => {
            const newRoles = isChecked
                ? [...visibilityRoles, roleSlug]
                : visibilityRoles.filter((role) => role !== roleSlug);

            setAttributes({
                visibilityRoles: newRoles,
            });
        };

        const timezoneEntries = useMemo(() => getVisiBlocArray('timezones'), []);
        const timezoneOptions = useMemo(
            () =>
                timezoneEntries
                    .map((item) => {
                        if (!item || typeof item !== 'object') {
                            return null;
                        }

                        const value = typeof item.value === 'string' ? item.value.trim() : '';

                        if (!value) {
                            return null;
                        }

                        const label =
                            typeof item.label === 'string' && item.label.trim()
                                ? item.label
                                : value;

                        return {
                            value,
                            label,
                        };
                    })
                    .filter(Boolean),
            [timezoneEntries],
        );
        const siteTimezoneLabel = useMemo(
            () => sprintf(__('Fuseau du site (%s)', 'visi-bloc-jlg'), TIMEZONE_LABEL),
            [],
        );
        const timezoneControlOptions = useMemo(
            () => [
                { value: SITE_TIMEZONE_VALUE, label: siteTimezoneLabel },
                ...timezoneOptions,
            ],
            [siteTimezoneLabel, timezoneOptions],
        );
        const normalizedPublishTimezone = useMemo(
            () =>
                timezoneControlOptions.some((option) => option.value === publishTimezone)
                    ? publishTimezone
                    : SITE_TIMEZONE_VALUE,
            [publishTimezone, timezoneControlOptions],
        );
        const timezoneDisplayLabel = useMemo(() => {
            const match = timezoneControlOptions.find(
                (option) => option.value === normalizedPublishTimezone,
            );

            return match ? match.label : siteTimezoneLabel;
        }, [normalizedPublishTimezone, timezoneControlOptions, siteTimezoneLabel]);
        const hasCustomScheduleTimezone = normalizedPublishTimezone !== SITE_TIMEZONE_VALUE;
        const timezoneSummary = useMemo(
            () => sprintf(__('Fuseau horaire : %s', 'visi-bloc-jlg'), timezoneDisplayLabel),
            [timezoneDisplayLabel],
        );

        let scheduleSummary = __('Aucune programmation.', 'visi-bloc-jlg');

        const startDateObj = parseDateValue(publishStartDate);
        const endDateObj = parseDateValue(publishEndDate);
        const hasScheduleRangeError =
            isSchedulingEnabled && !!startDateObj && !!endDateObj && endDateObj.getTime() < startDateObj.getTime();

        if (isSchedulingEnabled) {
            const startDate = formatScheduleDate(publishStartDate);
            const endDate = formatScheduleDate(publishEndDate);

            if (startDate && endDate) {
                /* translators: 1: Start date, 2: end date. */
                scheduleSummary = sprintf(
                    __('Du %s au %s.', 'visi-bloc-jlg'),
                    startDate,
                    endDate,
                );
            } else if (startDate) {
                /* translators: %s: Start date. */
                scheduleSummary = sprintf(
                    __('À partir du %s.', 'visi-bloc-jlg'),
                    startDate,
                );
            } else if (endDate) {
                /* translators: %s: End date. */
                scheduleSummary = sprintf(
                    __('Jusqu\'au %s.', 'visi-bloc-jlg'),
                    endDate,
                );
            } else {
                scheduleSummary = __('Activée, mais sans date définie.', 'visi-bloc-jlg');
            }

            if (hasScheduleRangeError) {
                scheduleSummary = __('Dates de programmation invalides.', 'visi-bloc-jlg');
            }
        }

        const renderAdvancedRule = (rule, index) => {
            const onUpdateRule = (partial) => {
                updateAdvancedVisibility((current) => {
                    const rules = [...current.rules];
                    rules[index] = normalizeRule({ ...rule, ...partial });

                    return {
                        ...current,
                        rules,
                    };
                });
            };

            const onChangeType = (newType) => {
                if (!SUPPORTED_ADVANCED_RULE_TYPES.includes(newType)) {
                    return;
                }

                updateAdvancedVisibility((current) => {
                    const rules = [...current.rules];
                    const replacement = createDefaultRuleForType(newType);
                    rules[index] = replacement;

                    return {
                        ...current,
                        rules,
                    };
                });
            };

            const onRemove = () => {
                updateAdvancedVisibility((current) => {
                    const rules = current.rules.filter((_, ruleIndex) => ruleIndex !== index);

                    return {
                        ...current,
                        rules,
                    };
                });
            };

            const commonHeader = (
                <Flex align="center" wrap>
                    <FlexBlock>
                        <SelectControl
                            label={__('Type de règle', 'visi-bloc-jlg')}
                            value={rule.type}
                            options={ADVANCED_RULE_TYPE_OPTIONS}
                            onChange={onChangeType}
                        />
                    </FlexBlock>
                    <FlexItem>
                        <Button isDestructive variant="tertiary" onClick={onRemove}>
                            {__('Supprimer', 'visi-bloc-jlg')}
                        </Button>
                    </FlexItem>
                </Flex>
            );

            if (rule.type === 'post_type') {
                const options = getVisiBlocArray('postTypes')
                    .map((item) => ({
                          value: item.value,
                          label: item.label,
                      }));

                return (
                    <div key={rule.id} className="visibloc-advanced-rule">
                        {commonHeader}
                        <SelectControl
                            label={__('Condition', 'visi-bloc-jlg')}
                            value={rule.operator}
                            options={[
                                { value: 'is', label: __('Est', 'visi-bloc-jlg') },
                                { value: 'is_not', label: __('N’est pas', 'visi-bloc-jlg') },
                            ]}
                            onChange={(newOperator) => onUpdateRule({ operator: newOperator })}
                        />
                        <SelectControl
                            label={__('Type de contenu', 'visi-bloc-jlg')}
                            value={rule.value}
                            options={options}
                            onChange={(newValue) => onUpdateRule({ value: newValue })}
                        />
                    </div>
                );
            }

            if (rule.type === 'taxonomy') {
                return (
                    <TaxonomyRuleEditor
                        key={rule.id}
                        rule={rule}
                        taxonomies={editorTaxonomies}
                        onUpdateRule={onUpdateRule}
                        commonHeader={commonHeader}
                    />
                );
            }

            if (rule.type === 'template') {
                const templates = getVisiBlocArray('templates')
                    .map((item) => ({
                          value: item.value,
                          label: item.label,
                      }));

                return (
                    <div key={rule.id} className="visibloc-advanced-rule">
                        {commonHeader}
                        <SelectControl
                            label={__('Condition', 'visi-bloc-jlg')}
                            value={rule.operator}
                            options={[
                                { value: 'is', label: __('Est', 'visi-bloc-jlg') },
                                { value: 'is_not', label: __('N’est pas', 'visi-bloc-jlg') },
                            ]}
                            onChange={(newOperator) => onUpdateRule({ operator: newOperator })}
                        />
                        <SelectControl
                            label={__('Modèle', 'visi-bloc-jlg')}
                            value={rule.value}
                            options={templates}
                            onChange={(newValue) => onUpdateRule({ value: newValue })}
                        />
                    </div>
                );
            }

            if (rule.type === 'logged_in_status') {
                const statuses = getVisiBlocArray('loginStatuses').map((item) => ({
                    value: item.value,
                    label: item.label,
                }));

                return (
                    <div key={rule.id} className="visibloc-advanced-rule">
                        {commonHeader}
                        <SelectControl
                            label={__('Condition', 'visi-bloc-jlg')}
                            value={rule.operator}
                            options={[
                                { value: 'is', label: __('Est', 'visi-bloc-jlg') },
                                { value: 'is_not', label: __('N’est pas', 'visi-bloc-jlg') },
                            ]}
                            onChange={(newOperator) => onUpdateRule({ operator: newOperator })}
                        />
                        <SelectControl
                            label={__('État de connexion', 'visi-bloc-jlg')}
                            value={rule.value}
                            options={statuses}
                            onChange={(newValue) => onUpdateRule({ value: newValue })}
                        />
                    </div>
                );
            }

            if (rule.type === 'user_role_group') {
                const roleGroups = getVisiBlocArray('roleGroups');
                const roleLabels = getVisiBlocObject('roles') || {};
                const currentGroup = roleGroups.find((group) => group && group.value === rule.group);
                const groupRoles = currentGroup && Array.isArray(currentGroup.roles)
                    ? currentGroup.roles
                    : [];

                return (
                    <div key={rule.id} className="visibloc-advanced-rule">
                        {commonHeader}
                        <SelectControl
                            label={__('Condition', 'visi-bloc-jlg')}
                            value={rule.operator}
                            options={[
                                {
                                    value: 'matches',
                                    label: __('Correspond à', 'visi-bloc-jlg'),
                                },
                                {
                                    value: 'does_not_match',
                                    label: __('Ne correspond pas à', 'visi-bloc-jlg'),
                                },
                            ]}
                            onChange={(newOperator) => onUpdateRule({ operator: newOperator })}
                        />
                        <SelectControl
                            label={__('Groupe de rôles', 'visi-bloc-jlg')}
                            value={rule.group}
                            options={roleGroups.map((group) => ({
                                value: group.value,
                                label: group.label,
                            }))}
                            onChange={(newValue) => onUpdateRule({ group: newValue })}
                        />
                        {groupRoles.length > 0 && (
                            <p className="components-help-text">
                                {groupRoles
                                    .map((role) => roleLabels[role] || role)
                                    .filter(Boolean)
                                    .join(', ')}
                            </p>
                        )}
                    </div>
                );
            }

            if (rule.type === 'user_segment') {
                const segments = getVisiBlocArray('userSegments')
                    .map((item) => ({
                        value: typeof item.value === 'string' ? item.value : '',
                        label:
                            typeof item.label === 'string' && item.label.trim()
                                ? item.label
                                : typeof item.value === 'string'
                                  ? item.value
                                  : '',
                    }))
                    .filter((option) => option.value);

                const segmentsStatus = getVisiBlocObject('userSegmentsStatus') || {};
                const syncError =
                    segmentsStatus && typeof segmentsStatus.error === 'string'
                        ? segmentsStatus.error.trim()
                        : '';
                const lastUpdatedHuman =
                    segmentsStatus && typeof segmentsStatus.lastUpdatedHuman === 'string'
                        ? segmentsStatus.lastUpdatedHuman.trim()
                        : '';
                const connectorLabel =
                    segmentsStatus && typeof segmentsStatus.connectorLabel === 'string'
                        ? segmentsStatus.connectorLabel.trim()
                        : '';

                const operatorOptions = [
                    { value: 'matches', label: __('Appartient au segment', 'visi-bloc-jlg') },
                    { value: 'does_not_match', label: __('N’appartient pas au segment', 'visi-bloc-jlg') },
                ];

                const selectedSegment = typeof rule.segment === 'string' ? rule.segment : '';

                return (
                    <div key={rule.id} className="visibloc-advanced-rule">
                        {commonHeader}
                        <SelectControl
                            label={__('Condition', 'visi-bloc-jlg')}
                            value={rule.operator}
                            options={operatorOptions}
                            onChange={(newOperator) => onUpdateRule({ operator: newOperator })}
                        />
                        {syncError && (
                            <Notice status="error" isDismissible={false}>
                                {syncError}
                            </Notice>
                        )}
                        <ComboboxControl
                            label={__('Identifiant de segment', 'visi-bloc-jlg')}
                            value={selectedSegment}
                            options={segments}
                            onChange={(newValue) => onUpdateRule({ segment: newValue || '' })}
                            allowReset
                            help={__(
                                'Choisissez un segment fourni par vos intégrations marketing ou saisissez un identifiant personnalisé.',
                                'visi-bloc-jlg',
                            )}
                        />
                        {!syncError && lastUpdatedHuman && (
                            <p className="components-help-text">
                                {connectorLabel
                                    ? sprintf(
                                          __('Segments « %s » synchronisés %s.', 'visi-bloc-jlg'),
                                          connectorLabel,
                                          lastUpdatedHuman,
                                      )
                                    : sprintf(
                                          __('Segments synchronisés %s.', 'visi-bloc-jlg'),
                                          lastUpdatedHuman,
                                      )}
                            </p>
                        )}
                        {!segments.length && (
                            <p className="components-help-text">
                                {__(
                                    'Aucun segment n’a encore été exposé via le filtre « visibloc_jlg_user_segments ».',
                                    'visi-bloc-jlg',
                                )}
                            </p>
                        )}
                    </div>
                );
            }

            if (rule.type === 'woocommerce_cart') {
                const taxonomies = getVisiBlocArray('woocommerceTaxonomies');
                const hasTaxonomies = Array.isArray(taxonomies) && taxonomies.length > 0;
                const currentTaxonomy = taxonomies.find(
                    (item) => item && item.slug === rule.taxonomy,
                );
                const taxonomyOptions = hasTaxonomies
                    ? taxonomies.map((item) => ({
                          value: item.slug,
                          label: item.label,
                      }))
                    : [
                          {
                              value: '',
                              label: __('Aucune taxonomie disponible', 'visi-bloc-jlg'),
                          },
                      ];
                const termOptions = currentTaxonomy && Array.isArray(currentTaxonomy.terms)
                    ? currentTaxonomy.terms.map((term) => ({
                          value: term.value,
                          label: term.label,
                      }))
                    : [];

                const onToggleTerm = (isChecked, termValue) => {
                    const valueAsString = String(termValue);
                    const newTerms = isChecked
                        ? [...rule.terms, valueAsString]
                        : rule.terms.filter((currentTerm) => currentTerm !== valueAsString);

                    onUpdateRule({ terms: newTerms });
                };

                return (
                    <div key={rule.id} className="visibloc-advanced-rule">
                        {commonHeader}
                        <SelectControl
                            label={__('Condition', 'visi-bloc-jlg')}
                            value={rule.operator}
                            options={[
                                {
                                    value: 'contains',
                                    label: __('Contient des produits avec ces termes', 'visi-bloc-jlg'),
                                },
                                {
                                    value: 'not_contains',
                                    label: __('Ne contient aucun produit avec ces termes', 'visi-bloc-jlg'),
                                },
                            ]}
                            onChange={(newOperator) => onUpdateRule({ operator: newOperator })}
                        />
                        <SelectControl
                            label={__('Taxonomie WooCommerce', 'visi-bloc-jlg')}
                            value={rule.taxonomy}
                            options={taxonomyOptions}
                            onChange={(newValue) => onUpdateRule({ taxonomy: newValue, terms: [] })}
                            disabled={!hasTaxonomies}
                        />
                        {!hasTaxonomies ? (
                            <p className="components-help-text">
                                {__(
                                    'Aucune source WooCommerce n’est disponible. Activez WooCommerce pour utiliser cette règle.',
                                    'visi-bloc-jlg',
                                )}
                            </p>
                        ) : termOptions.length > 0 ? (
                            <div className="visibloc-advanced-rule__terms">
                                {termOptions.map((term) => (
                                    <CheckboxControl
                                        key={term.value}
                                        label={term.label}
                                        checked={rule.terms.includes(term.value)}
                                        onChange={(isChecked) => onToggleTerm(isChecked, term.value)}
                                    />
                                ))}
                            </div>
                        ) : (
                            <p className="components-help-text">
                                {__(
                                    'Aucun terme disponible pour cette taxonomie WooCommerce.',
                                    'visi-bloc-jlg',
                                )}
                            </p>
                        )}
                    </div>
                );
            }

            if (rule.type === 'query_param') {
                const suggestions = getVisiBlocArray('commonQueryParams').map((item) => ({
                    value: item.value,
                    label: item.label || item.value,
                }));

                const suggestionOptions = [
                    { value: '', label: __('Personnalisé…', 'visi-bloc-jlg') },
                    ...suggestions,
                ];

                const operatorOptions = [
                    { value: 'equals', label: __('Est égal à', 'visi-bloc-jlg') },
                    { value: 'not_equals', label: __('Est différent de', 'visi-bloc-jlg') },
                    { value: 'contains', label: __('Contient', 'visi-bloc-jlg') },
                    { value: 'not_contains', label: __('Ne contient pas', 'visi-bloc-jlg') },
                    { value: 'exists', label: __('Existe', 'visi-bloc-jlg') },
                    { value: 'not_exists', label: __('N’existe pas', 'visi-bloc-jlg') },
                ];

                const selectedSuggestion = suggestions.some((item) => item.value === rule.param)
                    ? rule.param
                    : '';

                return (
                    <div key={rule.id} className="visibloc-advanced-rule">
                        {commonHeader}
                        <SelectControl
                            label={__('Condition', 'visi-bloc-jlg')}
                            value={rule.operator}
                            options={operatorOptions}
                            onChange={(newOperator) => onUpdateRule({ operator: newOperator })}
                        />
                        <SelectControl
                            label={__('Paramètre courant', 'visi-bloc-jlg')}
                            value={selectedSuggestion}
                            options={suggestionOptions}
                            onChange={(newValue) => {
                                if (!newValue) {
                                    return;
                                }

                                onUpdateRule({ param: newValue });
                            }}
                        />
                        <TextControl
                            label={__('Nom du paramètre', 'visi-bloc-jlg')}
                            value={rule.param}
                            onChange={(newValue) => onUpdateRule({ param: newValue })}
                            help={__(
                                'Saisissez le nom du paramètre de requête attendu (ex. utm_source).',
                                'visi-bloc-jlg',
                            )}
                        />
                        {!['exists', 'not_exists'].includes(rule.operator) && (
                            <TextControl
                                label={__('Valeur attendue', 'visi-bloc-jlg')}
                                value={rule.value}
                                onChange={(newValue) => onUpdateRule({ value: newValue })}
                            />
                        )}
                    </div>
                );
            }

            if (rule.type === 'cookie') {
                const suggestions = getVisiBlocArray('commonCookies').map((item) => ({
                    value: item.value,
                    label: item.label || item.value,
                }));

                const suggestionOptions = [
                    { value: '', label: __('Personnalisé…', 'visi-bloc-jlg') },
                    ...suggestions,
                ];

                const operatorOptions = [
                    { value: 'equals', label: __('Est égal à', 'visi-bloc-jlg') },
                    { value: 'not_equals', label: __('Est différent de', 'visi-bloc-jlg') },
                    { value: 'contains', label: __('Contient', 'visi-bloc-jlg') },
                    { value: 'not_contains', label: __('Ne contient pas', 'visi-bloc-jlg') },
                    { value: 'exists', label: __('Existe', 'visi-bloc-jlg') },
                    { value: 'not_exists', label: __('N’existe pas', 'visi-bloc-jlg') },
                ];

                const selectedSuggestion = suggestions.some((item) => item.value === rule.name)
                    ? rule.name
                    : '';

                return (
                    <div key={rule.id} className="visibloc-advanced-rule">
                        {commonHeader}
                        <SelectControl
                            label={__('Condition', 'visi-bloc-jlg')}
                            value={rule.operator}
                            options={operatorOptions}
                            onChange={(newOperator) => onUpdateRule({ operator: newOperator })}
                        />
                        <SelectControl
                            label={__('Cookie courant', 'visi-bloc-jlg')}
                            value={selectedSuggestion}
                            options={suggestionOptions}
                            onChange={(newValue) => {
                                if (!newValue) {
                                    return;
                                }

                                onUpdateRule({ name: newValue });
                            }}
                        />
                        <TextControl
                            label={__('Nom du cookie', 'visi-bloc-jlg')}
                            value={rule.name}
                            onChange={(newValue) => onUpdateRule({ name: newValue })}
                            help={__(
                                'Saisissez le nom exact du cookie attendu (respect de la casse).',
                                'visi-bloc-jlg',
                            )}
                        />
                        {!['exists', 'not_exists'].includes(rule.operator) && (
                            <TextControl
                                label={__('Valeur attendue', 'visi-bloc-jlg')}
                                value={rule.value}
                                onChange={(newValue) => onUpdateRule({ value: newValue })}
                            />
                        )}
                    </div>
                );
            }

            if (rule.type === 'geolocation') {
                const countries = geolocationCountries
                    .map((item) => {
                        if (!item || typeof item !== 'object') {
                            return null;
                        }

                        const value = normalizeCountryCode(item.value);

                        if (!value) {
                            return null;
                        }

                        const label =
                            typeof item.label === 'string' && item.label.trim()
                                ? item.label
                                : value;

                        return { value, label };
                    })
                    .filter(Boolean);

                const codeToToken = new Map();
                const tokenToCode = new Map();
                const suggestions = countries.map((country) => {
                    const token = `${country.label} (${country.value})`;

                    codeToToken.set(country.value, token);
                    tokenToCode.set(token, country.value);

                    return token;
                });

                const selectedCountries = Array.isArray(rule.countries) ? rule.countries : [];
                const tokens = selectedCountries
                    .map((code) => {
                        const normalized = normalizeCountryCode(code);

                        return codeToToken.get(normalized) || normalized;
                    })
                    .filter(Boolean);

                const handleTokensChange = (newTokens) => {
                    const normalizedCodes = Array.from(
                        new Set(
                            newTokens
                                .map((token) => {
                                    if (typeof token !== 'string') {
                                        return '';
                                    }

                                    if (tokenToCode.has(token)) {
                                        return tokenToCode.get(token);
                                    }

                                    return normalizeCountryCode(token);
                                })
                                .filter(Boolean),
                        ),
                    );

                    onUpdateRule({ countries: normalizedCodes });
                };

                const operatorOptions = [
                    { value: 'in', label: __('Comprend ces pays', 'visi-bloc-jlg') },
                    { value: 'not_in', label: __('Exclut ces pays', 'visi-bloc-jlg') },
                ];

                return (
                    <div key={rule.id} className="visibloc-advanced-rule">
                        {commonHeader}
                        <SelectControl
                            label={__('Condition', 'visi-bloc-jlg')}
                            value={rule.operator}
                            options={operatorOptions}
                            onChange={(newOperator) =>
                                onUpdateRule({ operator: newOperator === 'not_in' ? 'not_in' : 'in' })
                            }
                        />
                        {HAS_FORM_TOKEN_FIELD_SUPPORT ? (
                            <FormTokenField
                                label={__('Pays ciblés', 'visi-bloc-jlg')}
                                value={tokens}
                                suggestions={suggestions}
                                onChange={handleTokensChange}
                                placeholder={__('Ajouter un pays (FR, CA, US…)…', 'visi-bloc-jlg')}
                            />
                        ) : (
                            <CountryTokensTextControl
                                label={__('Pays ciblés', 'visi-bloc-jlg')}
                                value={tokens}
                                onChange={handleTokensChange}
                                placeholder={__('Ajouter un pays (FR, CA, US…)…', 'visi-bloc-jlg')}
                            />
                        )}
                        {!countries.length && (
                            <p className="components-help-text">
                                {__(
                                    'Aucun pays n’est préconfiguré. Les intégrations peuvent compléter cette liste via le filtre « visibloc_jlg_editor_geolocation_countries ».',
                                    'visi-bloc-jlg',
                                )}
                            </p>
                        )}
                        <p className="components-help-text">
                            {__(
                                'Utilisez les codes ISO 3166-1 alpha-2 (ex. FR, BE, US). Les suggestions garantissent une orthographe cohérente.',
                                'visi-bloc-jlg',
                            )}
                        </p>
                    </div>
                );
            }

            if (rule.type === 'visit_count') {
                const operatorOptions = [
                    { value: 'at_least', label: __('Au moins', 'visi-bloc-jlg') },
                    { value: 'at_most', label: __('Au plus', 'visi-bloc-jlg') },
                    { value: 'equals', label: __('Est exactement', 'visi-bloc-jlg') },
                    { value: 'not_equals', label: __('N’est pas exactement', 'visi-bloc-jlg') },
                ];

                const thresholdValue = Number.isFinite(rule.threshold) && rule.threshold >= 0 ? String(rule.threshold) : '0';

                return (
                    <div key={rule.id} className="visibloc-advanced-rule">
                        {commonHeader}
                        <SelectControl
                            label={__('Condition', 'visi-bloc-jlg')}
                            value={rule.operator}
                            options={operatorOptions}
                            onChange={(newOperator) => onUpdateRule({ operator: newOperator })}
                        />
                        <TextControl
                            label={__('Nombre de visites', 'visi-bloc-jlg')}
                            type="number"
                            min={0}
                            value={thresholdValue}
                            onChange={(newValue) => {
                                const parsed = Number.parseInt(newValue, 10);
                                onUpdateRule({
                                    threshold: Number.isNaN(parsed) || parsed < 0 ? 0 : parsed,
                                });
                            }}
                            help={__(
                                'Le compteur de visites est stocké dans le cookie « visibloc_visit_count ».',
                                'visi-bloc-jlg',
                            )}
                        />
                    </div>
                );
            }

            // Recurring schedule rule
            const onTimeChange = (field) => (event) => {
                const rawValue = event && event.target ? event.target.value : '';
                const newValue = typeof rawValue === 'string' ? rawValue : '';
                onUpdateRule({ [field]: newValue });
            };

            const onToggleDay = (isChecked, day) => {
                const newDays = isChecked
                    ? [...new Set([...rule.days, day])]
                    : rule.days.filter((currentDay) => currentDay !== day);
                onUpdateRule({ days: newDays });
            };

            return (
                <div key={rule.id} className="visibloc-advanced-rule">
                    {commonHeader}
                    <SelectControl
                        label={__('Fréquence', 'visi-bloc-jlg')}
                        value={rule.frequency}
                        options={[
                            { value: 'daily', label: __('Quotidien', 'visi-bloc-jlg') },
                            { value: 'weekly', label: __('Hebdomadaire', 'visi-bloc-jlg') },
                        ]}
                        onChange={(newFrequency) =>
                            onUpdateRule({
                                frequency: newFrequency,
                                days: newFrequency === 'weekly' ? rule.days : [],
                            })
                        }
                    />
                    <Flex gap="small">
                        <FlexBlock>
                            <BaseControl label={__('Heure de début', 'visi-bloc-jlg')}>
                                <input
                                    type="time"
                                    value={rule.startTime || ''}
                                    onChange={onTimeChange('startTime')}
                                    className="components-text-control__input"
                                />
                            </BaseControl>
                        </FlexBlock>
                        <FlexBlock>
                            <BaseControl label={__('Heure de fin', 'visi-bloc-jlg')}>
                                <input
                                    type="time"
                                    value={rule.endTime || ''}
                                    onChange={onTimeChange('endTime')}
                                    className="components-text-control__input"
                                />
                            </BaseControl>
                        </FlexBlock>
                    </Flex>
                    {rule.frequency === 'weekly' && DAY_OF_WEEK_LOOKUP.size > 0 && (
                        <div className="visibloc-advanced-rule__days">
                            <p className="components-base-control__label">
                                {__('Jours actifs', 'visi-bloc-jlg')}
                            </p>
                            {Array.from(DAY_OF_WEEK_LOOKUP.entries()).map(([value, label]) => (
                                <CheckboxControl
                                    key={value}
                                    label={label}
                                    checked={rule.days.includes(value)}
                                    onChange={(isChecked) => onToggleDay(isChecked, value)}
                                />
                            ))}
                        </div>
                    )}
                </div>
            );
        };

        const inactiveSummaryLabel = __('Inactif', 'visi-bloc-jlg');

        const summaryOrInactive = (summary) =>
            summary && String(summary).trim() ? summary : inactiveSummaryLabel;

        const renderHelpText = (text, extraClassName = '') => {
            if (!text) {
                return null;
            }

            const classNames = ['visi-bloc-help-text'];

            if (extraClassName) {
                classNames.push(extraClassName);
            }

            return <p className={classNames.join(' ')}>{text}</p>;
        };

        const deviceVisibilitySummary = (() => {
            if (!deviceVisibility || deviceVisibility === DEVICE_VISIBILITY_DEFAULT_OPTION.id) {
                return '';
            }

            const group = DEVICE_VISIBILITY_OPTIONS.find((item) =>
                Array.isArray(item.options)
                    ? item.options.some((option) => option.id === deviceVisibility)
                    : false,
            );

            const option = DEVICE_VISIBILITY_FLAT_OPTIONS.find(
                (item) => item.id === deviceVisibility,
            );

            if (!option) {
                return '';
            }

            return group ? `${group.label} – ${option.label}` : option.label;
        })();

        const schedulingSummaryLabel = (() => {
            if (!isSchedulingEnabled) {
                return '';
            }

            if (hasScheduleRangeError) {
                return __('Erreur de dates', 'visi-bloc-jlg');
            }

            let summaryLabel;

            if (publishStartDate && publishEndDate) {
                summaryLabel = __('Plage définie', 'visi-bloc-jlg');
            } else if (publishStartDate || publishEndDate) {
                summaryLabel = __('Date définie', 'visi-bloc-jlg');
            } else {
                summaryLabel = __('Programmation active', 'visi-bloc-jlg');
            }

            if (hasCustomScheduleTimezone) {
                return `${summaryLabel} – ${timezoneDisplayLabel}`;
            }

            return summaryLabel;
        })();

        const rolesSummaryData = (() => {
            const uniqueRoles = Array.from(new Set((visibilityRoles || []).filter(Boolean)));
            const count = uniqueRoles.length;

            if (!count) {
                return {
                    summary: '',
                    count,
                };
            }

            return {
                summary: sprintf(
                    _n('%d rôle', '%d rôles', count, 'visi-bloc-jlg'),
                    count,
                ),
                count,
            };
        })();
        const rolesSummary = rolesSummaryData.summary;
        const rolesCount = rolesSummaryData.count;

        const advancedRulesSummary = (() => {
            const rulesCount = Array.isArray(advancedVisibility.rules)
                ? advancedVisibility.rules.length
                : 0;

            if (!rulesCount) {
                return '';
            }

            const logicLabel =
                advancedVisibility.logic === 'OR'
                    ? __('OU', 'visi-bloc-jlg')
                    : __('ET', 'visi-bloc-jlg');

            return sprintf(
                _n('%1$d règle %2$s', '%1$d règles %2$s', rulesCount, 'visi-bloc-jlg'),
                rulesCount,
                logicLabel,
            );
        })();

        const fallbackSummary = (() => {
            if (!fallbackEnabled) {
                return '';
            }

            if (fallbackBehavior === 'block') {
                if (!fallbackBlockId) {
                    return __('Bloc', 'visi-bloc-jlg');
                }

                return fallbackBlockLabel || sprintf(__('Bloc #%d', 'visi-bloc-jlg'), fallbackBlockId);
            }

            const summaries = {
                inherit: __('Global', 'visi-bloc-jlg'),
                text: __('Texte', 'visi-bloc-jlg'),
            };

            return summaries[fallbackBehavior] || summaries.inherit;
        })();

        const {
            description: conditionalDescription,
            hasConditions: hasConditionalVisibility,
        } = getConditionalDescriptionFromSummaries({
            deviceVisibilitySummary,
            isSchedulingEnabled,
            scheduleSummary,
            timezoneDisplayLabel,
            rolesSummary,
            advancedRulesSummary,
        });

        const hiddenDescriptionParts = [];

        if (isHidden) {
            hiddenDescriptionParts.push(__('Bloc masqué manuellement.', 'visi-bloc-jlg'));
        }

        if (conditionalDescription) {
            hiddenDescriptionParts.push(...conditionalDescription.split('\n'));
        }

        const fallbackDescriptionParts = [];

        if (hasFallback) {
            if (fallbackSummary) {
                fallbackDescriptionParts.push(
                    sprintf(__('Type : %s', 'visi-bloc-jlg'), fallbackSummary),
                );
            }

            if (fallbackBehavior === 'inherit') {
                if (globalFallbackSummary) {
                    fallbackDescriptionParts.push(
                        sprintf(__('Repli global : %s', 'visi-bloc-jlg'), globalFallbackSummary),
                    );
                } else if (hasGlobalFallback) {
                    fallbackDescriptionParts.push(
                        __('Utilise le contenu de repli global.', 'visi-bloc-jlg'),
                    );
                } else {
                    fallbackDescriptionParts.push(
                        __('Aucun repli global défini.', 'visi-bloc-jlg'),
                    );
                }
            } else if (fallbackBehavior === 'text') {
                const trimmedText = typeof fallbackCustomText === 'string'
                    ? fallbackCustomText.trim()
                    : '';

                if (trimmedText) {
                    fallbackDescriptionParts.push(trimmedText);
                }
            } else if (fallbackBehavior === 'block' && fallbackBlockId) {
                if (fallbackBlockLabel) {
                    fallbackDescriptionParts.push(
                        sprintf(__('Bloc : %s', 'visi-bloc-jlg'), fallbackBlockLabel),
                    );
                } else {
                    fallbackDescriptionParts.push(
                        sprintf(__('Bloc #%d', 'visi-bloc-jlg'), fallbackBlockId),
                    );
                }
            }
        }

        if (clientId) {
            const hiddenDescription = hiddenDescriptionParts.join('\n').trim();
            const fallbackDescription = fallbackDescriptionParts.join('\n').trim();
            const previousState = blockVisibilityState.get(clientId) || {};
            const nextState = {
                ...previousState,
                isHidden: Boolean(isHidden),
                hasFallback,
                isConditionallyHidden: hasConditionalVisibility && !isHidden,
                conditionalDescription,
                hiddenDescription,
                fallbackDescription,
            };

            blockVisibilityState.set(clientId, nextState);

            if (
                previousState.isHidden !== nextState.isHidden ||
                previousState.hasFallback !== nextState.hasFallback ||
                previousState.isConditionallyHidden !== nextState.isConditionallyHidden ||
                previousState.hiddenDescription !== nextState.hiddenDescription ||
                previousState.conditionalDescription !== nextState.conditionalDescription ||
                previousState.fallbackDescription !== nextState.fallbackDescription
            ) {
                queueListViewUpdate(clientId, nextState);
            }
        }

        const advancedRulesList = Array.isArray(advancedVisibility.rules)
            ? advancedVisibility.rules
            : [];
        const hasAdvancedRules = advancedRulesList.length > 0;
        const hasAdvancedWarnings = hasAdvancedRules
            ? advancedRulesList.some((rule) => {
                  if (!rule || typeof rule !== 'object') {
                      return false;
                  }

                  if (rule.type === 'taxonomy' || rule.type === 'woocommerce_cart') {
                      return !Array.isArray(rule.terms) || rule.terms.length === 0;
                  }

                  if (rule.type === 'user_segment') {
                      return !rule.segment;
                  }

                  return false;
              })
            : false;
        const fallbackIssues = fallbackEnabled
            ? (fallbackBehavior === 'text' && !fallbackCustomText.trim()) ||
              (fallbackBehavior === 'block' && !fallbackBlockId) ||
              (fallbackBehavior === 'inherit' && !hasGlobalFallback)
            : false;
        const shouldShowExpertNotice = isSimpleMode && hasAdvancedRules;
        const expertNoticeStatus = hasAdvancedWarnings ? 'warning' : 'info';
        const visibilityDiagnostics = useMemo(
            () =>
                getVisibilityDiagnostics({
                    isHidden,
                    hasConditionalVisibility,
                    conditionalDescription,
                    deviceVisibilitySummary,
                    hasDeviceRestrictions,
                    scheduling: {
                        isSchedulingEnabled,
                        publishStartDate,
                        publishEndDate,
                        hasScheduleRangeError,
                        scheduleSummary,
                    },
                    fallbackEnabled,
                    fallbackBehavior,
                    fallbackBlockId,
                    fallbackCustomText,
                    hasGlobalFallback,
                    fallbackSummary,
                    advancedRulesSummary,
                    hasAdvancedRules,
                    hasAdvancedWarnings,
                    rolesSummary,
                    rolesCount,
                }),
            [
                isHidden,
                hasConditionalVisibility,
                conditionalDescription,
                deviceVisibilitySummary,
                hasDeviceRestrictions,
                isSchedulingEnabled,
                publishStartDate,
                publishEndDate,
                hasScheduleRangeError,
                scheduleSummary,
                fallbackEnabled,
                fallbackBehavior,
                fallbackBlockId,
                fallbackCustomText,
                hasGlobalFallback,
                fallbackSummary,
                advancedRulesSummary,
                hasAdvancedRules,
                hasAdvancedWarnings,
                rolesSummary,
                rolesCount,
            ],
        );
        useEffect(() => {
            if (!visibilityDiagnostics) {
                return;
            }

            const { level, score, headline } = visibilityDiagnostics;
            const previous = reliabilityAnnouncementRef.current || {};
            const roundedScore = Math.round(score);

            if (previous.level === level && Math.round(previous.score || 0) === roundedScore) {
                return;
            }

            const levelLabel = reliabilityLevelLabels[level] || reliabilityLevelLabels.good;
            const message = sprintf(
                __('Synthèse visibilité mise à jour : %1$s (%2$s). Score %3$d sur 100.', 'visi-bloc-jlg'),
                headline,
                levelLabel,
                roundedScore,
            );

            setReliabilityAnnouncement(message);
            reliabilityAnnouncementRef.current = {
                level,
                score,
            };
        }, [visibilityDiagnostics, reliabilityLevelLabels]);
        const diagnosticScore = visibilityDiagnostics
            ? Math.round(Math.max(0, Math.min(100, visibilityDiagnostics.score || 0)))
            : 0;
        const diagnosticScoreStyle = {
            width: `${diagnosticScore}%`,
        };
        const diagnosticSummaryText = visibilityDiagnostics
            ? `${visibilityDiagnostics.summary}\n${visibilityDiagnostics.subline}`
            : '';
        const diagnosticActions = visibilityDiagnostics && Array.isArray(visibilityDiagnostics.actions)
            ? visibilityDiagnostics.actions
            : [];

        const getDiagnosticActionVariant = (severity) => {
            switch (severity) {
                case 'critical':
                    return 'primary';
                case 'warning':
                    return 'secondary';
                case 'info':
                default:
                    return 'tertiary';
            }
        };

        const handleDiagnosticAction = useCallback(
            (action) => {
                if (!action || typeof action !== 'object') {
                    return;
                }

                if (action.type === 'command') {
                    switch (action.command) {
                        case 'reveal-block':
                            setAttributes({ isHidden: false });
                            break;
                        default:
                            break;
                    }
                }

                if (action.type === 'step' && action.targetStep) {
                    setActiveInspectorStep(action.targetStep);
                }
            },
            [setAttributes, setActiveInspectorStep],
        );
        const stepBadges = useMemo(() => {
            const badges = {};

            if (isHidden) {
                badges.device = {
                    variant: 'hidden',
                    label: __('Masqué', 'visi-bloc-jlg'),
                    description: __('Ce bloc est masqué manuellement.', 'visi-bloc-jlg'),
                };
            }

            if (isSchedulingEnabled) {
                badges.schedule = hasScheduleRangeError
                    ? {
                          variant: 'warning',
                          label: __('Dates invalides', 'visi-bloc-jlg'),
                          description: __('Vérifiez la cohérence des dates de début et de fin.', 'visi-bloc-jlg'),
                      }
                    : {
                          variant: 'schedule',
                          label: __('Programmation active', 'visi-bloc-jlg'),
                          description: scheduleSummary,
                      };
            }

            if (rolesCount > 0) {
                badges.roles = {
                    variant: 'success',
                    label: __('Audience ciblée', 'visi-bloc-jlg'),
                    description: rolesSummary || __('Des rôles spécifiques sont sélectionnés.', 'visi-bloc-jlg'),
                };
            }

            if (hasAdvancedRules) {
                badges.advanced = hasAdvancedWarnings
                    ? {
                          variant: 'warning',
                          label: __('Règles incomplètes', 'visi-bloc-jlg'),
                          description: __(
                              'Complétez les taxonomies, segments ou conditions manquantes.',
                              'visi-bloc-jlg',
                          ),
                      }
                    : {
                          variant: 'advanced',
                          label: __('Règles actives', 'visi-bloc-jlg'),
                          description:
                              advancedRulesSummary || __('Des règles avancées filtrent ce bloc.', 'visi-bloc-jlg'),
                      };
            }

            if (fallbackEnabled) {
                badges.fallback = fallbackIssues
                    ? {
                          variant: 'warning',
                          label: __('Repli à compléter', 'visi-bloc-jlg'),
                          description: __(
                              'Ajoutez un texte, un bloc ou définissez un repli global pour éviter une impasse.',
                              'visi-bloc-jlg',
                          ),
                      }
                    : {
                          variant: 'fallback',
                          label: __('Repli prêt', 'visi-bloc-jlg'),
                          description: fallbackSummary || __('Un repli est prêt pour ce bloc.', 'visi-bloc-jlg'),
                      };
            }

            return badges;
        }, [
            isHidden,
            isSchedulingEnabled,
            hasScheduleRangeError,
            scheduleSummary,
            rolesCount,
            rolesSummary,
            hasAdvancedRules,
            hasAdvancedWarnings,
            advancedRulesSummary,
            fallbackEnabled,
            fallbackIssues,
            fallbackSummary,
        ]);

        const {
            actions: onboardingActions,
            badges: onboardingBadges,
            selectedRecipeId: onboardingRecipeId,
            recipes: onboardingRecipes,
            draftUpdatedAt: onboardingDraftUpdatedAt,
            isOpen: isOnboardingOpen,
            isSavingDraft: onboardingIsSaving,
            isLoadingDraft: onboardingIsLoading,
            mode: onboardingMode,
        } = useOnboardingWizard((store) => ({
            badges: store.getBadges(),
            selectedRecipeId: store.getSelectedRecipeId(),
            recipes: store.getRecipes(),
            draftUpdatedAt: store.getDraftUpdatedAt(),
            isOpen: store.isOpen(),
            isSavingDraft: store.isSavingDraft(),
            isLoadingDraft: store.isLoadingDraft(),
            mode: store.getMode(),
        }));

        useEffect(() => {
            onboardingActions.setBadges(stepBadges);
        }, [onboardingActions, stepBadges]);

        useEffect(() => {
            if (!isSelected && isOnboardingOpen) {
                onboardingActions.closeWizard();
            }
        }, [isSelected, isOnboardingOpen, onboardingActions]);

        const onboardingRecipeLabel = useMemo(() => {
            if (!onboardingRecipeId) {
                return '';
            }

            const match = onboardingRecipes.find((recipe) => recipe.id === onboardingRecipeId);

            if (!match) {
                return '';
            }

            return typeof match.title === 'string' && match.title ? match.title : onboardingRecipeId;
        }, [onboardingRecipeId, onboardingRecipes]);

        const onboardingLastSaved = useMemo(() => {
            if (!onboardingDraftUpdatedAt) {
                return '';
            }

            try {
                return new Date(onboardingDraftUpdatedAt * 1000).toLocaleString();
            } catch (error) {
                return '';
            }
        }, [onboardingDraftUpdatedAt]);

        const onboardingBadgeEntries = useMemo(
            () => Object.entries(onboardingBadges || {}),
            [onboardingBadges],
        );

        const onboardingModeLabel = useMemo(() => {
            if (typeof onboardingMode !== 'string') {
                return __('Mode simple', 'visi-bloc-jlg');
            }

            return 'expert' === onboardingMode.toLowerCase()
                ? __('Mode expert', 'visi-bloc-jlg')
                : __('Mode simple', 'visi-bloc-jlg');
        }, [onboardingMode]);

        const inspectorSteps = [
            {
                id: 'device',
                label: __('Appareils', 'visi-bloc-jlg'),
                summary: deviceVisibilitySummary,
                content: (
                    <Fragment>
                        <div ref={hiddenRuleControl}>
                            <ToggleControl
                                label={__('Masquer ce bloc', 'visi-bloc-jlg')}
                                checked={Boolean(isHidden)}
                                onChange={(hidden) => setAttributes({ isHidden: hidden })}
                            />
                        </div>
                        <BaseControl label={__('Visibilité par appareil', 'visi-bloc-jlg')}>
                            <div className="visi-bloc-device-toggle-groups">
                                {HAS_TOGGLE_GROUP_SUPPORT
                                    ? DEVICE_VISIBILITY_OPTIONS.map((group) => {
                                          const isGroupActive = group.options.some(
                                              (option) => option.id === deviceVisibility,
                                          );

                                          return (
                                              <div
                                                  key={group.id}
                                                  className="visi-bloc-device-toggle-group"
                                              >
                                                  <BaseControl.VisualLabel>
                                                      {group.label}
                                                  </BaseControl.VisualLabel>
                                                  <ToggleGroupControl
                                                      className="visi-bloc-device-toggle"
                                                      isBlock
                                                      isDeselectable
                                                      value={
                                                          isGroupActive
                                                              ? deviceVisibility
                                                              : undefined
                                                      }
                                                      onChange={(newValue) =>
                                                          setAttributes({
                                                              deviceVisibility:
                                                                  newValue ||
                                                                  DEVICE_VISIBILITY_DEFAULT_OPTION.id,
                                                          })
                                                      }
                                                  >
                                                      {group.options.map((option) => (
                                                          <ToggleGroupOption
                                                              key={option.id}
                                                              value={option.id}
                                                              icon={option.icon}
                                                              label={option.label}
                                                          />
                                                      ))}
                                                  </ToggleGroupControl>
                                              </div>
                                          );
                                      })
                                    : (
                                          <SelectControl
                                              className="visi-bloc-device-toggle-select"
                                              value={deviceVisibility}
                                              options={DEVICE_VISIBILITY_SELECT_OPTIONS}
                                              onChange={(newValue) =>
                                                  setAttributes({
                                                      deviceVisibility:
                                                          newValue ||
                                                          DEVICE_VISIBILITY_DEFAULT_OPTION.id,
                                                  })
                                              }
                                          />
                                      )}
                                <Button
                                    className="visi-bloc-device-toggle-reset"
                                    variant="link"
                                    isLink
                                    onClick={() =>
                                        setAttributes({
                                            deviceVisibility: DEVICE_VISIBILITY_DEFAULT_OPTION.id,
                                        })
                                    }
                                    disabled={deviceVisibility === DEVICE_VISIBILITY_DEFAULT_OPTION.id}
                                >
                                    {DEVICE_VISIBILITY_DEFAULT_OPTION.label}
                                </Button>
                            </div>
                        </BaseControl>
                    </Fragment>
                ),
            },
            {
                id: 'schedule',
                label: __('Calendrier', 'visi-bloc-jlg'),
                summary: schedulingSummaryLabel,
                content: (
                    <Fragment>
                        <ToggleControl
                            label={__('Activer la programmation', 'visi-bloc-jlg')}
                            checked={isSchedulingEnabled}
                            onChange={() =>
                                setAttributes({
                                    isSchedulingEnabled: !isSchedulingEnabled,
                                })
                            }
                        />
                        {renderHelpText(scheduleSummary, 'is-subtle')}
                        {isSchedulingEnabled && (
                            <div className="visibloc-schedule-controls">
                                {hasScheduleRangeError && (
                                    <Notice status="error" isDismissible={false}>
                                        {__(
                                            'La date de fin doit être postérieure à la date de début.',
                                            'visi-bloc-jlg',
                                        )}
                                    </Notice>
                                )}
                                <ComboboxControl
                                    label={__('Fuseau horaire de programmation', 'visi-bloc-jlg')}
                                    value={normalizedPublishTimezone}
                                    options={timezoneControlOptions}
                                    onChange={(newValue) => {
                                        const matchingOption = timezoneControlOptions.find(
                                            (option) => option.value === newValue,
                                        );

                                        setAttributes({
                                            publishTimezone: matchingOption
                                                ? matchingOption.value
                                                : SITE_TIMEZONE_VALUE,
                                        });
                                    }}
                                    placeholder={__('Rechercher un fuseau horaire…', 'visi-bloc-jlg')}
                                    __nextHasNoMarginBottom
                                    help={__(
                                        'Choisissez un fuseau horaire spécifique pour cette plage. Par défaut, le fuseau du site est utilisé.',
                                        'visi-bloc-jlg',
                                    )}
                                />
                                {renderHelpText(timezoneSummary, 'is-subtle')}
                                <div className="visibloc-schedule-date-field">
                                    <CheckboxControl
                                        label={__('Définir une date de début', 'visi-bloc-jlg')}
                                        checked={!!publishStartDate}
                                        onChange={(isChecked) => {
                                            setAttributes({
                                                publishStartDate: isChecked
                                                    ? getCurrentSiteIsoDate()
                                                    : undefined,
                                            });
                                        }}
                                    />
                                    {!!publishStartDate && (
                                        <div className="visi-bloc-datepicker-wrapper">
                                            <DateTimePicker
                                                currentDate={publishStartDate}
                                                onChange={(newDate) =>
                                                    setAttributes({
                                                        publishStartDate: newDate,
                                                    })
                                                }
                                                is12Hour={is12Hour}
                                            />
                                        </div>
                                    )}
                                </div>
                                <div className="visibloc-schedule-date-field">
                                    <CheckboxControl
                                        label={__('Définir une date de fin', 'visi-bloc-jlg')}
                                        checked={!!publishEndDate}
                                        onChange={(isChecked) => {
                                            setAttributes({
                                                publishEndDate: isChecked
                                                    ? getCurrentSiteIsoDate()
                                                    : undefined,
                                            });
                                        }}
                                    />
                                    {!!publishEndDate && (
                                        <div className="visi-bloc-datepicker-wrapper">
                                            <DateTimePicker
                                                currentDate={publishEndDate}
                                                onChange={(newDate) =>
                                                    setAttributes({
                                                        publishEndDate: newDate,
                                                    })
                                                }
                                                is12Hour={is12Hour}
                                            />
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </Fragment>
                ),
            },
            {
                id: 'roles',
                label: __('Rôles', 'visi-bloc-jlg'),
                summary: rolesSummary,
                content: (
                    <BaseControl
                        label={__('Audience ciblée', 'visi-bloc-jlg')}
                        help={__(
                            "Sélectionnez les rôles autorisés à voir ce bloc. Laisser vide pour l’afficher à tout le monde.",
                            'visi-bloc-jlg',
                        )}
                    >
                        <div className="visibloc-roles-list">
                            <CheckboxControl
                                label={__('Visiteurs déconnectés', 'visi-bloc-jlg')}
                                checked={visibilityRoles.includes('logged-out')}
                                onChange={(isChecked) => onRoleChange(isChecked, 'logged-out')}
                            />
                            <CheckboxControl
                                label={__('Utilisateurs connectés (tous)', 'visi-bloc-jlg')}
                                checked={visibilityRoles.includes('logged-in')}
                                onChange={(isChecked) => onRoleChange(isChecked, 'logged-in')}
                            />
                            <div className="visibloc-roles-list__divider" aria-hidden="true" />
                            {Object.entries(VisiBlocData.roles || {})
                                .sort(([, firstLabel], [, secondLabel]) =>
                                    String(firstLabel).localeCompare(String(secondLabel)),
                                )
                                .map(([slug, name]) => (
                                    <CheckboxControl
                                        key={slug}
                                        label={name}
                                        checked={visibilityRoles.includes(slug)}
                                        onChange={(isChecked) => onRoleChange(isChecked, slug)}
                                    />
                                ))}
                        </div>
                    </BaseControl>
                ),
            },
            {
                id: 'advanced',
                label: __('Règles avancées', 'visi-bloc-jlg'),
                summary: advancedRulesSummary,
                content: (
                    <div className="visibloc-advanced-rules">
                        <SelectControl
                            label={__('Logique entre les règles', 'visi-bloc-jlg')}
                            value={advancedVisibility.logic}
                            options={[
                                {
                                    value: 'AND',
                                    label: __('Toutes les règles doivent être vraies (ET)', 'visi-bloc-jlg'),
                                },
                                {
                                    value: 'OR',
                                    label: __('Au moins une règle doit être vraie (OU)', 'visi-bloc-jlg'),
                                },
                            ]}
                            onChange={(newLogic) =>
                                updateAdvancedVisibility((current) => ({
                                    ...current,
                                    logic: newLogic === 'OR' ? 'OR' : 'AND',
                                }))
                            }
                        />
                        {advancedVisibility.rules.map((rule, index) =>
                            renderAdvancedRule(rule, index),
                        )}
                        <DropdownMenu
                            text={__('Ajouter une règle de…', 'visi-bloc-jlg')}
                            label={__('Ajouter une règle de…', 'visi-bloc-jlg')}
                            toggleProps={{ variant: 'secondary' }}
                        >
                            {({ onClose }) => (
                                <MenuGroup label={__('Types de règles disponibles', 'visi-bloc-jlg')}>
                                    {ADVANCED_RULE_TYPE_OPTIONS.map((option) => (
                                        <MenuItem
                                            key={option.value}
                                            onClick={() => {
                                                updateAdvancedVisibility((current) => ({
                                                    ...current,
                                                    rules: [
                                                        ...current.rules,
                                                        createDefaultRuleForType(option.value),
                                                    ],
                                                }));
                                                onClose();
                                            }}
                                        >
                                            {option.label}
                                        </MenuItem>
                                    ))}
                                </MenuGroup>
                            )}
                        </DropdownMenu>
                        {renderHelpText(
                            __('Ces règles permettent d’affiner la visibilité selon le contexte du contenu, le modèle ou un horaire récurrent.', 'visi-bloc-jlg'),
                            'is-subtle',
                        )}
                    </div>
                ),
            },
            {
                id: 'fallback',
                label: __('Repli', 'visi-bloc-jlg'),
                summary: fallbackSummary,
                content: (
                    <Fragment>
                        <ToggleControl
                            label={__('Activer le repli pour ce bloc', 'visi-bloc-jlg')}
                            checked={fallbackEnabled}
                            onChange={() => setAttributes({ fallbackEnabled: !fallbackEnabled })}
                        />
                        {!fallbackEnabled && (
                            <Notice status="info" isDismissible={false}>
                                {__('Aucun contenu de repli ne sera affiché si ce bloc est masqué.', 'visi-bloc-jlg')}
                            </Notice>
                        )}
                        {fallbackEnabled && (
                            <Fragment>
                                <SelectControl
                                    label={__('Source du repli', 'visi-bloc-jlg')}
                                    value={fallbackBehavior}
                                    options={fallbackBehaviorOptions}
                                    onChange={(newBehavior) =>
                                        setAttributes({
                                            fallbackBehavior: fallbackBehaviorOptions.some(
                                                (option) => option.value === newBehavior,
                                            )
                                                ? newBehavior
                                                : 'inherit',
                                        })
                                    }
                                />
                                {fallbackBehavior === 'inherit' && (
                                    hasGlobalFallback ? (
                                        <Notice status="info" isDismissible={false}>
                                            {globalFallbackSummary
                                                ? sprintf(
                                                      __('Repli global : %s', 'visi-bloc-jlg'),
                                                      globalFallbackSummary,
                                                  )
                                                : __('Un repli global est configuré.', 'visi-bloc-jlg')}
                                        </Notice>
                                    ) : (
                                        <Notice status="warning" isDismissible={false}>
                                            {__('Aucun repli global n’est actuellement défini.', 'visi-bloc-jlg')}
                                        </Notice>
                                    )
                                )}
                                {fallbackBehavior === 'text' && (
                                    <TextareaControl
                                        label={__('Texte affiché en repli', 'visi-bloc-jlg')}
                                        help={__('Ce texte remplace le bloc lorsque les visiteurs n’y ont pas accès.', 'visi-bloc-jlg')}
                                        value={fallbackCustomText}
                                        onChange={(value) => setAttributes({ fallbackCustomText: value })}
                                    />
                                )}
                                {fallbackBehavior === 'block' && (
                                    <FallbackBlockSelect
                                        value={fallbackBlockId}
                                        disabled={!fallbackEnabled}
                                        endpoint={fallbackBlocksEndpoint}
                                        initialOptions={fallbackBlockBootstrapOptions}
                                        onOptionsLoaded={registerFallbackOptions}
                                        onChange={(newValue) => {
                                            setAttributes({
                                                fallbackBlockId:
                                                    typeof newValue === 'number' && !Number.isNaN(newValue)
                                                        ? newValue
                                                        : 0,
                                            });
                                        }}
                                    />
                                )}
                                <ToggleControl
                                    label={__('Prévisualiser le repli', 'visi-bloc-jlg')}
                                    checked={isFallbackPreviewVisible}
                                    onChange={() =>
                                        setFallbackPreviewVisible((currentValue) => !currentValue)
                                    }
                                    disabled={!fallbackEnabled}
                                    aria-controls={fallbackPreviewRegionId}
                                    aria-expanded={isFallbackPreviewVisible && fallbackEnabled}
                                />
                                {isFallbackPreviewVisible && fallbackEnabled && (
                                    <div
                                        ref={fallbackPreviewRegionRef}
                                        id={fallbackPreviewRegionId}
                                        className="visibloc-fallback-preview"
                                        role="region"
                                        aria-live="polite"
                                        aria-labelledby={fallbackPreviewRegionLabelId}
                                        tabIndex="-1"
                                    >
                                        <span
                                            id={fallbackPreviewRegionLabelId}
                                            className="screen-reader-text"
                                        >
                                            {__('Aperçu du contenu de repli', 'visi-bloc-jlg')}
                                        </span>
                                        {fallbackPreviewHtmlContent ? (
                                            <div className="visibloc-fallback-preview__content">
                                                <RawHTML>{fallbackPreviewHtmlContent}</RawHTML>
                                            </div>
                                        ) : (
                                            <Notice
                                                status={
                                                    fallbackPreviewNoticeStatus === 'warning'
                                                        ? 'warning'
                                                        : 'info'
                                                }
                                                isDismissible={false}
                                            >
                                                {fallbackPreviewNoticeMessage ||
                                                    __('Aucun aperçu disponible pour ce repli.', 'visi-bloc-jlg')}
                                            </Notice>
                                        )}
                                    </div>
                                )}
                            </Fragment>
                        )}
                    </Fragment>
                ),
            },
        ];
        const filteredInspectorSteps = isSimpleMode
            ? inspectorSteps.filter((step) => SIMPLE_MODE_STEP_IDS.includes(step.id))
            : inspectorSteps;

        useEffect(() => {
            if (!filteredInspectorSteps.length) {
                setActiveInspectorStep('');

                return;
            }

            if (!filteredInspectorSteps.some((step) => step.id === activeInspectorStep)) {
                setActiveInspectorStep(filteredInspectorSteps[0].id);
            }
        }, [filteredInspectorSteps, activeInspectorStep]);

        const defaultInspectorStep = filteredInspectorSteps[0] || null;
        const inspectorTabs = filteredInspectorSteps.map((step, index) => {
            const badge = stepBadges[step.id];
            const stepTitle = sprintf(__('Étape %1$d · %2$s', 'visi-bloc-jlg'), index + 1, step.label);

            return {
                name: step.id,
                title: (
                    <span className="visibloc-stepper__tab-label">
                        <span className="visibloc-stepper__tab-text">{stepTitle}</span>
                        {badge ? (
                            <Tooltip text={badge.description}>
                                <span
                                    className={`visibloc-stepper__status visibloc-stepper__status--${badge.variant}`}
                                    aria-label={badge.description}
                                >
                                    {badge.label}
                                </span>
                            </Tooltip>
                        ) : null}
                    </span>
                ),
                className: 'visibloc-stepper__tab',
            };
        });

        return (
            <Fragment>
                <BlockEdit {...props} />
                <OnboardingWizard />
                {isSelected && (
                    <Fragment>
                        <BlockControls>
                            <ToolbarGroup>
                                <ToolbarButton
                                    icon="visibility"
                                    label={__('Rendre visible', 'visi-bloc-jlg')}
                                    onClick={() => setAttributes({ isHidden: false })}
                                    isActive={isHidden === false}
                                />
                                <ToolbarButton
                                    icon="hidden"
                                    label={__('Rendre caché', 'visi-bloc-jlg')}
                                    onClick={() => setAttributes({ isHidden: true })}
                                    isActive={isHidden === true}
                                />
                            </ToolbarGroup>
                        </BlockControls>
                        <InspectorControls>
                            <BlockVisibilitySummary
                                clientId={clientId}
                                attributes={attributes}
                                onEditHiddenRule={() => {
                                    setVisibilityPanelOpen(true);
                                    setActiveInspectorStep('device');
                                    setRuleEditRequest((request) => request + 1);
                                }}
                            />
                            <PanelBody
                                title={__('Assistant Onboarding', 'visi-bloc-jlg')}
                                initialOpen={false}
                                className="visibloc-panel--onboarding"
                            >
                                <p>
                                    {__(
                                        'Centralisez vos objectifs et votre audience avant d’ajuster les réglages de visibilité.',
                                        'visi-bloc-jlg',
                                    )}
                                </p>
                                <div className="visibloc-onboarding-panel__meta">
                                    <span className="visibloc-onboarding-panel__meta-item">{onboardingModeLabel}</span>
                                    {onboardingRecipeLabel ? (
                                        <span className="visibloc-onboarding-panel__meta-item">
                                            {sprintf(
                                                __('Recette sélectionnée : %s', 'visi-bloc-jlg'),
                                                onboardingRecipeLabel,
                                            )}
                                        </span>
                                    ) : null}
                                    {onboardingLastSaved ? (
                                        <span className="visibloc-onboarding-panel__meta-item">
                                            {sprintf(
                                                __('Brouillon mis à jour : %s', 'visi-bloc-jlg'),
                                                onboardingLastSaved,
                                            )}
                                        </span>
                                    ) : null}
                                </div>
                                <div className="visibloc-onboarding-panel__badges">
                                    {onboardingBadgeEntries.length > 0 ? (
                                        onboardingBadgeEntries.map(([key, badge]) => (
                                            <StatusBadge
                                                key={`onboarding-badge-${key}`}
                                                label={badge.label}
                                                variant={badge.variant}
                                                description={badge.description}
                                            />
                                        ))
                                    ) : (
                                        <p className="visibloc-onboarding-panel__placeholder">
                                            {__('Les badges apparaîtront après configuration de la visibilité.', 'visi-bloc-jlg')}
                                        </p>
                                    )}
                                </div>
                                <Button
                                    variant="primary"
                                    onClick={() => onboardingActions.openWizard()}
                                    isBusy={onboardingIsLoading || onboardingIsSaving}
                                >
                                    {onboardingIsLoading
                                        ? __('Chargement…', 'visi-bloc-jlg')
                                        : isOnboardingOpen
                                        ? __('Reprendre l’assistant', 'visi-bloc-jlg')
                                        : __('Ouvrir l’assistant', 'visi-bloc-jlg')}
                                </Button>
                            </PanelBody>
                            <PanelBody
                                title={__('Parcours de visibilité', 'visi-bloc-jlg')}
                                opened={isVisibilityPanelOpen}
                                onToggle={setVisibilityPanelOpen}
                                className="visibloc-panel--guided"
                            >
                                <div className="visibloc-editor-mode">
                                    <BaseControl id={editorModeControlId}>
                                        <BaseControl.VisualLabel>
                                            {__('Mode d’édition', 'visi-bloc-jlg')}
                                        </BaseControl.VisualLabel>
                                        {HAS_TOGGLE_GROUP_SUPPORT ? (
                                            <ToggleGroupControl
                                                className="visibloc-editor-mode__toggle"
                                                isBlock
                                                value={editorMode}
                                                onChange={(newValue) =>
                                                    handleEditorModeChange(
                                                        newValue || DEFAULT_EDITOR_MODE,
                                                    )
                                                }
                                            >
                                                <ToggleGroupOption
                                                    value={EDITOR_MODE_SIMPLE}
                                                    label={__('Simple', 'visi-bloc-jlg')}
                                                    icon={SimpleModeIcon}
                                                    disabled={isSavingPreferences}
                                                />
                                                <ToggleGroupOption
                                                    value={EDITOR_MODE_EXPERT}
                                                    label={__('Expert', 'visi-bloc-jlg')}
                                                    icon={ExpertModeIcon}
                                                    disabled={isSavingPreferences}
                                                />
                                            </ToggleGroupControl>
                                        ) : (
                                            <RadioControl
                                                className="visibloc-editor-mode__toggle"
                                                selected={editorMode}
                                                options={[
                                                    {
                                                        label: __('Simple', 'visi-bloc-jlg'),
                                                        value: EDITOR_MODE_SIMPLE,
                                                    },
                                                    {
                                                        label: __('Expert', 'visi-bloc-jlg'),
                                                        value: EDITOR_MODE_EXPERT,
                                                    },
                                                ]}
                                                onChange={(newValue) =>
                                                    handleEditorModeChange(
                                                        newValue || DEFAULT_EDITOR_MODE,
                                                    )
                                                }
                                                disabled={isSavingPreferences}
                                            />
                                        )}
                                        <div className="visibloc-editor-mode__meta">
                                            {isSavingPreferences ? (
                                                <span className="visibloc-editor-mode__spinner">
                                                    <Spinner />
                                                    <span className="visibloc-editor-mode__spinner-text">
                                                        {__('Enregistrement en cours…', 'visi-bloc-jlg')}
                                                    </span>
                                                </span>
                                            ) : null}
                                            {renderHelpText(editorModeDescription, 'is-subtle')}
                                        </div>
                                    </BaseControl>
                                    <ToggleControl
                                        label={__('Contraste renforcé', 'visi-bloc-jlg')}
                                        checked={isHighVisibilityEnabled}
                                        onChange={handleHighVisibilityChange}
                                        disabled={isSavingPreferences}
                                        help={highVisibilityDescription}
                                    />
                                    <div
                                        id={editorModeStatusRegionId}
                                        className="visibloc-editor-mode__status screen-reader-text"
                                        role="status"
                                        aria-live="polite"
                                    >
                                        {editorPreferencesError || editorPreferencesSuccess}
                                    </div>
                                    {editorPreferencesError ? (
                                        <Notice
                                            status="error"
                                            onRemove={() => setEditorPreferencesError('')}
                                        >
                                            {editorPreferencesError}
                                        </Notice>
                                    ) : null}
                                </div>
                                {shouldShowExpertNotice ? (
                                    <Notice status={expertNoticeStatus} isDismissible={false}>
                                        {hasAdvancedWarnings
                                            ? __('Des règles avancées sont incomplètes. Passez en mode Expert pour les corriger.', 'visi-bloc-jlg')
                                            : __('Des règles avancées filtrent ce bloc. Passez en mode Expert pour les ajuster.', 'visi-bloc-jlg')}
                                    </Notice>
                                ) : null}
                                {visibilityDiagnostics ? (
                                    <Fragment>
                                        <Card
                                            className={`visibloc-diagnostic-card visibloc-diagnostic-card--${visibilityDiagnostics.level}`}
                                        >
                                            <CardHeader>
                                                <div className="visibloc-diagnostic-card__header">
                                                    <div className="visibloc-diagnostic-card__texts">
                                                        <p className="visibloc-diagnostic-card__eyebrow">
                                                            {__('Synthèse qualité', 'visi-bloc-jlg')}
                                                        </p>
                                                        <h3 className="visibloc-diagnostic-card__title">
                                                            {visibilityDiagnostics.headline}
                                                        </h3>
                                                        <p className="visibloc-diagnostic-card__summary">
                                                            {diagnosticSummaryText}
                                                        </p>
                                                    </div>
                                                    <div className="visibloc-diagnostic-card__score" aria-hidden="true">
                                                        <span className="visibloc-diagnostic-card__score-value">
                                                            {diagnosticScore}
                                                        </span>
                                                        <span className="visibloc-diagnostic-card__score-suffix">/100</span>
                                                        <span className="visibloc-diagnostic-card__score-meter">
                                                            <span
                                                                className="visibloc-diagnostic-card__score-meter-fill"
                                                                style={diagnosticScoreStyle}
                                                            />
                                                        </span>
                                                    </div>
                                                </div>
                                            </CardHeader>
                                            <CardBody>
                                                {visibilityDiagnostics.notices.length > 0 ? (
                                                    <ul className="visibloc-diagnostic-list">
                                                        {visibilityDiagnostics.notices.map((notice) => (
                                                            <li
                                                                key={notice.id}
                                                                className="visibloc-diagnostic-list__item"
                                                            >
                                                                <StatusBadge
                                                                    label={notice.label}
                                                                    variant={notice.variant}
                                                                    description={notice.description}
                                                                    screenReaderText={notice.screenReaderText}
                                                                />
                                                            </li>
                                                        ))}
                                                    </ul>
                                                ) : (
                                                    <p className="visibloc-diagnostic-empty">
                                                        {__('Aucun diagnostic particulier pour ce bloc.', 'visi-bloc-jlg')}
                                                    </p>
                                                )}
                                                {diagnosticActions.length > 0 ? (
                                                    <div className="visibloc-diagnostic-actions">
                                                        <p className="visibloc-diagnostic-actions__title">
                                                            {__('Actions recommandées', 'visi-bloc-jlg')}
                                                        </p>
                                                        <ul className="visibloc-diagnostic-actions__list">
                                                            {diagnosticActions.map((action) => {
                                                                const descriptionId = action.description
                                                                    ? `${action.id}-description`
                                                                    : undefined;

                                                                return (
                                                                    <li
                                                                        key={action.id}
                                                                        className={`visibloc-diagnostic-actions__item visibloc-diagnostic-actions__item--${action.type}`}
                                                                    >
                                                                        <Button
                                                                            variant={getDiagnosticActionVariant(
                                                                                action.severity,
                                                                            )}
                                                                            onClick={() => handleDiagnosticAction(action)}
                                                                            aria-describedby={descriptionId}
                                                                        >
                                                                            {action.label}
                                                                        </Button>
                                                                        {action.description ? (
                                                                            <p
                                                                                id={descriptionId}
                                                                                className="visibloc-diagnostic-actions__description"
                                                                            >
                                                                                {action.description}
                                                                            </p>
                                                                        ) : null}
                                                                    </li>
                                                                );
                                                            })}
                                                        </ul>
                                                    </div>
                                                ) : null}
                                            </CardBody>
                                        </Card>
                                        <div className="screen-reader-text" role="status" aria-live="polite">
                                            {reliabilityAnnouncement}
                                        </div>
                                    </Fragment>
                                ) : null}
                                {scenarioPresets.length > 0 && (
                                    <div className="visibloc-scenario-presets">
                                        <div className="visibloc-scenario-presets__header">
                                            <p className="visibloc-scenario-presets__title">
                                                {__('Scénarios recommandés', 'visi-bloc-jlg')}
                                            </p>
                                            <Button
                                                variant="link"
                                                onClick={() => setRecipeModalOpen(true)}
                                            >
                                                {__('Explorer toutes les recettes', 'visi-bloc-jlg')}
                                            </Button>
                                        </div>
                                        <div className="visibloc-scenario-presets__grid">
                                            {scenarioPresets.map((preset) => {
                                                const severity = normalizeSeverity(preset.severity);
                                                const label =
                                                    scenarioSeverityLabels[severity] ||
                                                    scenarioSeverityLabels.medium;
                                                const isActivePreset = scenarioPreset === preset.id;

                                                return (
                                                    <Button
                                                        key={preset.id}
                                                        className={`visibloc-scenario-presets__button visibloc-scenario-presets__button--${severity}`}
                                                        variant={isActivePreset ? 'primary' : 'secondary'}
                                                        aria-pressed={isActivePreset}
                                                        onClick={() => handleApplyScenario(preset)}
                                                    >
                                                        <span className="visibloc-scenario-presets__badge">{label}</span>
                                                        <span className="visibloc-scenario-presets__label">
                                                            {preset.label}
                                                        </span>
                                                        {preset.description ? (
                                                            <span className="visibloc-scenario-presets__description">
                                                                {preset.description}
                                                            </span>
                                                        ) : null}
                                                    </Button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                                {inspectorTabs.length > 0 && (
                                    <TabPanel
                                        key={ruleEditRequest}
                                        className="visibloc-stepper"
                                        activeClass="is-active"
                                        initialTabName={activeInspectorStep}
                                        onSelect={(tabName) => setActiveInspectorStep(tabName)}
                                        tabs={inspectorTabs}
                                    >
                                        {(tab) => {
                                            const currentStep =
                                                filteredInspectorSteps.find((step) => step.id === tab.name) ||
                                                defaultInspectorStep;
                                            const stepSummary = summaryOrInactive(
                                                currentStep ? currentStep.summary : '',
                                            );
                                            const stepContent = currentStep ? currentStep.content : null;

                                            return (
                                                <Fragment>
                                                    {renderHelpText(stepSummary, 'is-summary')}
                                                    <div className="visibloc-step-content">{stepContent}</div>
                                                </Fragment>
                                            );
                                        }}
                                    </TabPanel>
                                )}
                            </PanelBody>
                        </InspectorControls>
                        {isRecipeModalOpen && (
                            <Modal
                                title={__('Bibliothèque de recettes', 'visi-bloc-jlg')}
                                onRequestClose={() => setRecipeModalOpen(false)}
                                className="visibloc-recipes-modal"
                            >
                                <div className="visibloc-recipes-modal__grid">
                                    {guidedRecipes.length > 0 ? (
                                        guidedRecipes.map((recipe) => {
                                            const severity = normalizeSeverity(recipe.severity);
                                            const label =
                                                scenarioSeverityLabels[severity] ||
                                                scenarioSeverityLabels.medium;

                                            return (
                                                <Card key={recipe.id} className="visibloc-recipes-modal__card">
                                                    <CardHeader>
                                                        <div className="visibloc-recipes-modal__heading">
                                                            <h3 className="visibloc-recipes-modal__title">
                                                                {recipe.title}
                                                            </h3>
                                                            <span
                                                                className={`visibloc-scenario-presets__badge visibloc-scenario-presets__badge--${severity}`}
                                                            >
                                                                {label}
                                                            </span>
                                                        </div>
                                                    </CardHeader>
                                                    <CardBody>
                                                        <p>{recipe.description}</p>
                                                    </CardBody>
                                                    <CardFooter>
                                                        <Button
                                                            variant="primary"
                                                            onClick={() => handleApplyRecipe(recipe)}
                                                        >
                                                            {__('Appliquer cette recette', 'visi-bloc-jlg')}
                                                        </Button>
                                                    </CardFooter>
                                                </Card>
                                            );
                                        })
                                    ) : (
                                        <p className="visibloc-recipes-modal__empty">
                                            {__('Aucune recette n’est disponible pour le moment.', 'visi-bloc-jlg')}
                                        </p>
                                    )}
                                </div>
                            </Modal>
                        )}
                    </Fragment>
                )}
            </Fragment>
        );
    };
}, 'withVisibilityControls');

function addEditorCanvasClasses(props, block) {
    if (!isSupportedBlockName(block.name) || !block.attributes) {
        return props;
    }

    const { isHidden } = block.attributes;
    const hasFallbackIndicator = getBlockHasFallback(block.attributes);
    const visibilityDetails = getVisibilitySummariesForAttributes(block.attributes);
    const hasConditionalIndicator =
        visibilityDetails.hasConditionalVisibility && !isHidden;

    const newClasses = [
        props.className,
        isHidden ? 'bloc-editeur-cache' : '',
        hasFallbackIndicator ? 'bloc-editeur-repli' : '',
        hasConditionalIndicator ? 'bloc-editeur-conditionnel' : '',
    ]
        .filter(Boolean)
        .join(' ');

    return {
        ...props,
        className: newClasses,
    };
}

function addSaveClasses(extraProps, blockType, attributes) {
    if (!isSupportedBlockName(blockType.name) || !attributes) {
        return extraProps;
    }

    const { deviceVisibility } = attributes;
    const newClasses = [
        extraProps.className,
        deviceVisibility && deviceVisibility !== 'all'
            ? `vb-${deviceVisibility}`
            : '',
    ]
        .filter(Boolean)
        .join(' ');

    return {
        ...extraProps,
        className: newClasses,
    };
}

function getIsListViewOpened() {
    const editPostStore = select('core/edit-post');

    if (!editPostStore) {
        return false;
    }

    if (typeof editPostStore.isListViewOpened === 'function') {
        return editPostStore.isListViewOpened();
    }

    if (typeof editPostStore.isFeatureActive === 'function') {
        return editPostStore.isFeatureActive('listView');
    }

    return false;
}

function toggleCompactBadgeMode(shouldEnable) {
    if (compactBadgeModeEnabled === shouldEnable) {
        return;
    }

    compactBadgeModeEnabled = shouldEnable;
    toggleEditorBodyClass('visibloc-compact-badges', shouldEnable);
}

function disconnectListViewDensityObserver() {
    if (listViewDensityObserver && observedListViewElement) {
        listViewDensityObserver.unobserve(observedListViewElement);
    }

    if (listViewDensityObserver) {
        listViewDensityObserver.disconnect();
    }

    listViewDensityObserver = null;
    observedListViewElement = null;
    toggleCompactBadgeMode(false);
}

function ensureListViewDensityObserver() {
    if (
        typeof document === 'undefined' ||
        typeof ResizeObserver === 'undefined'
    ) {
        return;
    }

    const container =
        document.querySelector('.block-editor-list-view__container') ||
        document.querySelector('.block-editor-list-view');

    if (!container) {
        return;
    }

    if (!listViewDensityObserver) {
        listViewDensityObserver = new ResizeObserver((entries) => {
            entries.forEach((entry) => {
                const target = entry && entry.target ? entry.target : container;
                const width = entry && entry.contentRect ? entry.contentRect.width : target.offsetWidth;

                toggleCompactBadgeMode(width < 260);
            });
        });
    }

    if (observedListViewElement && observedListViewElement !== container) {
        listViewDensityObserver.unobserve(observedListViewElement);
    }

    observedListViewElement = container;
    listViewDensityObserver.observe(container);

    const initialWidth = container.getBoundingClientRect
        ? container.getBoundingClientRect().width
        : container.offsetWidth;

    toggleCompactBadgeMode(initialWidth < 260);
}

function getAllClientIds(blockEditor) {
    if (!blockEditor) {
        return [];
    }

    if (typeof blockEditor.getClientIdsWithDescendants === 'function') {
        const ids = blockEditor.getClientIdsWithDescendants();

        if (Array.isArray(ids)) {
            return ids;
        }
    }

    const rootClientIds = blockEditor.getBlockOrder();

    if (!Array.isArray(rootClientIds) || !rootClientIds.length) {
        return [];
    }

    const stack = [...rootClientIds];
    const result = [];

    while (stack.length) {
        const clientId = stack.pop();

        if (!clientId) {
            continue;
        }

        result.push(clientId);

        const childIds = blockEditor.getBlockOrder(clientId);

        if (Array.isArray(childIds) && childIds.length) {
            childIds.forEach((childId) => stack.push(childId));
        }
    }

    return result;
}

function replayPendingListViewUpdates() {
    if (!pendingListViewUpdates.size) {
        return;
    }

    const updates = Array.from(pendingListViewUpdates.entries());

    pendingListViewUpdates.clear();

    if (listViewRafHandle) {
        window.cancelAnimationFrame(listViewRafHandle);
        listViewRafHandle = null;
    }

    updates.forEach(([clientId, state]) => {
        queueListViewUpdate(clientId, state);
    });
}

function flushListViewUpdates() {
    if (typeof document === 'undefined') {
        listViewRafHandle = null;

        return;
    }

    const unresolvedUpdates = new Map();

    pendingListViewUpdates.forEach((state, clientId) => {
        let row = listViewRowCache.get(clientId);

        if (!row || !row.isConnected) {
            row = document.querySelector(
                `.block-editor-list-view__block[data-block="${clientId}"]`,
            );

            if (row) {
                listViewRowCache.set(clientId, row);
            }
        }

        if (!row) {
            listViewRowCache.delete(clientId);
            unresolvedUpdates.set(clientId, state);

            return;
        }

        if (state.isHidden) {
            row.classList.add('bloc-editeur-cache');
        } else {
            row.classList.remove('bloc-editeur-cache');
        }

        if (state.hasFallback) {
            row.classList.add('bloc-editeur-repli');
        } else {
            row.classList.remove('bloc-editeur-repli');
        }

        if (state.isConditionallyHidden) {
            row.classList.add('bloc-editeur-conditionnel');
        } else {
            row.classList.remove('bloc-editeur-conditionnel');
        }
    });

    pendingListViewUpdates.clear();

    if (unresolvedUpdates.size) {
        unresolvedUpdates.forEach((state, clientId) => {
            pendingListViewUpdates.set(clientId, state);
        });
    }

    if (pendingListViewUpdates.size && getIsListViewOpened()) {
        listViewRafHandle = window.requestAnimationFrame(() => {
            flushListViewUpdates();
        });

        return;
    }

    ensureListViewDensityObserver();

    listViewRafHandle = null;
}

function queueListViewUpdate(clientId, state) {
    const pendingState = pendingListViewUpdates.get(clientId);

    if (
        pendingState &&
        pendingState.isHidden === state.isHidden &&
        pendingState.hasFallback === state.hasFallback &&
        pendingState.isConditionallyHidden === state.isConditionallyHidden &&
        pendingState.hiddenDescription === state.hiddenDescription &&
        pendingState.conditionalDescription === state.conditionalDescription &&
        pendingState.fallbackDescription === state.fallbackDescription
    ) {
        return;
    }

    pendingListViewUpdates.set(clientId, state);

    if (listViewRafHandle) {
        return;
    }

    listViewRafHandle = window.requestAnimationFrame(() => {
        flushListViewUpdates();
    });
}

function syncListViewInternal() {
    const blockEditor = select('core/block-editor');

    if (!blockEditor) {
        return;
    }

    let signature = '';
    let allClientIds = [];
    const getFlattenedClientIds = (blocks) => {
        const collected = [];

        if (!Array.isArray(blocks) || !blocks.length) {
            return collected;
        }

        const stack = [...blocks];

        while (stack.length) {
            const block = stack.shift();

            if (!block || typeof block !== 'object') {
                continue;
            }

            if (block.clientId) {
                collected.push(block.clientId);
            }

            if (Array.isArray(block.innerBlocks) && block.innerBlocks.length) {
                stack.unshift(...block.innerBlocks);
            }
        }

        return collected;
    };

    if (typeof blockEditor.getBlocks === 'function') {
        const rootBlocks = blockEditor.getBlocks();

        if (Array.isArray(rootBlocks)) {
            if (rootBlocks !== lastRootBlocksReference) {
                const collected = getFlattenedClientIds(rootBlocks);
                allClientIds = collected;
                signature = collected.join('|');
                lastRootBlocksReference = rootBlocks;
                lastKnownClientIds = collected;
            } else {
                allClientIds = Array.isArray(lastKnownClientIds) ? lastKnownClientIds : [];
                signature = allClientIds.join('|');
            }
        }
    }

    if (!Array.isArray(allClientIds) || !allClientIds.length) {
        allClientIds = getAllClientIds(blockEditor);
        signature = allClientIds.join('|');
        lastRootBlocksReference = null;
        lastKnownClientIds = allClientIds;
    }

    if (!allClientIds.length) {
        if (registeredSupportedClientIds.size || blockVisibilityState.size) {
            registeredSupportedClientIds.clear();
            blockVisibilityState.clear();
            pendingListViewUpdates.clear();
            listViewRowCache.clear();
            blockAttributeHashes.clear();
            dirtyClientIds.clear();
            lastClientIdsSignature = '';
            lastKnownClientIds = [];
            lastRootBlocksReference = null;
        }

        return;
    }

    const currentClientIds = new Set(allClientIds);

    if (signature !== lastClientIdsSignature) {
        allClientIds.forEach((clientId) => {
            if (registeredSupportedClientIds.has(clientId)) {
                return;
            }

            let blockName = typeof blockEditor.getBlockName === 'function'
                ? blockEditor.getBlockName(clientId)
                : undefined;

            if (!blockName) {
                const block = blockEditor.getBlock(clientId);
                blockName = block ? block.name : undefined;
            }

            if (blockName && isSupportedBlockName(blockName)) {
                registeredSupportedClientIds.add(clientId);
                dirtyClientIds.add(clientId);
                blockAttributeHashes.delete(clientId);
            }
        });

        const staleClientIds = Array.from(registeredSupportedClientIds).filter(
            (clientId) => !currentClientIds.has(clientId),
        );

        staleClientIds.forEach((clientId) => {
            registeredSupportedClientIds.delete(clientId);
            blockVisibilityState.delete(clientId);
            pendingListViewUpdates.delete(clientId);
            listViewRowCache.delete(clientId);
            blockAttributeHashes.delete(clientId);
            dirtyClientIds.delete(clientId);
        });

        lastClientIdsSignature = signature;
    }

    if (!dirtyClientIds.size) {
        return;
    }

    const idsToProcess = Array.from(dirtyClientIds);
    dirtyClientIds.clear();

    idsToProcess.forEach((clientId) => {
        const block = blockEditor.getBlock(clientId);

        if (!block || !isSupportedBlockName(block.name)) {
            blockAttributeHashes.delete(clientId);
            blockVisibilityState.delete(clientId);
            pendingListViewUpdates.delete(clientId);
            listViewRowCache.delete(clientId);
            registeredSupportedClientIds.delete(clientId);
            return;
        }

        const signatureValue = getVisibilityAttributeSignature(block.attributes);

        if (blockAttributeHashes.get(clientId) === signatureValue) {
            return;
        }

        blockAttributeHashes.set(clientId, signatureValue);

        const previousState = blockVisibilityState.get(clientId) || {};
        const visibilityDetails = getVisibilitySummariesForAttributes(block.attributes);
        const conditionalDescription = visibilityDetails.conditionalDescription || '';
        const hiddenDescriptionParts = [];

        if (block.attributes.isHidden) {
            hiddenDescriptionParts.push(__('Bloc masqué manuellement.', 'visi-bloc-jlg'));
        }

        if (conditionalDescription) {
            hiddenDescriptionParts.push(...conditionalDescription.split('\n'));
        }

        const hiddenDescription = hiddenDescriptionParts.join('\n').trim();
        const nextState = {
            ...previousState,
            isHidden: Boolean(block.attributes.isHidden),
            hasFallback: getBlockHasFallback(block.attributes),
            isConditionallyHidden:
                visibilityDetails.hasConditionalVisibility && !block.attributes.isHidden,
            conditionalDescription,
            hiddenDescription,
        };

        blockVisibilityState.set(clientId, nextState);
        queueListViewUpdate(clientId, nextState);
    });
}

const debouncedSyncListView = debounce(syncListViewInternal, 120);

function scheduleListViewSync() {
    debouncedSyncListView();
}

function flushScheduledListViewSync() {
    if (typeof debouncedSyncListView.flush === 'function') {
        debouncedSyncListView.flush();
    } else {
        syncListViewInternal();
    }
}

function markClientIdAsDirty(clientId) {
    if (!clientId) {
        return;
    }

    dirtyClientIds.add(clientId);
    scheduleListViewSync();
}

addFilter(
    'blocks.registerBlockType',
    'visi-bloc-jlg/add-visibility-attributes',
    addVisibilityAttributesToGroup,
);
addFilter(
    'editor.BlockEdit',
    'visi-bloc-jlg/with-visibility-controls',
    withVisibilityControls,
);
addFilter(
    'blocks.getSaveContent.extraProps',
    'visi-bloc-jlg/add-save-classes',
    addSaveClasses,
);
addFilter(
    'editor.BlockListBlock',
    'visi-bloc-jlg/add-editor-status-badges',
    createHigherOrderComponent(
        (BlockListBlock) => (props) => {
            const visibilityState = props.clientId
                ? blockVisibilityState.get(props.clientId) || {}
                : {};
            const classParts = [];

            if (typeof props.className === 'string' && props.className.trim()) {
                classParts.push(props.className.trim());
            }

            if (visibilityState.isHidden) {
                classParts.push('bloc-editeur-cache');
            }

            if (visibilityState.hasFallback) {
                classParts.push('bloc-editeur-repli');
            }

            if (visibilityState.isConditionallyHidden) {
                classParts.push('bloc-editeur-conditionnel');
            }

            const normalizedClassName = Array.from(
                new Set(
                    classParts
                        .join(' ')
                        .split(/\s+/)
                        .filter(Boolean),
                ),
            ).join(' ');

            const hasHiddenBadge = normalizedClassName.includes('bloc-editeur-cache');
            const hasFallbackBadge = normalizedClassName.includes('bloc-editeur-repli');
            const hasConditionalBadge = normalizedClassName.includes('bloc-editeur-conditionnel');
            const hiddenDescription =
                typeof visibilityState.hiddenDescription === 'string'
                    ? visibilityState.hiddenDescription
                    : '';
            const conditionalDescription =
                typeof visibilityState.conditionalDescription === 'string'
                    ? visibilityState.conditionalDescription
                    : '';
            const fallbackDescription =
                typeof visibilityState.fallbackDescription === 'string'
                    ? visibilityState.fallbackDescription
                    : '';

            const elementProps = {
                ...props,
                className: normalizedClassName,
            };

            if (!hasHiddenBadge && !hasFallbackBadge && !hasConditionalBadge) {
                return <BlockListBlock {...elementProps} />;
            }

            const element = <BlockListBlock {...elementProps} />;
            const existingChildren = Children.toArray(element.props.children);
            const badges = [];

            if (hasHiddenBadge) {
                badges.push(
                    <StatusBadge
                        key="visibloc-hidden-badge"
                        label={__('Bloc masqué', 'visi-bloc-jlg')}
                        variant="hidden"
                        screenReaderText={__(
                            'Ce bloc est masqué pour les visiteurs du site.',
                            'visi-bloc-jlg',
                        )}
                        description={hiddenDescription}
                    />,
                );
            }

            if (hasConditionalBadge) {
                badges.push(
                    <StatusBadge
                        key="visibloc-conditional-badge"
                        label={__('Conditions actives', 'visi-bloc-jlg')}
                        variant="conditional"
                        screenReaderText={__(
                            'Ce bloc applique des conditions de visibilité dynamiques.',
                            'visi-bloc-jlg',
                        )}
                        description={conditionalDescription}
                    />,
                );
            }

            if (hasFallbackBadge) {
                badges.push(
                    <StatusBadge
                        key="visibloc-fallback-badge"
                        label={__('Repli actif', 'visi-bloc-jlg')}
                        variant="fallback"
                        screenReaderText={__(
                            'Le contenu de repli est affiché à la place du bloc original.',
                            'visi-bloc-jlg',
                        )}
                        description={fallbackDescription}
                    />,
                );
            }

            return cloneElement(element, element.props, [...badges, ...existingChildren]);
        },
        'withVisibilityStatusBadges',
    ),
);
addFilter(
    'editor.BlockListBlock.props',
    'visi-bloc-jlg/add-editor-canvas-classes',
    addEditorCanvasClasses,
);

let wasListViewOpened = getIsListViewOpened();

function handleEditorSubscription() {
    const isCurrentlyOpened = getIsListViewOpened();

    scheduleListViewSync();

    if (isCurrentlyOpened && !wasListViewOpened) {
        flushScheduledListViewSync();
        replayPendingListViewUpdates();
    }

    if (isCurrentlyOpened) {
        ensureListViewDensityObserver();
    } else if (wasListViewOpened) {
        disconnectListViewDensityObserver();
    }

    wasListViewOpened = isCurrentlyOpened;
}

subscribe(handleEditorSubscription);

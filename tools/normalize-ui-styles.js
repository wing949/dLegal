'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const CSS_DIR = path.join(ROOT, 'assets', 'css');
const TOKEN_FILE = '00-design-tokens.css';

function fontSizeToken(number, unit) {
    const px = unit.toLowerCase() === 'rem' ? number * 16 : number;
    if (px < 7) return 'var(--icon-size-dot)';
    if (px < 9) return 'var(--icon-size-xs)';
    if (px < 10.75) return 'var(--font-size-label)';
    if (px < 12) return 'var(--font-size-xs)';
    if (px < 13) return 'var(--font-size-sm)';
    if (px < 15) return 'var(--font-size-base)';
    if (px < 17) return 'var(--font-size-md)';
    if (px < 21) return 'var(--font-size-lg)';
    if (px < 25) return 'var(--font-size-xl)';
    if (px <= 30) return 'var(--font-size-giant)';
    return null;
}

function fontWeightToken(value) {
    const normalized = String(value).trim().toLowerCase();
    if (normalized === 'normal') return 'var(--font-weight-regular)';
    if (normalized === 'bold') return 'var(--font-weight-bold)';
    const weight = Number.parseInt(normalized, 10);
    if (!Number.isFinite(weight)) return null;
    if (weight <= 400) return 'var(--font-weight-regular)';
    if (weight <= 500) return 'var(--font-weight-medium)';
    if (weight <= 650) return 'var(--font-weight-semibold)';
    return 'var(--font-weight-bold)';
}

function lineHeightToken(value) {
    const number = Number.parseFloat(value);
    if (!Number.isFinite(number) || String(value).trim().endsWith('%')) return null;
    if (number <= 1.05) return '1';
    if (number <= 1.25) return 'var(--line-height-tight)';
    if (number <= 1.4) return 'var(--line-height-heading)';
    if (number <= 1.55) return 'var(--line-height-body)';
    return 'var(--line-height-reading)';
}

function normalizeBlock(selector, body, fileName) {
    const usesFontAwesome = /Font Awesome 6 Free/i.test(body);
    const isBrandBlock = fileName === 'auth-portal.css'
        && /auth-brand-copy\s+strong|auth-intro\s+h1/i.test(selector);

    let next = body;

    next = next.replace(
        /font-size\s*:\s*([0-9]*\.?[0-9]+)(px|rem)(\s*!important)?\s*;/gi,
        (match, rawNumber, unit, important = '') => {
            const token = fontSizeToken(Number.parseFloat(rawNumber), unit);
            return token ? `font-size: ${token}${important};` : match;
        }
    );

    if (!usesFontAwesome) {
        next = next.replace(
            /font-weight\s*:\s*(normal|bold|[1-9]00|650|750|850|950)(\s*!important)?\s*;/gi,
            (match, value, important = '') => {
                const token = fontWeightToken(value);
                return token ? `font-weight: ${token}${important};` : match;
            }
        );
    }

    next = next.replace(
        /line-height\s*:\s*([0-9]*\.?[0-9]+)(\s*!important)?\s*;/gi,
        (match, value, important = '') => {
            const token = lineHeightToken(value);
            return token ? `line-height: ${token}${important};` : match;
        }
    );

    const tracking = /text-transform\s*:\s*uppercase/i.test(next)
        ? 'var(--tracking-label)'
        : 'var(--tracking-normal)';
    next = next.replace(
        /letter-spacing\s*:\s*(?:normal|0|-?[0-9]*\.?[0-9]+(?:em|px|rem))(\s*!important)?\s*;/gi,
        (_match, important = '') => `letter-spacing: ${tracking}${important};`
    );

    if (!usesFontAwesome) {
        const family = isBrandBlock ? 'var(--font-brand)' : 'var(--font-ui)';
        next = next.replace(
            /font-family\s*:\s*(?:'Outfit'|'Inter'|Inter|var\(--font-sans\))[^;}]*;/gi,
            `font-family: ${family};`
        );
    }

    next = next.replace(
        /border-radius\s*:\s*(3|4|5|6|7|8|9|10|11|12)px(\s*!important)?\s*;/gi,
        (_match, _size, important = '') => `border-radius: var(--radius-control)${important};`
    );
    next = next.replace(
        /border-radius\s*:\s*(14|16|20)px(\s*!important)?\s*;/gi,
        (_match, _size, important = '') => `border-radius: var(--radius-card)${important};`
    );
    next = next.replace(
        /border-radius\s*:\s*999px(\s*!important)?\s*;/gi,
        (_match, important = '') => `border-radius: var(--radius-pill)${important};`
    );
    next = next.replace(
        /border-radius\s*:\s*6px\s+6px\s+0\s+0\s*;/gi,
        'border-radius: var(--radius-control) var(--radius-control) 0 0;'
    );
    next = next.replace(
        /border-radius\s*:\s*0\s+8px\s+8px\s+0\s*;/gi,
        'border-radius: 0 var(--radius-control) var(--radius-control) 0;'
    );

    next = next.replace(
        /transition\s*:\s*all\s+([^;!]+?)(\s*!important)?\s*;/gi,
        (_match, timing, important = '') => {
            const value = timing.trim();
            return `transition: transform ${value}, opacity ${value}${important};`;
        }
    );

    next = next.replace(/outline\s*:\s*(?:none|0)(?:\s*!important)?\s*;/gi, '');

    next = next.replace(
        /((?:font(?:-[a-z-]+)?|line-height|letter-spacing|text-transform)\s*:[^;!]+)\s*!important\s*;/gi,
        '$1;'
    );

    return next;
}

function normalizeCss(source, fileName) {
    let css = source.replace(/[ \t]+$/gm, '');

    if (fileName === '50-workflow-theme.css' || fileName === '60-mobile.css') {
        css = css.replace(/\s*!important\b/g, '');
    }

    if (fileName === '60-mobile.css') {
        css = css.replace(
            /^[ \t]*(?:font(?:-[a-z-]+)?|line-height|letter-spacing|text-transform)\s*:[^;]+;[ \t]*\r?\n/gim,
            ''
        );
    }

    return css.replace(/([^{}]+)\{([^{}]*)\}/g, (match, selector, body) => {
        return `${selector}{${normalizeBlock(selector, body, fileName)}}`;
    });
}

const cssFiles = fs.readdirSync(CSS_DIR)
    .filter(fileName => fileName.endsWith('.css') && fileName !== TOKEN_FILE)
    .sort();

let changed = 0;
for (const fileName of cssFiles) {
    const filePath = path.join(CSS_DIR, fileName);
    const original = fs.readFileSync(filePath, 'utf8');
    const normalized = normalizeCss(original, fileName);
    if (normalized === original) continue;
    fs.writeFileSync(filePath, normalized, 'utf8');
    changed += 1;
    process.stdout.write(`normalized ${fileName}\n`);
}

process.stdout.write(`updated ${changed} CSS files\n`);

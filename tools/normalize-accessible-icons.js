const fs = require('node:fs');
const path = require('node:path');
const { TextDecoder } = require('node:util');

const root = path.resolve(__dirname, '..');
const targets = [
    'app.html',
    'index.html',
    'admin-users.html',
    'auth-action.html',
    '404.html',
    'mindmap.html',
    'assets/js/library.js',
    'assets/js/tracker.js',
];

const decoder = new TextDecoder('utf-8', { fatal: true });

for (const relativePath of targets) {
    const absolutePath = path.join(root, relativePath);
    const source = decoder.decode(fs.readFileSync(absolutePath));
    let normalized = source.replace(
        /<i\b(?![^>]*\baria-hidden=)([^>]*)>/g,
        '<i$1 aria-hidden="true">'
    );

    if (relativePath.endsWith('.html')) {
        normalized = normalized.replace(
            /<button\b(?![^>]*\btype=)([^>]*)>/g,
            '<button type="button"$1>'
        );
    }

    if (normalized !== source) {
        fs.writeFileSync(absolutePath, normalized, 'utf8');
        console.log(`Normalized: ${relativePath}`);
    }
}

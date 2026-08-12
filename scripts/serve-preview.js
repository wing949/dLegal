const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = 'c:\\Users\\TVCHUONG\\Desktop\\AI\\01_Legal';

const s = http.createServer((req, res) => {
    let filePath = path.join(ROOT, req.url === '/' ? '/preview-admin-advanced.html' : req.url);
    fs.readFile(filePath, (err, data) => {
        if (err) {
            res.writeHead(404);
            res.end('Not found');
        } else {
            let ct = 'text/html';
            if (filePath.endsWith('.css')) ct = 'text/css';
            if (filePath.endsWith('.js')) ct = 'application/javascript';
            res.writeHead(200, { 'Content-Type': ct + ';charset=utf-8' });
            res.end(data);
        }
    });
});
s.listen(8765, () => console.log('Server running on http://localhost:8765'));

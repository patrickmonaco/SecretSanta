// Mini serveur local pour le Secret Santa : sert index.html et relaie les appels
// vers l'API OVH (contourne le blocage CORS du navigateur).
// Usage : node serve.js   puis ouvrir http://localhost:8080   (Node 18+ requis, aucune dépendance)

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8080;
const ALLOWED_HOSTS = ['eu.api.ovh.com', 'ca.api.ovh.com'];
const FORWARDED = ['x-ovh-application', 'x-ovh-consumer', 'x-ovh-timestamp', 'x-ovh-signature', 'content-type'];

http.createServer(async (req, res) => {
    const m = req.url.match(/^\/ovh\/([^/]+)(\/.*)$/);
    if (m) {
        const [, host, rest] = m;
        if (!ALLOWED_HOSTS.includes(host)) { res.writeHead(403); return res.end('{"message":"Hôte non autorisé"}'); }
        const chunks = [];
        for await (const c of req) chunks.push(c);
        const headers = {};
        for (const h of FORWARDED) if (req.headers[h]) headers[h] = req.headers[h];
        try {
            const r = await fetch(`https://${host}${rest}`, {
                method: req.method,
                headers,
                body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks)
            });
            res.writeHead(r.status, { 'Content-Type': r.headers.get('content-type') || 'application/json' });
            return res.end(Buffer.from(await r.arrayBuffer()));
        } catch (e) {
            res.writeHead(502, { 'Content-Type': 'application/json' });
            return res.end(JSON.stringify({ message: 'Proxy : ' + e.message }));
        }
    }

    if (req.url === '/ovh-proxy-ping') { res.writeHead(200); return res.end('ok'); }

    if (req.url === '/' || req.url === '/index.html') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return fs.createReadStream(path.join(__dirname, 'index.html')).pipe(res);
    }
    res.writeHead(404); res.end();
}).listen(PORT, '127.0.0.1', () => console.log(`Secret Santa : http://localhost:${PORT}`));

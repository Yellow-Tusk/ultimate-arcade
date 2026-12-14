const { app, BrowserWindow, shell } = require('electron');
const { autoUpdater } = require('electron-updater');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const WWW_DIR = path.join(__dirname, '..', 'www');
const PREFERRED_PORT = 45123;

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.webp': 'image/webp'
};

let staticServer = null;
let mainWindow = null;

function startStaticServer() {
    return new Promise((resolve, reject) => {
        const server = http.createServer((req, res) => {
            const rawUrl = (req.url || '/').split('?')[0];
            let relPath = decodeURIComponent(rawUrl);
            if (relPath === '/') relPath = '/index.html';

            const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
            let filePath = path.join(WWW_DIR, safePath);

            if (!filePath.startsWith(WWW_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
                filePath = path.join(WWW_DIR, 'index.html');
            }

            const ext = path.extname(filePath).toLowerCase();
            const contentType = MIME_TYPES[ext] || 'application/octet-stream';

            fs.readFile(filePath, (err, data) => {
                if (err) {
                    res.writeHead(404);
                    res.end('Not found');
                    return;
                }
                res.writeHead(200, {
                    'Content-Type': contentType,
                    'Cache-Control': 'no-cache'
                });
                res.end(data);
            });
        });

        server.on('error', (err) => {
            if (err.code === 'EADDRINUSE') {
                server.listen(0, '127.0.0.1', () => resolve(server));
            } else {
                reject(err);
            }
        });

        server.listen(PREFERRED_PORT, '127.0.0.1', () => resolve(server));
    });
}

function isSubdomainOrExact(host, domain) {
    return host === domain || host.endsWith('.' + domain);
}

function isAuthPopupUrl(url) {
    try {
        const u = new URL(url);
        return (
            isSubdomainOrExact(u.hostname, 'google.com') ||
            isSubdomainOrExact(u.hostname, 'firebaseapp.com') ||
            isSubdomainOrExact(u.hostname, 'googleapis.com')
        );
    } catch {
        return false;
    }
}

async function createWindow() {
    staticServer = await startStaticServer();
    const { port } = staticServer.address();
    const startUrl = `http://localhost:${port}/`;

    mainWindow = new BrowserWindow({
        width: 540,
        height: 880,
        minWidth: 360,
        minHeight: 620,
        title: 'Ultimate Arcade',
        backgroundColor: '#0f172a',
        autoHideMenuBar: true,
        icon: path.join(__dirname, '..', '512.png'),
        webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true
        }
    });

    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        if (isAuthPopupUrl(url)) {
            return {
                action: 'allow',
                overrideBrowserWindowOptions: {
                    width: 480,
                    height: 660,
                    autoHideMenuBar: true,
                    backgroundColor: '#0f172a'
                }
            };
        }
        shell.openExternal(url);
        return { action: 'deny' };
    });

    await mainWindow.loadURL(startUrl);
}

app.whenReady().then(() => {
    createWindow();
    if (app.isPackaged) {
        try {
            autoUpdater.checkForUpdatesAndNotify().catch(() => {});
        } catch (e) {}
    }

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('window-all-closed', () => {
    if (staticServer) {
        staticServer.close();
        staticServer = null;
    }
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

/**
 * Iron Parley desktop shell (Electron).
 *
 * The game is a static Vite build that references absolute asset paths
 * (/assets/...), so file:// loading would break its art and audio. Instead a
 * tiny loopback HTTP server serves dist/ and the window points at it.
 */

const { app, BrowserWindow, Menu, shell } = require('electron')
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
}

/** Preferred loopback port: a stable origin keeps localStorage progress. */
const PREFERRED_PORT = 47913

function makeServer(root) {
  return http.createServer((req, res) => {
    let pathname
    try {
      pathname = decodeURIComponent((req.url || '/').split('?')[0])
    } catch {
      res.writeHead(400)
      res.end('Bad request')
      return
    }

    const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '')
    const filePath = path.resolve(root, relative)
    if (filePath !== root && !filePath.startsWith(root + path.sep)) {
      res.writeHead(403)
      res.end('Forbidden')
      return
    }

    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(404)
        res.end('Not found')
        return
      }
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      })
      res.end(data)
    })
  })
}

function listen(server, port) {
  return new Promise((resolve, reject) => {
    const onError = (err) => reject(err)
    server.once('error', onError)
    server.listen(port, '127.0.0.1', () => {
      server.removeListener('error', onError)
      resolve(server.address().port)
    })
  })
}

/** Serve the built game from a private loopback port. */
async function startServer(root) {
  const server = makeServer(root)
  try {
    const port = await listen(server, PREFERRED_PORT)
    return { server, port }
  } catch {
    // Port busy: fall back to any free port (progress may not persist that run).
    const fallback = makeServer(root)
    const port = await listen(fallback, 0)
    return { server: fallback, port }
  }
}

let mainWindow = null

async function createWindow() {
  const root = path.join(__dirname, '..', 'dist')
  if (!fs.existsSync(path.join(root, 'index.html'))) {
    const { dialog } = require('electron')
    dialog.showErrorBox(
      'Iron Parley',
      'The game build is missing.\n\nRun "npm run build" before starting the desktop app.',
    )
    app.quit()
    return
  }

  const { port } = await startServer(root)

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 810,
    useContentSize: true,
    minWidth: 800,
    minHeight: 450,
    backgroundColor: '#05070a',
    title: 'Iron Parley',
    show: false,
    autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  mainWindow.once('ready-to-show', () => mainWindow.show())
  mainWindow.loadURL(`http://127.0.0.1:${port}/`)

  // External links leave the game and open in the system browser.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://127.0.0.1') || url.startsWith('file://')) return { action: 'allow' }
    shell.openExternal(url)
    return { action: 'deny' }
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null)
    createWindow()
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
}

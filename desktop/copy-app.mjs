import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const clientDir = path.resolve(import.meta.dirname, '..', 'client');
const appDir = path.resolve(import.meta.dirname, 'app');

console.log('[build:app] building client (desktop mode)...');
execSync('npm run build:desktop', { cwd: clientDir, stdio: 'inherit' });

fs.rmSync(appDir, { recursive: true, force: true });
fs.mkdirSync(appDir, { recursive: true });
fs.cpSync(path.join(clientDir, 'dist'), appDir, { recursive: true });
console.log('[build:app] copied client dist to app/');

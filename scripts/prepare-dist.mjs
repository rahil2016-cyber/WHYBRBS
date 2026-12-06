import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const outDir = path.join(root, 'dist');

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(path.join(outDir, 'server'), { recursive: true });
fs.mkdirSync(path.join(outDir, 'client'), { recursive: true });

const copyItem = (srcRel, destRel) => {
  const src = path.join(root, srcRel);
  const dest = path.join(outDir, destRel);
  if (!fs.existsSync(src)) return;
  fs.cpSync(src, dest, { recursive: true, dereference: true });
};

copyItem('server.js', 'server.js');
copyItem('package.json', 'package.json');
copyItem('server/package.json', 'server/package.json');
copyItem('server/dist', 'server/dist');
copyItem('server/prisma', 'server/prisma');
copyItem('server/node_modules', 'server/node_modules');
copyItem('client/dist', 'client/dist');

console.log('Prepared self-contained dist/ bundle for Hostinger Node.js deployment.');

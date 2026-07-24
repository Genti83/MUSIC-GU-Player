import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const sourceDist = path.join(process.cwd(), 'dist');
const targetWww = path.join(process.cwd(), 'www');

// Copy dist to www
function copyRecursiveSync(src, dest) {
  const exists = fs.existsSync(src);
  const stats = exists && fs.statSync(src);
  const isDirectory = exists && stats.isDirectory();
  if (isDirectory) {
    fs.mkdirSync(dest, { recursive: true });
    fs.readdirSync(src).forEach(function(childItemName) {
      copyRecursiveSync(path.join(src, childItemName),
                        path.join(dest, childItemName));
    });
  } else {
    fs.copyFileSync(src, dest);
  }
}

if (fs.existsSync(targetWww)) {
   fs.rmSync(targetWww, { recursive: true, force: true });
}
copyRecursiveSync(sourceDist, targetWww);

console.log("Ready to zip!");
